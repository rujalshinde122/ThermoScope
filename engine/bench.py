"""Matched modal residual fitting and prediction, offline JSON import."""
import os
os.environ['PYTORCH_ENABLE_MPS_FALLBACK']='0'
import json,time,platform,sys,statistics
from train import *
USE_TORCH='--numpy' not in sys.argv
if USE_TORCH:import torch
else:from threadpoolctl import threadpool_limits
# Shared CPU preprocessing: whiten columns with reduced QR to condition gradients.
# The target is modal heater power, never a reference temperature.
A,B=system(256)
Q,R=np.linalg.qr(A)
features=basis(np.arange(31))[0]@np.linalg.inv(R)
S=sine(41)
truth=reference()[:,::2,::2]
def bench(name,device,threads):
    if USE_TORCH:
        torch.set_num_threads(threads)
        move=lambda x:torch.tensor(x.copy(),dtype=torch.float32,device=device)
        sync={'mps':torch.mps.synchronize,'cuda':torch.cuda.synchronize}.get(device,lambda:None)
    else:
        move=lambda x:np.ascontiguousarray(x,dtype='f')
        sync=lambda:None
    q,b,qt,s,st,f=map(move,[Q,B,Q.transpose(0,2,1),S,S.T,features])
    zero=move(np.zeros((M*M,len(CENTRES),1)))
    def train():
        # Gradient descent on 0.5 ||Q z - B||². 0.5 learning rate, 20 steps.
        z=zero
        for i in range(20):z=z-.5*(qt@(q@z-b))
        return z
    z=train()
    def infer():
        return s@((f@z).reshape(M*M,31).T.reshape(31,M,M))@st
    def timed(fn):
        fn();sync();samples=[]
        for i in range(5):
            start=time.perf_counter()
            for _ in range(3):fn()
            sync();samples.append((time.perf_counter()-start)*1000/3)
        return round(statistics.median(samples),4)
    t=timed(train);p=timed(infer)
    v=infer()
    if USE_TORCH:v=v.cpu().numpy()
    err=float(np.mean((v-truth)**2)**.5)
    if not np.isfinite(err) or err>.05:raise ValueError('Accuracy check failed')
    return dict(name=name,train=t,predict=p,rmse=err)
def run():
    cnt=min(os.cpu_count() or 2,8)
    jobs=[('CPU · 1 thread','cpu',1),('CPU · %d threads'%cnt,'cpu',cnt)]
    if USE_TORCH:
        if torch.backends.mps.is_available():jobs.append(('Apple GPU · MPS','mps',1))
        elif torch.cuda.is_available():jobs.append(('NVIDIA · CUDA','cuda',1))
        else: print('No supported GPU detected. CPU results only.')
    rows=[]
    for name,device,threads in jobs:
        if USE_TORCH:r=bench(name,device,threads)
        else:
            with threadpool_limits(threads):r=bench(name,device,threads)
        print(r,flush=True);rows.append(r)
    report=dict(protocol='thermoscope-v1',host=platform.system()+' '+platform.machine(),backend='PyTorch' if USE_TORCH else 'NumPy',rows=rows)
    target=ROOT/'results.json'
    target.write_text(json.dumps(report,indent=2));print('Load in Compute Lab:',target)
if __name__=='__main__':run()
