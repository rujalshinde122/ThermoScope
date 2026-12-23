"""Matched local training and prediction kernels. Does not overwrite engine/results."""
import os
os.environ["PYTORCH_ENABLE_MPS_FALLBACK"]="0"
import platform
import re
import statistics
import subprocess
import threading
import time
import torch
import numpy as np
from family import PLAN, BASIS, restore, batch, coefficients, reference, write, OUT

cfg=PLAN['bench']

def utilisation(stop,samples,device):
    while not stop.is_set():
        try:
            if device=='mps':
                data=subprocess.check_output(['ioreg','-r','-c','IOAccelerator','-d','1','-w0'],timeout=3)
                val=re.search(rb'"Device Utilization %"=(\d+)',data)
                if val: samples.append(int(val[1]))
            elif device=='cuda':
                samples.append(int(subprocess.check_output(['nvidia-smi','-i','0','--query-gpu=utilization.gpu','--format=csv,noheader,nounits'],timeout=3)))
        except (OSError,ValueError,subprocess.SubprocessError):
            return
        stop.wait(.05)

def bench(device,threads,name,points,truth):
    torch.set_num_threads(threads)
    sync={'cuda':torch.cuda.synchronize,'mps':torch.mps.synchronize}.get(device,lambda:None)
    model=restore().float().to(device)
    state={k:v.clone() for k,v in model.state_dict().items()}
    assert all(p.device.type==device for p in model.parameters())
    s,r,w=(a.float().to(device) for a in points)
    rate,b,initial=[torch.as_tensor(v,dtype=torch.float32,device=device) for v in coefficients(PLAN['heldOut'][0])]
    grid=torch.as_tensor(BASIS,dtype=torch.float32,device=device)
    t=torch.arange(31,dtype=torch.float32,device=device)[:,None,None]
    def train():
        model.load_state_dict(state)
        for _ in range(cfg['steps']):
            model.zero_grad(set_to_none=True)
            loss=model.loss((s,r,w))
            loss.backward()
            with torch.no_grad():
                for p in model.parameters():
                    p.add_(p.grad,alpha=-.001)
        return loss.detach()

    @torch.no_grad()
    def infer():
        g=model(t*rate,rate.expand(31,-1,-1))
        return grid@(initial+(b/rate-initial)*g)@grid.T+25

    def timed(fn):
        for _ in range(cfg['warmup']): fn()
        sync()
        times=[]
        cpus=[]
        for _ in range(cfg['trials']):
            wall=time.perf_counter()
            cpu=time.process_time()
            for _ in range(cfg['calls']):
                result=fn()
            sync()
            elapsed=time.perf_counter()-wall
            assert result.device.type==device
            cpus.append(100*(time.process_time()-cpu)/elapsed)
            times.append(1000*elapsed/cfg['calls'])
        return statistics.median(times),times,statistics.median(cpus)

    tr,times,cpu=timed(train)
    pr,preds,pcpu=timed(infer)
    fields=infer()
    sync()
    error=float(np.sqrt(np.mean((fields.cpu().numpy()-truth)**2)))
    if not error<cfg['rmse_K']: raise ValueError(f'accuracy failed {error}')
    allocated=None
    gpu=[]
    if device!='cpu':
        # Separate sampling window to keep process launch overhead out of kernel timing.
        stop=threading.Event()
        worker=threading.Thread(target=utilisation,args=(stop,gpu,device))
        worker.start()
        try:
            start=time.perf_counter()
            while time.perf_counter()-start<1.5:
                train()
                infer()
                sync()
            allocated=torch.mps.current_allocated_memory() if device=='mps' else torch.cuda.memory_allocated()
        finally:
            stop.set()
            worker.join()
    rss=None
    if platform.system()!='Windows':
        import resource
        rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if platform.system()=='Darwin' else 1024)
    return dict(name=name,train=tr,predict=pr,rmse=error,device=str(fields.device),threads=threads,
                train_ms=times,predict_ms=preds,train_cpu_pct=cpu,predict_cpu_pct=pcpu,process_highwater_bytes=rss,
                accelerator_live_bytes=allocated,gpu_system_samples=gpu,gpu_system_mean_pct=statistics.mean(gpu) if gpu else None)

if __name__=='__main__':
    torch.manual_seed(cfg['seed'])
    torch.set_num_threads(1)
    points,_=batch(cfg['seed'],64,cfg['batch']//64)
    truth=reference(PLAN['heldOut'][0])
    jobs=[('cpu',1,'CPU · 1 thread'),('cpu',min(8,os.cpu_count() or 2),'CPU · multi')]
    if torch.backends.mps.is_available(): jobs.append(('mps',1,'Apple GPU · MPS'))
    if torch.cuda.is_available(): jobs.append(('cuda',1,'NVIDIA · CUDA'))
    report=dict(protocol='thermoscope-v1',host=platform.system()+' '+platform.machine(),backend='PyTorch',
                torchVersion=str(torch.__version__),settings=cfg,rows=[],failed=[])
    for device,n,name in jobs:
        if name.endswith('multi'): name=f'CPU · {n} threads'
        try:
            row=bench(device,n,name,points,truth)
            print(row,flush=True)
            report['rows'].append(row)
        except Exception as exc:
            report['failed'].append([name,str(exc)])
            print(name,str(exc),flush=True)
    write('devices-'+platform.system()+'.json',report)
    if report['failed']: raise SystemExit(1)
