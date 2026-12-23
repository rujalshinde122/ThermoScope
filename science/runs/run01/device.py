"""Small, untimed device feasibility check, separate from scientific validation."""
import os
os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "0"
import json
import platform
import torch


def probe(device):
    try:
        x = torch.tensor([0.2, 0.5], device=device, requires_grad=True)
        y = x.tanh()
        grad = torch.autograd.grad(y.sum(), x, create_graph=True)[0]
        curvature = torch.autograd.grad(grad.sum(), x)[0]
        if device == "mps":
            torch.mps.synchronize()
        check = torch.allclose(curvature, -2*y*(1-y**2), atol=1e-5)
        return {"device": str(curvature.device), "second_derivative_ok": check}
    except Exception as exc:
        return {"error": str(exc)}


if __name__ == "__main__":
    supported = torch.backends.mps.is_available()
    print(json.dumps(dict(machine=platform.machine(), system=platform.platform(),
                          python=platform.python_version(), torch=torch.__version__,
                          mps_built=torch.backends.mps.is_built(), mps_available=supported,
                          cpu=probe("cpu"), mps=probe("mps") if supported else None), indent=2))
