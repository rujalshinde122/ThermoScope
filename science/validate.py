"""Evaluate frozen checkpoints independently of fitting. Fields contain rise in kelvin."""
import csv
import hashlib
import importlib.util
import json
import math
import subprocess
import sys

import numpy as np
import torch

from pinn import (C, COMMON, D, END, L, M, PLAN, PLATE, ROOT,
                  configure, derivative, restored)
from train import rod_test

spec = importlib.util.spec_from_file_location("spectral", ROOT.parent/"engine/train.py")
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)
N = PLATE["comparison_nodes"]
P = PLATE["power_W"]
times = np.arange(0, END+1, PLATE["step_s"], dtype=float)
limits = PLAN["limits"]


def rms(x):
    return float(np.sqrt(np.mean(x**2)))


def peaks(fields):
    rows, cols = np.unravel_index(fields.reshape(len(fields), -1).argmax(1), (N, N))
    positions = np.column_stack((cols, rows)) * (L*1000/(N-1))
    return fields.max((1, 2)), positions


def compare(fields, truth):
    delta = fields - truth
    peak, pos = peaks(fields)
    actual, where = peaks(truth)
    loc_error = np.linalg.norm(pos[1:] - where[1:], axis=1)
    unique = np.all(fields[1:].max((1, 2)) > fields[1:].min((1, 2)))
    return dict(mae_K=float(np.abs(delta).mean()), rmse_K=rms(delta),
                maximum_K=float(np.abs(delta).max()),
                max_peak_error_K=float(np.abs(peak-actual).max()),
                max_position_error_mm=float(loc_error.max()) if unique else None,
                final_peak_C=float(peak[-1]+COMMON["ambient_C"]),
                final_xy_mm=pos[-1].tolist() if unique else None)


def constraints(fields):
    edge = max(np.abs(fields[:, [0,-1], :]).max(), np.abs(fields[:, :, [0,-1]]).max())
    return dict(initial_K=float(np.abs(fields[0]).max()), edge_K=float(edge))


def pde_check(model):
    # Differentiate the full reconstructed field w.r.t. physical x, y and t.
    torch.manual_seed(PLAN["seeds"]["audit"])
    x, y, t = [(scale*torch.rand(PLATE["pde_audit_points"])).requires_grad_()
               for scale in (L, L, END)]
    u = model(x, y, t)
    lhs = derivative(u,t) - D*(derivative(derivative(u,x),x) + derivative(derivative(u,y),y))
    hx, hy = PLATE["heater_xy_m"]
    source = model.amplitude * torch.exp(-((x-hx)**2+(y-hy)**2)/(2*PLATE["sigma_m"]**2))/C
    err = (lhs-source).detach().numpy()
    return dict(rms_K_s=rms(err), max_K_s=float(abs(err).max()),
                source_rms_K_s=rms(source.detach().numpy()))


def source_check(model, nodes):
    x = np.linspace(0,L,nodes)
    source = engine.source(*np.meshgrid(x,x))
    cell = C * (L/(nodes-1))**2
    return {"grid_W":float(cell*source.sum()), "interior_W":float(cell*source[1:-1,1:-1].sum())}


def energy(coeff, dt):
    # Integrate each basis function and its normal derivative directly on all edges.
    # The outflow sign follows Fourier's law -k h grad(T) dot n.
    j = np.arange(1,M+1)
    k = np.pi*j/L
    integral = (1-(-1.)**j)/k
    outward = k*(1-(-1.)**j)
    stored = C * (integral @ coeff @ integral)
    flux = PLATE["k_W_mK"]*PLATE["thickness_m"] * (
        outward @ coeff @ integral + integral @ coeff @ outward)
    lost = np.r_[0., np.cumsum((flux[1:]+flux[:-1])*dt/2)]
    supplied = P * np.arange(len(coeff))*dt
    residual = supplied-lost-(stored-stored[0])
    fractions = np.divide(abs(residual), supplied, out=np.zeros_like(residual), where=supplied>0)
    return np.column_stack((supplied,stored,lost,residual,fractions,flux))


def energy_summary(rows):
    i = int(rows[:,4].argmax())
    return dict(final_input_J=float(rows[-1,0]), final_stored_J=float(rows[-1,1]),
                final_outflow_J=float(rows[-1,2]), final_residual_J=float(rows[-1,3]),
                final_imbalance_percent=float(100*rows[-1,4]),
                worst_imbalance_percent=float(100*rows[i,4]), worst_time_s=float(rows[i,0]/P))


