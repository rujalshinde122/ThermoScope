"""Fixed-cost L-BFGS continuation on saved coverage collocation sets."""
import json
import time

import numpy as np
import torch
from adaptive import (OUT, cfg, plate, Family, points, residual, rate, addon,
                      reference, predict, modes, energy, write)

if __name__=='__main__':
    torch.set_num_threads(1)
    torch.set_default_dtype(torch.float64)
    torch.manual_seed(2750)
    audit=points(cfg['audit'],32)
    truth=reference(plate)
    settings=json.loads((OUT/'refine.json').read_text())
    runs=json.loads((OUT/'adaptive-coverage.json').read_text())
    count=addon['points']
    r=rate.flatten()[torch.arange(count)*137%rate.numel()]
    extra=(torch.expm1(torch.linspace(0,1,count)*torch.log1p(r*30)),r,torch.ones_like(r))
    for row in runs:
        seed=row['seed']
        kind=int(row['method']=='Adaptive')
        net=Family()
        net.load_state_dict(torch.load(OUT/f'rar-coverage-{seed}-{kind}.pt',weights_only=True))
        pts=torch.tensor(row['evolution'][-1]['points']).reshape(16,-1,3)
        start=time.perf_counter()
        opt=torch.optim.LBFGS(net.parameters(),lr=settings['lr'],max_iter=1,history_size=settings['history'],
                              tolerance_change=0,tolerance_grad=0)
        def evaluate():
            opt.zero_grad()
            loss=residual(net,pts,True).square().mean()/addon['scale']**2+net.loss(extra)
            loss.backward()
            return loss
        for _ in range(settings['steps']):
            opt.step(evaluate)
        wall=time.perf_counter()-start
        diff=predict(net,plate)-truth
        test=residual(net,audit,False).detach().numpy()
        balance=energy(plate,modes(net,plate,np.linspace(0,30,601)),.05)
        row.update(rmse_K=np.sqrt(np.mean(diff**2)),max_K=np.max(abs(diff)),
                   rms_residual_K_s=np.sqrt(np.mean(test**2)),max_residual_K_s=np.max(abs(test)),
                   energy_pct=balance['worst_pct'],seconds=row['seconds']+wall,polish_s=wall)
        torch.save(net.state_dict(),OUT/f'rar-polished-{seed}-{kind}.pt')
        print(seed,kind,row['rmse_K'],row['energy_pct'],flush=True)
    write('adaptive-polished.json',runs)
