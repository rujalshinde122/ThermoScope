"""Reduced parameterized PINN, rectangular thin plate with fixed isothermal edges."""
from pathlib import Path
import json
import math
import numpy as np
import torch
from torch import nn

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "release"
PLAN = json.loads((OUT / "plan.json").read_text())
M = PLAN["modes"]
SPAN = 8.0
MODES = np.arange(1,M+1)*np.pi
BASIS = np.sin(np.linspace(0,1,41)[:,None]*MODES)

def write(name,obj):
    (OUT/name).write_text(json.dumps(obj,indent=2,allow_nan=False,default=lambda x:x.item()))

def case(values):
    material,w,h,z,x,y,edge,hot,power = values
    if material not in PLAN["materials"] or any(not(lo<=v<=hi) for v,(lo,hi) in zip(values[1:],PLAN["ranges"].values())):
        raise ValueError(values)
    k,rho,cp = PLAN["materials"][material]
    return w/1000,h/1000,k/(rho*cp),rho*cp*z/1000,x/100,y/100,edge,hot,power

def coefficients(values):
    w,h,alpha,cap,x,y,edge,hot,power=case(values)
    rate = alpha*((MODES[:,None]/h)**2+(MODES/w)**2)
    def project(length,center):
        s=np.linspace(0,1,201)
        heat=np.exp(-0.5*((s-center)*length/.012)**2)
        return (heat@np.sin(s[:,None]*MODES))/heat.sum()
    b=4*power/(cap*w*h)*np.outer(project(h,y),project(w,x))
    init=np.zeros_like(b)
    init[0,0]=hot
    return rate,b,init

def reference(values,n=81):
    w,h,alpha,cap,x,y,edge,hot,power=case(values)
    grid=np.linspace(0,1,n)
    dx,dy=w/(n-1),h/(n-1)
    steps=math.ceil(alpha*(dx**-2+dy**-2)/.35)
    rx,ry=alpha/steps/dx**2,alpha/steps/dy**2
    assert rx+ry<=.351
    heat=np.exp(-.5*(((grid-x)*w/.012)**2+((grid[:,None]-y)*h/.012)**2))
    heat[[0,-1],:]=0
    heat[:,[0,-1]]=0
    source=heat[1:-1,1:-1]*(power/(heat.sum()*dx*dy*cap*steps))
    u=hot*np.outer(np.sin(np.pi*grid),np.sin(np.pi*grid))
    u[:,-1]=0
    u[-1,:]=0
    stride=(n-1)//40
    frames=[u[::stride,::stride].copy()]
    mid=u[1:-1,1:-1]
    for t in range(30):
        for _ in range(steps):
            mid[:]=(1-2*(rx+ry))*mid+rx*(u[1:-1,:-2]+u[1:-1,2:])+ry*(u[:-2,1:-1]+u[2:,1:-1])+source
        frames.append(u[::stride,::stride].copy())
    return np.array(frames)+edge

class Family(nn.Module):
    def __init__(self):
        super().__init__()
        self.net=nn.Sequential(nn.Linear(2,24),nn.Tanh(),nn.Linear(24,24),nn.Tanh(),nn.Linear(24,1))

    def forward(self,s,rate):
        # s = t * modal decay. Condition the learned correction on both s and rate.
        features=torch.stack([2*torch.log1p(s)/SPAN-1,torch.log1p(rate)/2-1],dim=-1)
        return s/(1+s)*(1+self.net(features).squeeze(-1))

    def loss(self,pts):
        s,r,weight=pts
        s=s.detach().requires_grad_(True)
        g=self(s,r)
        slope=torch.autograd.grad(g.sum(),s,create_graph=True)[0]
        return (weight*(slope+g-1).square()).mean()

def batch(seed,n,b):
    rng=np.random.default_rng(seed)
    pts=[]
    cases=[]
    for i in range(n):
        values=[list(PLAN['materials'])[i%3]]+[float(rng.uniform(lo,hi)) for lo,hi in PLAN['ranges'].values()]
        cases.append(values)
        r,src,init=coefficients(values)
        # Blend uniform and forcing-weighted modes to retain both weak and strong modes.
        strength=np.abs(src-r*init).flatten()
        prob=.5/strength.size+.5*strength/strength.sum()
        idx=rng.choice(r.size,b,p=prob)
        rates=r.flatten()[idx]
        s=np.expm1(rng.random(b)*np.log1p(30*rates))
        pts.append([s,rates,1+strength[idx]/strength.max()])
    return tuple(torch.as_tensor(a) for a in np.concatenate(pts,axis=1)),cases

