# ThermoScope · TS-27.1 reproducibility record

All experiments are synthetic. The browser evaluates exported weights in JavaScript. It runs a separate finite difference calculation for each active configuration. There is no remote service, hardware polling or Python training in the production UI. The legacy browser refit remains available under Training.

## Reproduction

Keep the supplied results intact. Run in a copy of the project if you want to retain both the supplied and regenerated files. From science/ use the existing native arm64 environment on this machine. For a clean macOS install create a Python 3.14 virtual environment and install requirements.lock locally first. For CUDA use the corresponding CUDA-enabled PyTorch distribution on the NVIDIA machine. This Mac has no CUDA device.

```sh
shasum -a 256 -c release/frozen.sha256
shasum -a 256 -c release/addendum.sha256
shasum -a 256 -c release/refine.sha256
.venv/bin/python -B family.py
.venv/bin/python -B adaptive.py
.venv/bin/python -B adaptive.py --coverage
.venv/bin/python -B polish.py
.venv/bin/python -B investigations.py
.venv/bin/python -B hardware.py
.venv/bin/python -B publish.py
cd ../studio
npm test
npm run build
npm run check:browser
```

The initial training budget, three seeds, held-out combinations and tolerances are in [plan.json](release/plan.json). The two supplemental RAR protocols were added after inspecting the preceding trials. They are exploratory. Scripts write to science/release and publish.py copies only compact evidence and weights to Studio. Do not compare machines using row-to-row speedups from different reports. The local Studio report reflects the Mac. Load a separate Windows JSON through Device comparison on a CUDA machine.

## Parameterized forward model

The model accepts 160–240 mm per side, 1.5–3 mm thickness, 5–30 W, heater coordinates within the central 25–75% of each axis, and an edge temperature of 15–40 °C. Select an initial sine profile of 0–4 K peak rise above that edge value. Faces are insulated. The 12 mm standard deviation Gaussian heater and fixed-temperature edges stay constant over 30 s. Uniform initial temperature different from the prescribed edges, convective walls, arbitrary materials and other geometries are outside the model. Material constants are illustrative constant-property presets, with aluminium from the baseline. No grade-specific accuracy is asserted.

We used 48 seeded combinations to train a shared two-layer 24-unit tanh model on 3,072 modal points. For each pair of sine frequencies use λ = k/(ρc) × [(iπ/Ly)² + (jπ/Lx)²]. With forcing b in K/s, initial coefficient a₀ and time t, the coefficient is a₀ + (b/λ − a₀) g(λt, λ). The model learns g subject to g′ + g = 1 and g(0) = 0. Its inputs are scaled log time and log modal rate. Geometry and diffusivity alter those inputs. Source location, power, thickness, thermal storage and initial and edge values also enter through the projection, modal amplitudes and temperature offset. This is physics-based parameterization, not a neural network which learns every parameter dependency independently. Training uses no reference temperatures. The frozen [weights](release/family.pt) and loss history in [model.json](release/model.json) correspond to the final fit.

All 12 held-out combinations passed [the numerical checks](release/validation.json). An independent explicit solver integrates the rectangular heat equation with the sum of directional diffusion ratios at most 0.35. Each case is compared over 31 frames on a 41² grid. The finite difference reference uses 81² nodes. The 24²-mode source uses 201 projection nodes per axis. Input minus integrated edge flux minus stored energy change is checked every 0.05 s including the preheated initial state. Relative error excludes t = 0. The gates apply to tested combinations, not every interpolation in the range. Peak location is measured on the final 41² grid. The heldout.npz axes are case, path (prediction then reference), second, y, x. Values are absolute °C. The original Stage 3 [report](runs/run01/review.html) remains separate.

## Adaptive collocation

