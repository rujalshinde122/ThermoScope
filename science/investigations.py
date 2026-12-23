"""Virtual experiments. Estimators receive only candidate predictions and revealed traces."""
import numpy as np
import torch
from family import PLAN, OUT, restore, predict, reference, write

cfg=PLAN['investigations']
train_t=np.arange(2,31,2)
test_t=np.arange(1,31,2)
sites=np.array([840,625,1055,1036,644])
xy=np.stack(np.meshgrid(np.arange(41)*5,np.arange(41)*5),-1).reshape(-1,2)

def rms(a):
    return float(np.sqrt((a*a).mean()))

def hidden_rmse(estimate,truth,observed):
    mask=np.ones(1681,dtype=bool)
    mask[observed]=False
    return rms((estimate[test_t]-truth[test_t])[:,mask])

def power_fit(unit,readings,sigma):
    # Optimize the single unknown in a frozen, physics-constrained linear response.
    x=torch.from_numpy(unit.flatten())
    y=torch.from_numpy(readings.flatten())
    if x.norm()<1e-8: return None
    power=torch.tensor(15.,dtype=torch.float64,requires_grad=True)
    opt=torch.optim.LBFGS([power],max_iter=15,tolerance_grad=1e-12,tolerance_change=1e-15)
    def objective():
        opt.zero_grad()
        loss=(power*x-y).square().sum()
        loss.backward()
        return loss
    opt.step(objective)
    return power.item(),float(1.96*max(sigma,.01)/x.norm())

def reconstruct(inputs,observed):
    # Projected least squares for four possible nonnegative source strengths.
    a=inputs.reshape(4,-1)
    gram=a@a.T
    b=a@observed.flatten()
    p=np.zeros(4)
    for _ in range(150):
        p=np.clip(p+(b-gram@p)/np.max(np.sum(abs(gram),axis=1)),0,30)
    return p

def score_policy(a,b,truth,real_side,site,sigma,noise,withheld):
    ids=[840,site]
    readings=truth[train_t][:,ids]+sigma*noise
    scores=np.array([np.sum((cand[train_t][:,ids]-readings)**2) for cand in (a,b)])
    best=int(np.argmin(scores))
    if np.sqrt(scores[best]/readings.size)>3*max(.01,sigma):
        result='mismatch'
    elif abs(scores[0]-scores[1])<2*np.log(20)*max(sigma,.01)**2:
        result='unresolved'
    else:
        result='correct' if best==real_side else 'wrong'
    midpoint=.5*(a+b)
    after=(a,b)[best] if result in ('correct','wrong') else midpoint
    return dict(site=site,result=result,before=hidden_rmse(midpoint,truth,withheld),
                after=hidden_rmse(after,truth,withheld))

