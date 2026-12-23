# Stage 3 · PyTorch forward PINN

[Open the offline interactive report](runs/run01/review.html) or inspect [the machine-readable results](runs/run01/validation.json). The model is a research checkpoint independent of the current Studio application. The original UI and spectral network are unchanged.

## Explain it in one minute

Heat spreads from a 10 W heater through a thin plate. The plate starts at 25 °C. Its edges are held at 25 °C, so some energy escapes as it heats up. We checked the method first on a rod whose temperature is known exactly. For the plate, we represented the temperature rise as a sum of 400 sine patterns. Every pattern is zero along the edges. A small neural network learns how their strengths change over time. PyTorch differentiates its predictions and the optimizer penalizes violations of the heat equation. Only after fitting do we compare with a numerical simulation and the original model. The last check asks whether the energy we supplied can be accounted for by heat stored and heat lost.

## Physical model

For a 200 × 200 × 2 mm homogeneous plate, assume uniform temperature through thickness h, insulated broad faces, constant properties, and no advection. Let u = T − 25 °C. The spatial origin is the lower left. Arrays are indexed [time, y, x]. A 12 mm standard deviation Gaussian heat flux q is centred at (50, 100) mm. SI units are used internally.

    ρ cₚ h ∂u/∂t = k h (∂²u/∂x² + ∂²u/∂y²) + q(x,y)
    C = ρ cₚ h = 4860 J/(m² K)
    α = k/(ρ cₚ) = 8 × 10⁻⁵ m²/s

The source is normalized on a 201² grid, matching the established convention. Integration of the continuous Gaussian gives 9.999973 W. Spatial truncation gives 9.999882 W. In the 81² finite difference reference only interior cells heat up, giving 9.999859 W. These small differences are counted against nominal 10 W in the energy test.

## How training works

- **Rod.** Initial rise is 10 sin(πx/L) K. A trainable time factor multiplies this profile, with initial factor one. Autograd differentiates in x and t. The reference factor exp(−απ²t/L²) is used only by the evaluator.
- **Plate.** A double sine expansion satisfies the edges exactly. A coefficient a for frequencies j and k obeys da/dt + λa = b, where λ = απ²(j²+k²)/L² and b is the projected source divided by C. Write a = (b/λ) g(s) with s = λt. A single network learns g by minimizing mean squared g′ + g − 1 at 1,024 fixed points spaced uniformly in log(1+s). The response includes the factor s/(1+s), enforcing zero rise at startup. Both hidden layers have 24 tanh units. All 673 neural parameters train. The physical spatial basis remains fixed.
- **Optimization.** Adam takes 400 steps, followed by L-BFGS with a strong Wolfe line search. The CSV records objective evaluations including trial steps and final evaluation. Loss is a normalized differential-equation mismatch for the plate. Temperature RMSE is computed independently after restoring the checkpoint. A separate autograd check differentiates the reconstructed field in physical x, y and t at 512 random points.
- **Interpretation.** The dimensionless modal response is specific to this linear, time-independent heating formulation. This is a reduced modal PINN, not a free-form coordinate model. The saved baseline uses separate linear readouts over fixed temporal features. Both share spatial assumptions. The finite difference solver provides the independent comparison. Parameterized materials, geometry changes, adaptive sampling, inverse experiments and performance claims remain outside Stage 3.

## Validation evidence

The [pre-fit plan](PROTOCOL.md) and [numeric settings](protocol.json) fix the seeds, budgets and limits. For 31 seconds including the initial frame on a 41² grid, the PyTorch and original models differ by 0.000250 °C RMS. Their respective RMSE values against the 81² solver are 0.001057 °C and 0.001032 °C. The corresponding values against 161² are 0.000352 °C and 0.000259 °C. The original fit remains slightly closer on both grids. The RMS change from 81² to 161² is about one quarter of that from 41² to 81². Neither solver is physical ground truth. All reported hotspot positions use a 5 mm comparison grid. Zero location error does not resolve sub-grid offsets.

The energy check computes C times the integral of temperature rise over the plate. It independently integrates −k h times the outward normal derivative along the four edges. Both spatial integrals use the actual sine coefficients. Outward power is accumulated using 0.05 s trapezoids. A separate 401² spatial quadrature cross-checks final stored energy. The residual is nominal input minus cumulative outflow minus change in storage. At t = 0 the relative error is undefined. Its zero CSV placeholder is excluded from interpretation. Peak positive-time imbalance was 0.226%, with 0.0162% at 30 s. There was no energy penalty added to training.

## Reproduce locally

From science/ on the tested native arm64 Python 3.14 environment, use the existing .venv or recreate it with the first two commands. Node is needed to evaluate the original HTML bundle. Use a fresh identifier for each training run.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
shasum -a 256 -c protocol.sha256
.venv/bin/python train.py run02
.venv/bin/python -B validate.py run02
.venv/bin/python report.py run02
open runs/run02/review.html
```

To verify the existing fit without retraining, run `.venv/bin/python -B validate.py run01`. Validation regenerates the metrics and evaluation arrays. The browser test `node check-report.mjs run01` uses Studio's Playwright installation and local Chrome. The machine passed a separate float32 Metal second-derivative check with CPU fallback disabled. Both fits and scientific validation used CPU float64. The execution sandbox blocked PyTorch initialization, so these ran in the local macOS environment.

## Run contents

- [Checkpoints](runs/run01/) contain rod.pt and plate.pt plus the model code and frozen protocol. Call configure() before restored("plate", path) in pinn.py. The grid method returns temperature rise in kelvin.
- [Evaluation arrays](runs/run01/fields.npz) contain absolute temperatures in °C, coordinates in metres and time in seconds. [Frame metrics](runs/run01/frames.csv) compare predictions against the 81² solver.
- [Plate loss](runs/run01/plate_loss.csv), [rod loss](runs/run01/rod_loss.csv), [PyTorch energy](runs/run01/pinn_energy.csv) and [original model energy](runs/run01/saved_energy.csv) retain the full histories. The report uses float32 rises for display and the validation JSON records float64 metrics.