def restore():
    m=Family().double()
    m.load_state_dict(torch.load(OUT/'family.pt',weights_only=True,map_location='cpu'))
    return m.eval()

def train():
    torch.manual_seed(PLAN['seed'])
    cfg=PLAN['training']
    pts,cases=batch(PLAN['seed'],cfg['cases'],cfg['pointsPerCase'])
    assert not any(v in PLAN['heldOut'] for v in cases)
    write('train_cases.json',cases)
    m=Family().double()
    history=[]
    def closure():
        opt.zero_grad()
        loss=m.loss(pts)
        loss.backward()
        history.append(loss.item())
        return loss
    opt=torch.optim.Adam(m.parameters(),lr=cfg['lr'])
    for _ in range(cfg['adam']):
        closure()
        opt.step()
    opt=torch.optim.LBFGS(m.parameters(),max_iter=cfg['lbfgs'],line_search_fn='strong_wolfe',tolerance_grad=1e-12,tolerance_change=1e-15)
    opt.step(closure)
    closure()
    torch.save(m.state_dict(),OUT/'family.pt')
    write('model.json',dict(plan=PLAN,span=SPAN,weights=[p.detach().tolist() for p in m.parameters()],loss=history))

@torch.no_grad()
def modes(m,values,t):
    r,b,init=map(torch.from_numpy,coefficients(values))
    s=torch.as_tensor(t)[:,None,None]*r
    g=torch.cat([m(part,r.expand_as(part)) for part in s.split(40)])
    return (init+(b/r-init)*g).numpy()

def predict(m,values):
    return BASIS@modes(m,values,np.arange(31))@BASIS.T+values[6]

def energy(values,coeff,dt):
    w,h,alpha,cap,*_=case(values)
    mask=1-(-1.)**np.arange(1,M+1)
    ix,iy=mask*w/MODES,mask*h/MODES
    stored=cap*(iy@coeff@ix)
    flux=alpha*cap*((mask*MODES/h)@coeff@ix+iy@coeff@(mask*MODES/w))
    lost=np.r_[0.,np.cumsum((flux[1:]+flux[:-1])*dt/2)]
    supplied=values[-1]*np.arange(len(coeff))*dt
    delta=supplied-lost-stored+stored[0]
    return dict(storedChange_J=stored[-1]-stored[0],outflow_J=lost[-1],
                residual_J=delta[-1],worst_pct=np.max(abs(delta[1:]/supplied[1:]))*100)

def evaluate():
    net=restore()
    scores=[]
    test=[]
    for v in PLAN['heldOut']:
        f=predict(net,v)
        ref=reference(v)
        balance=energy(v,modes(net,v,np.linspace(0,30,601)),.05)
        def peak(a):
            return np.array(np.unravel_index(a[-1].argmax(),(41,41)))*np.array([v[2],v[1]])/40
        metrics=dict(rmse_K=np.sqrt(np.mean((f-ref)**2)),peak_K=np.max(abs(f.max((1,2))-ref.max((1,2)))),
                     final_position_mm=np.linalg.norm(peak(f)-peak(ref)),energy_percent=balance['worst_pct'],
                     edge_K=max(np.max(abs(f[:,[0,-1],:]-v[6])),np.max(abs(f[:,:,[0,-1]]-v[6])),np.max(abs(f[0]-ref[0]))))
        passed=all(metrics[k]<limit for k,limit in PLAN['gates'].items())
        scores.append(dict(case=v,metrics=metrics,passed=passed,energy=balance,
                           max_K=np.max(abs(f-ref)),mae_K=np.mean(abs(f-ref))))
        test.append([f,ref])
        print(v[0],passed,*(round(float(a),6) for a in metrics.values()),flush=True)
    write('validation.json',scores)
    np.savez_compressed(OUT/'heldout.npz',fields=np.array(test))
    if not all(s['passed'] for s in scores):
        raise SystemExit("Inspect failed cases before publishing")

if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_default_dtype(torch.float64)
    train()
    evaluate()
