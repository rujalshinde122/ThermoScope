"""Physics-informed extreme learning machine for a heated, thin square plate."""
from pathlib import Path
import json
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
M=20
L=.2
ALPHA=8e-5
SIGMA=.012
CAPACITY=2700*900*.002
MODES=np.arange(1,M+1)
DECAY=ALPHA*(np.pi/L)**2*(MODES[:,None]**2+MODES**2)
CENTRES=np.linspace(0,np.log(61),24)
WIDTH=2.2

def basis(t):
    # Offset each hidden unit so the initial temperature rise is identically zero.
    t=np.asarray(t).reshape(-1,1)
    u=np.tanh(WIDTH*(np.log1p(t/.5)-CENTRES))
    return u+np.tanh(WIDTH*CENTRES),WIDTH*(1-u**2)/(t+.5)

def source(x,y):
    heat=np.exp(-((x-.05)**2+(y-.1)**2)/(2*SIGMA**2))
    return heat*(10/(CAPACITY*heat.sum()*(L/(len(x)-1))**2))

def sine(n):
    return np.sin(np.pi*np.linspace(0,1,n)[:,None]*MODES)

def system(n):
    # Galerkin projection of the source. Each mode obeys a' + decay*a = source.
    x=np.linspace(0,L,201)
    S=sine(len(x))
    B=(2/(len(x)-1))**2*(S.T@source(*np.meshgrid(x,x))@S)
    times=.5*np.expm1(np.linspace(0,np.log(61),n))
    phi,dphi=basis(times)
    A=dphi[None,:,:]+DECAY.reshape(-1,1,1)*phi
    return A,B.reshape(-1,1,1)*np.ones((1,n,1))

def fit(n=256):
    A,b=system(n)
    weights=np.array([np.linalg.lstsq(a,v,rcond=1e-10)[0].ravel() for a,v in zip(A,b)])
    print('Modal residual MSE',np.mean(b*b),'->',np.mean((A@weights[:,:,None]-b)**2))
    return weights

def predict(w,t,n=41):
    S=sine(n)
    return S@(basis(t)[0]@w.T).reshape(-1,M,M)@S.T

def reference(n=81):
    # Conservative explicit five-point diffusion with fixed edge temperatures.
    x=np.linspace(0,L,n)
    H=source(*np.meshgrid(x,x))
    T=np.zeros_like(H)
    steps=round(20*((n-1)/40)**2)
    r=ALPHA/steps/(L/(n-1))**2
    assert r<=.25
    frames=[T.copy()]
    for i in range(30*steps):
        T[1:-1,1:-1]+=r*(T[2:,1:-1]+T[:-2,1:-1]+T[1:-1,2:]+T[1:-1,:-2]-4*T[1:-1,1:-1])+H[1:-1,1:-1]/steps
        if (i+1)%steps==0:frames.append(T.copy())
    return np.array(frames)

if __name__=='__main__':
    w=fit()
    t=np.arange(31)
    ref=reference()[:,::2,::2]
    pred=predict(w,t)
    diff=abs(pred-ref)
    print('RMSE / max / peak rise',np.mean(diff**2)**.5,diff.max(),pred.max())
    print('refinement',abs(reference(161)[:,::4,::4]-ref).max())
    model=dict(m=M,c=CENTRES.tolist(),width=WIDTH,w=w.round(11).tolist())
    (ROOT/'ui/model.js').write_text('const model='+json.dumps(model,separators=(',',':'))+';\n')