The two arms start with identical weights and 384 space-time points grouped by 16 times. Every 120 steps, both evaluate the same 2,048 new candidate points across four new times. Both keep 288 points, including 192 fixed anchors. The control resamples uniformly. RAR selects the 24 largest physical residual magnitudes per new time slice, computed by autograd and analytic spatial eigenvalues against the unprojected Gaussian. Holding audit cost equal isolates selection quality. It cannot establish a speedup over a control that skips all candidate scoring. Test on 4,096 separately seeded points and the full Plate 01 numerical field. Report wall time including sampling, excluding validation and checkpoint writes. Timing variation is expected.

- [Initial experiment](release/adaptive.json) used 480 Adam steps. All three adaptive seeds missed the 5% cumulative energy threshold.
- [Additional coverage](release/adaptive-coverage.json) added 512 log-time modal constraints to each arm. One adaptive seed passed the energy gate.
- [Continued optimization](release/adaptive-polished.json) applied the same 160 L-BFGS updates to all six coverage checkpoints. All passed the RMSE and energy thresholds. Adaptive selection reduced RMSE on two seeds and increased it on one. This is not a general advantage. These single-plate checkpoints are research comparisons. Studio serves the separate family model.

## Virtual experiments

Even seconds from 2 through 30 are observed. Odd seconds from 1 through 29 and all non-sensor locations are withheld. Virtual signals come from finite differences with independent Gaussian noise at standard deviations 0, 0.05 and 0.20 K. Fitting receives only revealed samples and model responses. Truth is used by the evaluator. Browser cases use a separate deterministic sequence from the recorded trials. The experiments use Plate 01 irrespective of the active forward case.

- [Power](release/inverse_trials.json) uses a frozen unit-power response with a known heater. PyTorch optimizes one scalar using L-BFGS. The browser uses the equivalent one-parameter least-squares optimum. Compare 360 trials to the last reading at the centre. Approximate ±1.96 standard errors assume independent noise with a 0.01 K floor and omit systematic model error. Flag half-width over 1 W or an interval outside 5–30 W. Diffusivity is not inferred.
- [Reconstruction](release/sparse_trials.json) hides two active sources among four known possible sites. Each active source is 5–15 W. Solve for four 0–30 W nonnegative coefficients by 150 projected least-squares iterations. Linear superposition assumes constant properties. Across 90 trials compare to a prior of 5 W per candidate and temporal linear interpolation followed by inverse-distance-squared spatial interpolation. A low field RMSE does not guarantee unique source recovery.
- [Placement](release/placement_trials.json) uses four reflected pairs, a centre sensor and one additional history. Exclude edges, the centre and sites within 25 mm of either source. Compare RMS history disagreement, fixed (35, 40) mm, hottest accessible mean field at 30 s, and uniform random placement. Each policy receives matched noise and one measurement history per trial. Exclude the union of measured sites when scoring policies. The interactive single-policy score excludes only its measured sites. Reject both if the best mismatch exceeds three noise standard deviations, with a 0.01 K noise floor. Retain the mean field if unresolved at a likelihood ratio of 20 or on mismatch. [Summaries](release/investigations.json) include 120 trials per policy. Results are conditional on these pairs, powers and noise levels.

## Hardware

[Local measurements](release/devices-Darwin.json) use identical float32 weights, precision, inputs, SGD steps and sample counts. One fit call resets the family checkpoint then fine-tunes it for 20 updates on 8,192 points. One prediction reconstructs all 52,111 field samples. These are batched training and inference kernels, not full training from scratch. Preprocessing, rendering, transfers and reference work are excluded. MPS fallback was disabled. The benchmark checks devices, synchronizes, warms up twice and reports the median of five trials of three calls each. CPU process time as a percentage of elapsed time can exceed 100% across cores. Thread counts are requested limits. Memory is cumulative process RSS high water and live accelerator tensors, not device peak. System GPU percentage comes from IOAccelerator during a separate mixed 1.5 s measurement window. Other processes can affect it. CUDA execution and distributed domain decomposition were not tested here.
