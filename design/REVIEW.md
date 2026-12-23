# ThermoScope · Stage 1 review

[Offline study](index.html) · [Local preview](http://127.0.0.1:8727/)

Choose A or B in the header. The investigation and lab use A. Switching workspaces resets the case. I recommend A because moving the probe immediately updates the visible history and its numerical comparison. B gives the specimen more space, with an extra action to inspect the numbers.

| Workspace | Original | Proposed |
| --- | --- | --- |
| Simulation Studio | [Simulation](shots/original-studio1280.png) | [A](shots/studio1440.png) · [B](shots/dark1440.png) · [Drawer](shots/drawer.png) |
| Thermal Intelligence | [Investigation](shots/original-investigation1280.png) | [Candidates](shots/probe1440.png) · [Ambiguous](shots/ambiguous.png) · [Resolved example](shots/resolved.png) |
| Research & Compute Lab | [Compute Lab](shots/original-lab1280.png) | [Comparison](shots/lab1440.png) · [Devices](shots/devices.png) |

## Design audit

- The original sidebars and permanent chart leave roughly a third of the 1280 × 800 window for the scene. The default probe repeats the peak, its callout overlaps the subtitle and the raised surface can suggest physical deformation. The original opens at 20 W. Both studies start on a flat 10 W plate at 30 s with P at (80, 120) mm. The 25–32 °C scale stays fixed during playback. Changing power rescales the range between runs.
- At 1280 × 800 the original left pane requires 75 px of additional scrolling in Simulation and 370 px in Compute Lab. At 1440 × 900 Compute Lab still hides 172 px. At 960 × 600 the original minimum height of 783 px cuts off the chart. The small axis and hint text is difficult to read at screen-share scale.
- Original canvas picking requires a pointer. Rebuilding the inspector on every frame loses keyboard focus on its buttons. The studies support tabbing to a plate, moving in 5 mm steps, scrubbing with native range controls and closing the drawer with Escape. Rotation is a limited oblique projection. Top is best for picking. Relief encodes temperature.
- The original disagreement field can look like two simultaneous sources. The paired maps show two alternatives. Focus either map, press ↑ once and reveal. Both candidates survive. Use the suggested point and reveal again. The random side generates a noiseless virtual reading. The model gap at (50, 75) mm is 3.73 °C at 30 s.
- Compute Lab synchronizes both fields and a separate 0–12 mK error scale. The summary distinguishes the frame from the full run. One millikelvin equals 0.001 °C.

## Interaction references

- [SimScale integrated post-processor, figures 2–6](https://www.simscale.com/docs/post-processing/new-integrated-post-processor/) pairs point inspection with a calibrated legend. Keep the scale steady when moving the probe.
- [Ansys Discovery interface guide](https://ansyshelp.ansys.com/public/views/secured/corp/v242/en/discovery/UDA/user_manual/environment/topics/c_ui_terminology_overview.html) groups tools and inputs near the model. B exposes camera tools and opens case settings on demand.
- [COMSOL Desktop screenshot guide, p. 27](https://cdn.comsol.com/company/comsol-brand-guide.pdf#page=27) links a selected model node to its settings alongside graphics. A condenses that relationship into a plate disclosure and one inspector.

## Scientific scope

The supplied standalone app is assembled by build.py. This checkout has no Git metadata. The studies use copies of ui/model.js and ui/physics.js and a wrapper around ui/example.json.

- engine/train.py fits 400 modal readouts with 24 offset tanh features of log time each. Double sine functions enforce fixed edges. Only the output coefficients are fitted to the projected conduction equation. Python uses least squares. The original browser refit uses regularized normal equations and a numerical check.
- The homogeneous 200 × 200 × 2 mm plate starts at 25 °C with 25 °C edges and insulated faces. The Gaussian source has σ = 12 mm. Linear scaling assumes constant material properties. Mirroring assumes symmetric geometry and boundary conditions. Material alternatives are disabled. Run case plays the computed prediction.
- The explicit 81 × 81 reference steps by 0.0125 s. The 41 × 41 comparison at 31 times gives 52,111 samples, RMSE 0.00103217 °C and maximum absolute difference 0.01097715 °C at 10 W. Physical accuracy, energy closure and held-out generalization remain open.
- The probe experiment maximizes instantaneous separation at 30 s subject to exclusion zones. The ±0.10 °C test is a demonstration tolerance. It does not fit an inverse PINN or establish an optimal policy across cases.
- engine/bench.py uses a separate float32 workload with QR preprocessing, 20 gradient steps and median kernel times. The supplied Linux x86_64 NumPy run shows 1.18× fit speedup and 0.86× prediction speedup with eight requested threads. Thread limits do not establish utilization. Preprocessing, transfers, rendering and reference costs are excluded. benchmark.command was left unrun. MPS, CUDA, utilization and end-to-end timing remain unverified.
- The studies omit report import, CSV export, live refitting and a production renderer. Keep the original for its existing workflows. Confirm prepared-asset rules before event use.

## Reproduce

From design/ run `python3 -m http.server 8727 --bind 127.0.0.1` if needed. The standalone index.html embeds the scripts and styles. After editing the study, `node bundle.cjs` updates only that file. Playwright Core is local to design/ for Chrome QA. Run `node review.cjs original`, `node review.cjs file`, `node review.cjs` and `node interactions.cjs` for captures and interaction checks. The original `node tests/check.cjs` runs from the root using a DOM harness.
