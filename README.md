# ThermoScope • Plate 01

Open **ThermoScope.html** from the extracted folder in a recent Chrome or Safari. The visualization, network, live CPU refit and reference solver work offline. No local server, npm installation or internet connection is needed for those features. Use a laptop in landscape, ideally 1280 pixels wide or more. Open Guide for controls.

## A 90-second demo

1. In Simulation, play the heating cycle. Drag the 3D surface, click a point and compare the two temperature traces. Try 10 and 20 W. Explain that height encodes temperature, while the model assumes a flat thin plate. Select Absolute error to expose the disagreement with the numerical solver.
2. In Investigation, both possible heater positions give the same centre response. The colour shows the difference between predictions. Choose another point on the vertical centreline away from the centre. Read the hidden case and observe the ambiguity. Click Suggest probe, then Read hidden case again. The recommendation maximizes the instantaneous temperature gap at the selected second. It excludes edges, P and sites less than 25 mm from either source. The hidden case is a random noiseless virtual experiment. A candidate survives when its predicted reading is within 0.1°C. Use New hidden case to repeat.
3. In Compute Lab, click Refit network. The live CPU fit replaces the weights only after a numerical check. Inspect the validation error. Import local hardware results if available. The included example is measured on Linux using NumPy. Say which computer produced your results. Export CSV saves the selected heater’s full field including the hidden answer in Investigation.

## Benchmark on an M5 Mac

Use native arm64 Python 3.12 in Terminal. After extracting the ZIP, type cd followed by a space, drag the extracted ThermoScope folder into Terminal and press Return. Run

    bash benchmark.command

The first run needs network access for PyTorch and NumPy and creates a project-local .venv. Check that the report contains Apple GPU · MPS. If Metal is unavailable the script reports CPUs only. In Compute Lab choose Load results.json and select the generated file. Re-import it after a reload. The standalone HTML cannot run PyTorch or detect a GPU. CPU thread counts are requested intra-op counts, not physical core affinity. To inspect the installed runtime use

    .venv/bin/python -c "import platform,torch; print(platform.machine(),torch.__version__,torch.backends.mps.is_available())"

Close busy apps, connect power and repeat a few times. Compare results from the same run. A GPU may be slower for small batches. The script disables silent CPU fallback and synchronizes timed GPU workloads. The MPS and CUDA paths require validation on their respective machines. PyTorch MPS guidance is at https://docs.pytorch.org/docs/stable/notes/mps.html

## What the model learns

This is a reduced physics-informed extreme learning machine. It uses fixed spatial and temporal features and trains the output layer. It is a specialized spectral PINN variant, not a fully connected network trained end to end. It has no temperature labels. Its strong assumptions make the demo feasible. Do not describe it as a general 3D solver or a trained inverse PINN.

The physical domain is a square 0.2 m plate of thickness 0.002 m, density 2700 kg/m³, specific heat 900 J/(kg K), diffusivity 0.00008 m²/s and conductivity 194.4 W/(m K). The initial state and all four edges are 25°C. Both broad faces are insulated. The applied Gaussian heater has standard deviation 12 mm and integrated nominal power 10 W. Temperatures are uniform through thickness. Local energy conservation gives

    ∂T/∂t = α ∇²T + q(x,y)/(ρ c h)

Use a double sine expansion for temperature rise. Each pair of spatial frequencies (j,k) has a temporal amplitude a with

    a′ + α π² (j² + k²) a / L² = projected source

The basis makes the fixed-temperature edges exact. Each amplitude is a linear combination of 24 tanh units with log-time inputs. Subtracting each unit's initial value enforces zero initial rise. We fit 400 × 24 output coefficients against 256 time collocation points per mode using least squares on the differential residual. The Python build uses a stable least-squares solver. The live JavaScript training computes the projected source and analytic derivative matrices anew and solves the normal equations with a small diagonal regularizer. It does not copy reference temperatures into the predictions. Power scaling and left/right mirroring follow from linearity and symmetry. They are not learned generalization to unseen geometries.

The reference is explicit finite differences at 81 × 81 points and 0.0125 s steps. The diffusion ratio is 0.16 per axis. Compare on a common 41 × 41 grid at seconds 0 to 30. At 10 W the supplied fit gives about 0.00103°C RMSE and 0.01098°C maximum absolute difference. Refining the reference to 161 × 161 changes it by up to 0.00812°C on the common grid. The error includes discretization. No physical temperature accuracy is implied. This is a numerical check for the same controlled problem.

## Benchmark protocol and reproducibility

The separate benchmark fits the same temporal readouts with 20 batched gradient steps at learning rate 0.5 in QR-whitened coordinates from zero. QR and basis preparation happen on CPU before timing. Times cover the readout optimization or prediction kernel for all 52,111 field samples. They exclude preprocessing, device transfers, rendering and the reference computation. Each is the median of five trials of three calls after warm-up. Accuracy uses the reference on the CPU. The benchmark uses float32 and the offline fit uses float64. Profiling resource utilization and end-to-end latency remains future work.

    python3 engine/train.py
    python3 build.py
    python3 engine/bench.py --numpy
    node tests/check.cjs

The first command needs NumPy and regenerates ui/model.js. The second bundles all local UI files into ThermoScope.html. The third uses threadpoolctl and NumPy to produce a CPU report. Drop --numpy to use PyTorch CPU and available MPS or CUDA. Node runs logic and canvas-call checks through a minimal DOM harness. Set CANVAS to the path of an installed @napi-rs/canvas package to render the plots in that harness.

## Source map and limitations

- ui/physics.js computes the PINN and reference arrays. ui/fit.js implements browser refitting.
- ui/render.js projects a height mesh with a software depth buffer and point picking. This is a CPU renderer. The benchmark GPU is for computation.
- ui/app.js connects playback, investigation, plots, report import and export. ui/index.html and ui/style.css define the interface.
- engine/train.py and engine/bench.py contain the scientific implementation. ui/example.json is a measured workspace CPU report.

Next checks before a final event build include browser rehearsal on the target Mac, hardware utilization, energy balance over time, noisy and off-grid sources, comparison against random probe placement, and broader geometries. Check organizer rules on prepared code and demonstrations. No external data is uploaded.
