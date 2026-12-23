"""Physics-only PyTorch models. All network outputs are temperature rises or scaled responses."""
import csv
import json
import math
from pathlib import Path

import torch
from torch import nn

ROOT = Path(__file__).resolve().parent
PLAN = json.loads((ROOT / "protocol.json").read_text())
COMMON, PLATE = PLAN["common"], PLAN["plate"]
L, D, END = COMMON["length_m"], COMMON["alpha_m2_s"], COMMON["duration_s"]
C = PLATE["rho_kg_m3"] * PLATE["cp_J_kgK"] * PLATE["thickness_m"]
M = PLATE["modes_per_axis"]
OPT = PLAN["optimization"]


def configure():
    torch.set_num_threads(PLAN["threads"])
    torch.set_default_dtype(torch.float64)
    torch.use_deterministic_algorithms(True)


def derivative(y, x):
    # Each sample is independent, so the gradient of the sum gives pointwise slopes.
    return torch.autograd.grad(y.sum(), x, create_graph=True)[0]


def network(width):
    layers = []
    for i in range(OPT["hidden_layers"]):
        layers.extend([nn.Linear(1 if i == 0 else width, width), nn.Tanh()])
    return nn.Sequential(*layers, nn.Linear(width, 1))


class Rod(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = network(PLAN["rod"]["width"])

    def forward(self, x, t):
        # The envelope encodes the given initial profile and zero rise at both ends.
        time = t / END
        return PLAN["rod"]["rise_K"] * torch.sin(math.pi * x / L) * (
            1 + time * self.net(2 * time - 1)
        )

    def residual(self, points):
        x, t = points
        u = self(x, t)
        return derivative(u, t) - D * derivative(derivative(u, x), x)


class Plate(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = network(PLATE["width"])
        k = torch.arange(1, M + 1, dtype=torch.float64) * (math.pi / L)
        self.register_buffer("k", k)
        self.register_buffer("rate", D * (k[:, None]**2 + k[None, :]**2))
        self.span = math.log1p(2 * D * (M * math.pi / L)**2 * END)
        # Independent 2-D Galerkin projection of nominal watts per square metre.
        n = PLATE["projection_nodes"]
        grid = torch.linspace(0, L, n)
        y, x = torch.meshgrid(grid, grid, indexing="ij")
        hx, hy = PLATE["heater_xy_m"]
        gaussian = torch.exp(-((x-hx)**2 + (y-hy)**2) / (2*PLATE["sigma_m"]**2))
        amplitude = PLATE["power_W"] / (gaussian.sum() * (L/(n-1))**2)
        self.register_buffer("amplitude", amplitude)
        sine = torch.sin(grid[:, None] * k)
        self.register_buffer("forcing", (2/(n-1))**2 * (sine.T @ (gaussian*amplitude/C) @ sine))

    def response(self, s):
        # s = rate * time. The rational factor sets g(0)=0 and bounds the scale.
        z = 2 * torch.log1p(s) / self.span - 1
        return s / (1 + s) * (1 + self.net(z.reshape(-1, 1)).reshape_as(s))

    def residual(self, points):
        (s,) = points
        g = self.response(s)
        # Substitution a=(forcing/rate)*g(rate*t) into a'+rate*a=forcing.
        return derivative(g, s) + g - 1

    def coefficients(self, t):
        return self.forcing / self.rate * self.response(t.reshape(-1, 1, 1) * self.rate)

    def forward(self, x, y, t):
        sx, sy = torch.sin(x[:, None]*self.k), torch.sin(y[:, None]*self.k)
        return torch.einsum("bi,bij,bj->b", sy, self.coefficients(t), sx)

    def grid(self, times, nodes):
        basis = torch.sin(torch.linspace(0, L, nodes)[:, None] * self.k)
        return basis @ self.coefficients(times) @ basis.T


def fit(name, out):
    torch.manual_seed(PLAN["seeds"][name])
    n = PLAN[name]["points"]
    if name == "rod":
        model = Rod()
        points = (L*torch.rand(n, 1), END*torch.rand(n, 1))
    else:
        model = Plate()
        # Equal coverage in log(1+s) resolves early heating and fast-decaying modes.
        points = (torch.expm1(model.span * (torch.arange(n)+0.5)/n),)
    for x in points:
        x.requires_grad_(True)
    with (out / f"{name}_loss.csv").open("w", newline="") as log:
        writer = csv.writer(log)
        writer.writerow(["optimizer", "evaluation", "residual_mse"])
        count = 0

        def loss_fn():
            nonlocal count
            optimizer.zero_grad(set_to_none=True)
            for x in points:
                x.grad = None
            loss = model.residual(points).square().mean()
            if not torch.isfinite(loss):
                raise ArithmeticError("Non-finite training loss")
            loss.backward()
            count += 1
            writer.writerow([phase, count, loss.item()])
            return loss

        phase = "Adam"
        optimizer = torch.optim.Adam(model.parameters(), lr=OPT["lr"])
        for step in range(OPT["adam_steps"]):
            loss = loss_fn()
            if step == 0:
                start = loss.item()
            optimizer.step()
        phase = "LBFGS"
        optimizer = torch.optim.LBFGS(model.parameters(), max_iter=OPT["lbfgs_iterations"],
                                     max_eval=OPT["lbfgs_evaluations"], line_search_fn="strong_wolfe",
                                     tolerance_grad=1e-12, tolerance_change=1e-15)
        optimizer.step(loss_fn)
        phase = "final"
        last = loss_fn().item()
    torch.save(model.state_dict(), out / f"{name}.pt")
    return dict(initial_mse=start, final_mse=last, evaluations=count,
                parameters=sum(p.numel() for p in model.parameters()))


def restored(name, out):
    model = Rod() if name == "rod" else Plate()
    model.load_state_dict(torch.load(out / f"{name}.pt", map_location="cpu", weights_only=True))
    return model.eval()
