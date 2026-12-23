"""Matched collocation experiment. Independent of the production family checkpoint."""
import time
import sys
import json
import numpy as np
import torch
from family import Family, PLAN, OUT, MODES, coefficients, predict, reference, energy, modes, write

cfg=PLAN['rar']
supplement='--coverage' in sys.argv
addon=json.loads((OUT/'addendum.json').read_text())
suffix='-coverage' if supplement else ''
plate=PLAN['heldOut'][0]
rate,source,_=map(torch.from_numpy,coefficients(plate))
freq=torch.from_numpy(MODES)
qscale=10/(4860*(np.exp(-.5*((np.linspace(0,.2,201)-.05)/.012)**2).sum()*.001)
           *(np.exp(-.5*((np.linspace(0,.2,201)-.1)/.012)**2).sum()*.001))

def points(n,nt):
    # Shared time slices permit an exact batched modal derivative per slice.
    xy=torch.rand(nt,n//nt,2)
    t=torch.rand(nt,1,1)*30
    return torch.cat([xy,t.expand(nt,n//nt,1)],2)

def residual(net,pts,training):
    x,y,t=pts.unbind(2)
    s=(t[:,0,None,None]*rate).requires_grad_()
    g=net(s,rate.expand_as(s))
    slope=torch.autograd.grad(g.sum(),s,create_graph=training)[0]
    # Project back into physical space before ranking by the unprojected PDE.
    lhs=((torch.sin(y[...,None]*freq)@((slope+g)*source))*torch.sin(x[...,None]*freq)).sum(2)
    q=qscale*torch.exp(-.5*((x-.25)**2+(y-.5)**2)/.06**2)
    return lhs-q

def experiment(seed,adaptive,truth,audit):
    torch.manual_seed(seed)
    net=Family().double()
    opt=torch.optim.Adam(net.parameters(),lr=.005)
    start=time.perf_counter()
    pts=points(cfg['points'],16)
    if supplement:
        count=addon['points']
        r=rate.flatten()[torch.arange(count)*137%rate.numel()]
        s=torch.expm1(torch.linspace(0,1,count)*torch.log1p(r*30))
        extra=(s,r,torch.ones_like(s))
    assert pts[4:].numel()+3*cfg['replace']==pts.numel()
    record=[]
    sampling=0.
    for i in range(cfg['steps']):
        if i%cfg['period']==0:
            if i:
                begin=time.perf_counter()
                pool=points(cfg['candidates'],4)
                # Uniform control pays the identical audit cost. Only selection differs.
                scores=residual(net,pool,False).detach().abs()
                random_scores=torch.rand_like(scores)
                ids=(scores if adaptive else random_scores).topk(cfg['replace']//4,dim=1).indices
                new=pool.gather(1,ids[:,:,None].expand(-1,-1,3))
                pts=torch.cat([pts[:8],pts[12:],new])
                sampling+=time.perf_counter()-begin
            record.append(dict(step=i,points=pts.reshape(-1,3).tolist()))
        opt.zero_grad(set_to_none=True)
        loss=residual(net,pts,True).square().mean()
        if supplement:
            loss=loss/addon['scale']**2+net.loss(extra)
        loss.backward()
        opt.step()
    seconds=time.perf_counter()-start
    test=residual(net,audit,False).detach().numpy()
    f=predict(net,plate)
    balance=energy(plate,modes(net,plate,np.linspace(0,30,601)),.05)
    torch.save(net.state_dict(),OUT/f"rar{suffix}-{seed}-{int(adaptive)}.pt")
    return dict(seed=seed,method='Adaptive' if adaptive else 'Uniform',seconds=seconds,
                sampling_s=sampling,rmse_K=np.sqrt(np.mean((f-truth)**2)),max_K=np.max(abs(f-truth)),
                max_residual_K_s=np.max(abs(test)),rms_residual_K_s=np.sqrt(np.mean(test**2)),
                energy_pct=balance['worst_pct'],evolution=record)

if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_default_dtype(torch.float64)
    torch.manual_seed(2750)
    audit=points(cfg['audit'],32)
    truth=reference(plate)
    runs=[]
    for j,seed in enumerate(cfg['seeds']):
        for adaptive in ([False,True] if j%2==0 else [True,False]):
            run=experiment(seed,adaptive,truth,audit)
            runs.append(run)
            print({k:v for k,v in run.items() if k!='evolution'},flush=True)
            write('adaptive'+suffix+'.json',runs)