def experiments():
    rng=np.random.default_rng(cfg['seed'])
    net=restore()
    cache={}
    def fields(x,y):
        if (x,y) not in cache:
            args=['Aluminium',200,200,2,x/2,y/2,25,0,10]
            cache[x,y]=tuple((v.reshape(31,-1)-25)/10 for v in [predict(net,args),reference(args)])
        return cache[x,y]

    unit,base=fields(50,100)
    inv=[]
    for power in cfg['powers']:
        truth=power*base
        for sigma in cfg['noise_K']:
            for count in cfg['counts']:
                ids=sites[:count]
                for trial in range(cfg['repeats']):
                    obs=truth[train_t][:,ids]+rng.normal(0,sigma,(len(train_t),count))
                    inputs=unit[train_t][:,ids]
                    est,width=power_fit(inputs,obs,sigma)
                    simple=obs[-1,0]/inputs[-1,0]
                    status='outside' if est+width<5 or est-width>30 else 'ambiguous' if width>1 else 'resolved'
                    inv.append(dict(watts=power,sigma=sigma,count=count,trial=trial,estimate=est,
                                    halfWidth=width,status=status,single= simple,
                                    heldout=hidden_rmse(est*unit,truth,ids)))
    assert power_fit(np.zeros((15,1)),np.ones((15,1)),.05) is None
    write('inverse_trials.json',inv)
    # Unknown mixture of two active heaters among four candidate positions.
    positions=[(50,50),(150,50),(50,150),(150,150)]
    candidates,solutions=map(np.array,zip(*(fields(*pos) for pos in positions)))
    sparse=[]
    for trial in range(cfg['repeats']):
        weights=np.zeros(4)
        weights[rng.choice(4,2,replace=False)]=rng.uniform(5,15,2)
        truth=np.einsum('i,ijk->jk',weights,solutions)
        for sigma in cfg['noise_K']:
            all_obs=truth[train_t][:,sites]+rng.normal(0,sigma,(len(train_t),len(sites)))
            for count in cfg['counts']:
                ids=sites[:count]
                readings=all_obs[:,:count]
                design=candidates[:,train_t][:,:,ids]
                estimate=reconstruct(design,readings)
                predicted=np.einsum('i,ijk->jk',estimate,candidates)
                # Time interpolation followed by inverse-distance spatial interpolation.
                dist2=((xy[:,None]-xy[ids])**2).sum(2)
                interp=1/np.maximum(dist2,1)
                interp/=interp.sum(1,keepdims=True)
                observed=np.array([np.interp(np.arange(31),np.r_[0,train_t],np.r_[0,col]) for col in readings.T])
                sparse.append(dict(trial=trial,count=count,sigma=sigma,estimate=estimate.tolist(),
                    actual=weights.tolist(),heldout=hidden_rmse(predicted,truth,ids),
                    prior=hidden_rmse(5*candidates.sum(0),truth,ids),
                    interpolation=hidden_rmse(observed.T@interp.T,truth,ids)))
    write('sparse_trials.json',sparse)
    trials=[]
    for x,y in cfg['pairs']:
        left,left_fd=fields(x,y)
        right,right_fd=fields(200-x,y)
        a,b=10*left,10*right
        valid=(xy.min(1)>0)&(xy.max(1)<200)&(np.arange(len(xy))!=840)
        for pos in [[x,y],[200-x,y]]:
            valid &= ((xy-pos)**2).sum(1)>=625
        gap=np.sqrt(np.mean((a[train_t]-b[train_t])**2,axis=0))
        best=int(np.argmax(np.where(valid,gap,-1)))
        hottest=int(np.argmax(np.where(valid,(a[-1]+b[-1])/2,-1)))
        for sigma in cfg['noise_K']:
            for trial in range(cfg['repeats']):
                side=trial%2
                truth=10*(left_fd,right_fd)[side]
                noise=rng.normal(size=(len(train_t),2))
                strategies={'History':best,'Fixed':8*41+7,'Hottest':hottest,'Random':int(rng.choice(np.flatnonzero(valid)))}
                held=[840,*strategies.values()]
                for method,site in strategies.items():
                    assert valid[site]
                    trials.append(dict(method=method,pair=[x,y],trial=trial,sigma=sigma,
                        **score_policy(a,b,truth,side,site,sigma,noise,held)))
    write('placement_trials.json',trials)
    def mean(rows,key):return float(np.mean([r[key] for r in rows]))
    def power_summary(rows):
        return dict(count=len(rows),mae=mean([{'diff':abs(r['estimate']-r['watts'])} for r in rows],'diff'),
                    simple_mae=float(np.mean([abs(r['single']-r['watts']) for r in rows])),
                    heldout=mean(rows,'heldout'),ambiguous=sum(r['status']=='ambiguous' for r in rows),
                    outside=sum(r['status']=='outside' for r in rows))
    groups=[]
    for sigma in cfg['noise_K']:
        for count in cfg['counts']:
            selected=lambda r:r['count']==count and r['sigma']==sigma
            group=list(filter(selected,sparse))
            groups.append(dict(sigma=sigma,n=count,power=power_summary(list(filter(selected,inv))),
                          sparse={key:mean(group,key) for key in ('heldout','prior','interpolation')}))
    scores=[]
    for strategy in strategies:
        rows=[r for r in trials if r['method']==strategy]
        scores.append(dict(method=strategy,n=len(rows),before=mean(rows,'before'),after=mean(rows,'after'),
                      **{s:sum(r['result']==s for r in rows) for s in ['correct','unresolved','wrong','mismatch']}))
    summary=dict(inverse=power_summary(inv),sparseTrials=len(sparse),groups=groups,placement=scores,
                 sensors=sites.tolist(),sources=positions)
    write('investigations.json',summary)
    print(summary['inverse'],groups[5],scores)

if __name__=='__main__':
    torch.set_num_threads(1)
    experiments()