def run(out):
    configure()
    if (out/"protocol.json").read_bytes() != (ROOT/"protocol.json").read_bytes():
        raise ValueError("Mismatched evaluation protocol")
    for f in ["pinn.py","train.py"]:
        if (out/f).read_bytes() != (ROOT/f).read_bytes():
            raise ValueError("Use the original model implementation for this run")
    rod = rod_test(restored("rod",out))
    model = restored("plate",out)
    with torch.no_grad():
        pinn = model.grid(torch.from_numpy(times), N).numpy()
    raw = (ROOT.parent/"ui/model.js").read_text().strip()
    saved = json.loads(raw.removeprefix("const model=").removesuffix(";"))
    weights = np.array(saved["w"])
    spectral = engine.predict(weights,times)
    js = subprocess.check_output(["node", str(ROOT/"browser-fields.cjs")])
    js_net, js_ref = np.array(json.loads(js)).reshape(2,len(times),N,N)
    refs = {}
    powers = {}
    for n in PLATE["reference_nodes"]:
        stride = (n-1)//(N-1)
        refs[n] = engine.reference(n)[:,::stride,::stride]
        powers[n] = source_check(model,n)
    coarse, truth, fine = refs.values()
    comparisons = {name:compare(arr,truth) for name,arr in
                   [("pinn",pinn),("saved",spectral),("ambient",np.zeros_like(pinn))]}
    comparisons.update(pinn_vs_saved=compare(pinn,spectral),pinn_vs_fine=compare(pinn,fine),
                       saved_vs_fine=compare(spectral,fine))
    refinement = dict(rms_41_81_K=rms(coarse-truth), rms_81_161_K=rms(truth-fine),
                      ratio=rms(truth-fine)/rms(coarse-truth),
                      max_81_161_K=float(abs(truth-fine).max()))
    parity = dict(saved_K=float(abs(spectral-js_net).max()), reference_K=float(abs(truth-js_ref).max()))
    bounds = {name:constraints(a) for name,a in [("pinn",pinn),("saved",spectral),("reference",truth)]}
    residual = pde_check(model)
    sigma = PLATE["sigma_m"]
    # Closed-form finite-domain integral of the independently normalized Gaussian.
    mass = math.prod(sigma*math.sqrt(math.pi/2)*sum(math.erf(d/(sigma*math.sqrt(2)))
                     for d in (a,L-a)) for a in PLATE["heater_xy_m"])
    continuous = float(model.amplitude)*mass
    j = np.arange(1,M+1)
    basis_area = (1-(-1.)**j)*L/(np.pi*j)
    projected = float(C*(basis_area @ model.forcing.numpy() @ basis_area))
    dt = PLATE["energy_step_s"]
    t = np.linspace(0,END,round(END/dt)+1)
    with torch.no_grad():
        coeffs = model.coefficients(torch.from_numpy(t)).numpy()
    saved_coeff = (engine.basis(t)[0] @ weights.T).reshape(-1,M,M)
    energies = {name:energy(a,dt) for name,a in [("pinn",coeffs),("saved",saved_coeff)]}
    # Cross-check modal storage with spatial quadrature on the dense evaluation grid.
    with torch.no_grad():
        dense = model.grid(torch.tensor([float(END)]),401)[0].numpy()
    storage = C*np.trapezoid(np.trapezoid(dense,dx=L/400),dx=L/400)
    metrics = comparisons["pinn"]
    target = np.array(PLATE["heater_xy_m"])*1000
    checks = {
        "analytical_rod": rod["passed"],
        "units": math.isclose(D,PLATE["k_W_mK"]/(PLATE["rho_kg_m3"]*PLATE["cp_J_kgK"]))
                 and (L,D,C)==(engine.L,engine.ALPHA,engine.CAPACITY),
        "axes_and_time": pinn.shape==(31,41,41) and np.array_equal(times,np.arange(31))
                         and all(np.allclose(peaks(a)[1][1:], target) for a in [truth,pinn,spectral]),
        "initial_and_edges": max(max(row.values()) for row in bounds.values()) < limits["constraint_K"],
        "source": max(abs(v-P) for v in [continuous,projected]+[v for r in powers.values() for v in r.values()]) < limits["power_error_W"],
        "reference_refines": refinement["ratio"] < limits["refinement_ratio"],
        "browser_parity": max(parity.values()) < limits["constraint_K"],
        "plate_rmse": metrics["rmse_K"] < limits["plate_rmse_K"],
        "beats_ambient": metrics["rmse_K"] < comparisons["ambient"]["rmse_K"],
        "plate_max": metrics["maximum_K"] < limits["plate_max_K"],
        "peak": metrics["max_peak_error_K"] < limits["peak_error_K"],
        "position": metrics["max_position_error_mm"] is not None and metrics["max_position_error_mm"] < limits["position_mm"],
        "energy": float(energies["pinn"][:,4].max()) < limits["max_energy_fraction"]
    }
    result = dict(rod=rod, comparisons=comparisons, refinement=refinement,
                  browser_parity=parity, bounds=bounds, physical_pde=residual,
                  power=dict(gaussian_W=continuous,projected_W=projected,reference=powers),
                  energy={k:energy_summary(v) for k,v in energies.items()},
                  final_storage_quadrature_J=float(storage),
                  checks=checks, passed=all(checks.values()))
    np.savez_compressed(out/"fields.npz",time_s=times,x_m=np.linspace(0,L,N),y_m=np.linspace(0,L,N),
                        pinn_C=25+pinn, saved_C=25+spectral, reference_C=25+truth, refined_C=25+fine)
    with (out/"frames.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["time_s","pinn_peak_C","saved_peak_C","reference_peak_C","pinn_rmse_K","saved_rmse_K","pinn_max_error_K"])
        for i,time in enumerate(times):
            writer.writerow([time,*[25+a[i].max() for a in (pinn,spectral,truth)],
                             rms(pinn[i]-truth[i]),rms(spectral[i]-truth[i]),abs(pinn[i]-truth[i]).max()])
    for k,rows in energies.items():
        np.savetxt(out/f"{k}_energy.csv",np.column_stack((t,rows)),delimiter=",",comments="",
                   header="time_s,input_J,stored_J,outflow_J,residual_J,imbalance_fraction,edge_flux_W")
    sources = [ROOT.parent/f for f in ("ui/model.js","engine/train.py","ThermoScope.html")]
    sources += [ROOT/f for f in ("validate.py","browser-fields.cjs")]
    result["sha256"] = {str(f.relative_to(ROOT.parent)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sources}
    (out/"validation.json").write_text(json.dumps(result, indent=2, allow_nan=False))
    print(json.dumps(result,indent=2))
    return result["passed"]


if __name__=="__main__":
    sys.exit(0 if run(ROOT/"runs"/sys.argv[1]) else 1)
