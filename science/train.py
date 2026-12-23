"""Run once per named experiment. Never modify any existing result."""
import hashlib
import json
import shutil
import subprocess
import sys

import torch
from pinn import PLAN, ROOT, L, END, D, configure, fit, restored


def rod_test(model):
    rod = PLAN["rod"]
    limits = PLAN["limits"]
    x = torch.linspace(0, L, rod["x_nodes"])
    t = torch.linspace(0, END, rod["time_nodes"])
    with torch.no_grad():
        T, X = torch.meshgrid(t, x, indexing="ij")
        u = model(X.reshape(-1, 1), T.reshape(-1, 1)).reshape_as(X)
        exact = rod["rise_K"] * torch.sin(torch.pi * X/L) * torch.exp(-D*(torch.pi/L)**2*T)
        diff = (u-exact).abs()
        rmse = diff.square().mean().sqrt().item()
        peak = diff.max().item()
        constraint = max(diff[0].max().item(), u[:, [0,-1]].abs().max().item())
    return dict(mae_K=diff.mean().item(), rmse_K=rmse, max_K=peak, constraint_K=constraint,
                passed=rmse<limits["rod_rmse_K"] and peak<limits["rod_max_K"]
                and constraint<limits["constraint_K"])


if __name__ == "__main__":
    configure()
    name = sys.argv[1]
    if not name.isidentifier():
        raise ValueError("Use a fresh identifier such as run01")
    out = ROOT / "runs" / name
    out.mkdir(parents=True, exist_ok=False)
    for line in (ROOT/"protocol.sha256").read_text().splitlines():
        digest, filename = line.split()
        if hashlib.sha256((ROOT/filename).read_bytes()).hexdigest() != digest:
            raise ValueError("Protocol changed")
        shutil.copy(ROOT/filename, out)
    for file in ("train.py", "pinn.py", "device.py", "requirements.lock", "protocol.sha256"):
        shutil.copy(ROOT/file, out)
    (out/"device.json").write_bytes(subprocess.check_output([sys.executable, str(ROOT/"device.py")]))
    results = {}
    for task in ["rod", "plate"]:
        results[task] = fit(task, out)
        if task == "rod":
            results["rod_test"] = rod_test(restored(task, out))
        (out/"training.json").write_text(json.dumps(results, indent=2))
        print(json.dumps(results, indent=2), flush=True)
        if not results["rod_test"]["passed"]:
            raise SystemExit("Rod check failed. Plate fit blocked.")
