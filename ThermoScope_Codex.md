# ThermoScope • Local Codex handoff

Act as the product designer, frontend engineer and scientific computing partner for our WCE Hackathon 2027 PS3 presentation. Work locally on my Apple Silicon M5 MacBook Air. I know heat transfer and basic ML. Explain unfamiliar implementation decisions briefly as we test them. Keep the project private. Do not deploy, push, purchase services or change system settings.

**Release status · TS-27.1** — Stages 1–8 have a local implementation and evidence on the M5. Engineering is the default and Immersive is available throughout. See studio/README.md for launch, studio/DEMO.md for rehearsal and science/RELEASE.md for measured results and limitations. The numbered sections below record the original stage gates. Earlier stop points have been reviewed. Physical calibration, broader domains and distributed PINNs remain out of scope. CUDA needs a separate NVIDIA host. Retain the original demo, design studies and evidence.

## The product and audience

An engineer should be able to apply heat, inspect a prediction and use one extra measurement to distinguish two plausible heater locations. Judges should understand the question in ten seconds and see evidence within ninety seconds. Keep this industry-neutral. The platform must eventually demonstrate a physics-informed network, heat conduction and energy conservation, material and boundary conditions, predictions across space and time, visualization, parallel training and prediction, sequential vs parallel timing, speedup, utilization and accuracy. Distinguish completed work from proposed experiments. Follow the actual competition rules for prepared assets.

## Stage 1 — Inspect, then design

1. Locate the project root using README.md, build.py, ui/, engine/ and tests/. Read local instructions, check Git status if applicable, inspect the README and relevant source files. Open the original ThermoScope.html in a local browser and capture its three views if possible. Run node tests/check.cjs if available. This is a test harness, not a full browser test. Report observed issues, including first-load hierarchy, keyboard usability, overlap and readability at presentation scale. Do not modify existing files or install global tools.
2. Confirm the baseline. The current model has fixed sine spatial features, tanh temporal features and fitted output coefficients. It estimates a 2D thin plate. The 3D height surface visualizes a field. Power scaling and mirrored heater placement have physical assumptions. The existing two-choice probe experiment is not a trained inverse PINN. Existing benchmark examples are Linux CPU data. Verify these facts in the code.
3. Study official screenshots of SimScale, Ansys Discovery and COMSOL if web access is available. Link the references and explain one interaction worth adopting from each. Avoid copying their visual assets. If browsing fails, proceed from this brief.
4. Build two genuinely different high-fidelity Simulation Studio design studies in a new design/ folder. A should be a light, restrained CAD workspace with a large central object, compact toolbar and one contextual inspector. B should emphasize the specimen with a dark neutral viewport, a low-profile tool strip and a temporary property drawer. Change the composition, not just the palette. Use the same real plate case, time and colour scale in both. Use the existing prediction data where possible. Clearly label any illustrative values. Do not invent measurements.
5. For your preferred direction, create matching Thermal Intelligence and Compute Lab mockups. Deliver four inspectable screens in total. Use a working local visual prototype with isolated files or a local preview, plus screenshots if supported. Prefer a dependency-free design study or existing tools. Keep any necessary development packages scoped to design/. No changes to the existing app, training scripts or model. Do not stop at a written plan.
6. Open each preview, inspect at 1440 × 900 and 1280 × 800 CSS pixels, and fix obvious layout problems. Check at reduced screen-share size. If browser access fails, state which checks remain. Give me the live local URL or exact preview paths and a short explanation of the differences. Ask which design to carry forward.

## Design constraints

- Open directly to a useful engineering scene. No marketing page, hero copy, oversized titles, generic KPI card grids, glass effects, neon chrome, decorative gradients, endless toggles, emoji or unconnected dummy controls.
- Let the object occupy most of the screen. Keep one clear next action and a visible mode selector. Show only the controls relevant to the selected object or task. Hide numerical training settings until requested. Use a restrained palette, crisp engineering typography, tabular numerals, consistent units, visible focus and generous spacing. Reserve saturated colour for scientific data.
- Use a flat, realistically shaded plate with a thermal texture, calibrated colour legend, orientation guide and clear probe markers. Offer height relief as a secondary plot. Do not imply physical deformation. Keep camera and timeline controls clear of the specimen. Keep temperature scales fixed during playback and comparison.
- Simulation Studio should support selecting the plate, material, heater and power, running the case, scrubbing time, inspecting a location and comparing traces. In the design study, indicate unsupported material options explicitly.
- Thermal Intelligence should let a judge see the ambiguity at the centre, choose a probe, compare against the suggested location and reveal the hidden reading. Show when observations remain ambiguous. Give inverse property estimation a separate, clearly identified future workflow.
- Compute Lab should show prediction, reference and absolute error at a shared time. Provide accessible training, device comparison and accuracy details without overwhelming the default view. Identify the source of every run. The first view should answer whether the model agrees with the reference.

## Stage 2 — After my visual choice

Build a live, editable application in a separate studio/ directory. Prefer React, TypeScript, Vite, Three.js and React Three Fiber. Keep the existing prototype runnable as a fallback. Use local assets, pinned dependencies and a lockfile. Keep scientific computations separate from rendering. Reuse validated model weights and data through typed adapters. Add FastAPI only for Python workloads that need it. Bind local services to loopback. Avoid requiring internet during the presentation.

Start with one working vertical slice. Open Plate 01, control heater power, switch A/B, animate time, rotate the actual mesh, click to inspect and compare the predicted and reference traces. Implement the chosen visual design, inspect it in the browser and fix interaction defects. Then port the investigation and compute workflows. Preserve CSV export and the ability to load measured results. Provide one local start command and leave the preview running. Stop for review before expanding the physics.

### Stage 2 acceptance criteria

- Simulation Studio answers “How will heat spread?” Use Plate 01 with the existing weights, reference and CPU refit. Identify the fixed material, dimensions, edges and assumptions. Show why changing the material requires a new model. No unsupported selectors. Test the 10 W baseline, mirror symmetry, scaling, time indexing and full CSV export.
- Thermal Intelligence answers “Where should I measure next?” Walk through centre ambiguity, one additional virtual reading, a suggestion and a decision with the ±0.10 °C rule. Offer a reproducible ambiguous example. Hide unrevealed answers. Distinguish sensor placement from the future inverse and reconstruction workflows.
- Research & Compute Lab answers “How accurate and fast is it?” Show synchronized fields, frame and full-run error, separate training and device evidence and explicit report provenance. Preserve validated local report import. Never infer utilization from thread count.
- Each workspace has an on-demand guide with an example, terms and limitations. Switching between Engineering and Immersive preserves the experiment, probe, view, clock and results. Inspect both modes in Chrome at 1440 × 900, 1280 × 800 and reduced screen-share size. Test keyboard paths and offline operation. No deployment.

## Stage 3 — Scientific foundation

Keep three independently identifiable paths. Retain the spectral baseline, build a PyTorch forward PINN with automatic differentiation, and maintain an independent numerical reference. Check an analytical rod problem before reproducing Plate 01. Verify axes, SI units, time indexing, edge and initial values, source integral and reference convergence under refinement. Compare cumulative supplied energy minus boundary outflow to stored energy. Record the treatment of zero input and the through-thickness assumption. Check local device feasibility early, without claiming acceleration.

Before fitting, freeze evaluation cases, seeds, tolerances and comparison budgets. Report MAE, RMSE, peak and position error, energy imbalance and error relative to a constant-temperature baseline. The team proposal's provisional targets are forward RMSE below 1 °C, reconstruction RMSE below 2 °C, hotspot error below 10 mm and cumulative energy imbalance below 5% for nonzero heating. Revisit these against numerical uncertainty and temperature rise before claiming success. Retain failed cases.

## Stage 4 — Generalized parameterized PINN

Train a single model across defined ranges, starting with material properties, then heater power and location, rectangular dimensions and finally initial and boundary conditions. Consider dimensionless coordinates and time. Document conductivity, density and specific heat sources or label synthetic presets. Both solver and model must use the properties. Hold out entire parameter combinations and compare against fresh references without retraining. Report errors by case and reject unsupported conditions. Linearity and symmetry alone do not demonstrate learned generalization.

## Stage 5 — Adaptive physics-based learning

Implement residual-based adaptive refinement (RAR). Evaluate the heat-equation residual on independent candidate space-time points, refine high-residual regions, retain coverage and continue training. Compare uniform and adaptive runs at matched point and compute budgets across seeds, including sampling cost. Show point evolution, maximum residual, held-out temperature error, energy imbalance and wall time. Claim improvement only with supporting results.

## Stage 6 — Thermal Intelligence experiments

1. **Forward and inverse modelling.** With heater position known, estimate unknown power from noisy virtual histories. Fit one parameter at a time. Hide truth, compare with a simple estimator, test on withheld probes and report ambiguity and failure. Extend to diffusivity only when identifiable.
2. **Sparse field reconstruction.** Hide a genuinely unknown heating condition and most reference values. Recover the complete field from sparse observations and physics. Vary observation count and noise. Score withheld locations and times against a no-observation baseline and interpolation.
3. **Intelligent sensor placement.** Rank accessible points by disagreement between plausible histories, acquire one observation and update the reconstruction. Test against fixed, random and hottest-accessible strategies with equal observation budgets. Report before/after withheld error, correct, unresolved and wrong decisions over multiple source pairs. Separate this from the current instantaneous two-choice demonstration.

## Stage 7 — Parallel computing and benchmarks

Review benchmark.command and engine/bench.py first. Check native arm64 Python, disk space and MPS availability. Use a project-local virtual environment. Explain any large downloads before setup. Run matched single-thread CPU, multithread CPU and Apple GPU workloads where available. Disable silent GPU fallback and synchronize GPU timings. Verify the device used, repeat trials, report median times, speedups, accuracy and measured resource utilization where available. Distinguish thread limits from physical cores and timed kernels from end-to-end runs. Do not substitute CUDA on the Mac or promise a speedup. Preserve the original example report and store Mac results separately.

Benchmark both training and batched prediction with identical starting weights, precision, points and steps. Compare CUDA locally on the RTX 4060 when available. Record memory and resource utilization with the measurement method or mark unavailable. Keep distributed domain decomposition and complex geometry as optional extensions.

## Stage 8 — Presentation readiness

Test all three workspaces in both modes offline. Prepare a 90-second script, reproducible launch steps, a fallback if a live run fails, and a short list of limitations. Do not claim a screen, hardware path or scientific result was verified unless you actually tested it.
