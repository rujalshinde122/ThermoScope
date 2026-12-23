# ThermoScope Studio · TS-27.1

[Launch the offline build](dist/Studio.html) in Chrome, or run `npm --prefix studio start` at the project root and open [Studio on this Mac](http://127.0.0.1:8730/). For a fresh development copy install Node 24.18 or newer and run `npm --prefix studio ci` once. The offline build needs only a desktop browser with WebGL 2. Keep stage3.html beside Studio.html for the archived validation report. No Python service or internet connection is needed to present.

## Controls

- **Simulation Studio** opens the parameterized model. Configure sets the material, plate dimensions, edge temperature, optional preheat and normalized heater coordinates. B reflects A horizontally. Drag to rotate, choose Top to inspect, or use the arrow keys for one grid interval. Export CSV saves all 52,111 field samples for the current configuration. Relief is a plot of temperature.
- **Thermal Intelligence** separates the initial ambiguity exercise, unknown power, sparse reconstruction and history-based placement. These controlled experiments use Plate 01 regardless of the forward case. Change the observation budget on the same case before selecting New hidden case.
- **Research & Compute Lab** follows Studio's case and time. Accuracy and Energy show active-case checks. Training lets you return to the original plate and refit its output coefficients on CPU. Device comparison shows recorded times or imports a local thermoscope-v1 report. Experiments & runs opens the frozen validation, refinement, sensor and hardware studies.
- Immersive keeps the experiment in view. Open Case setup to edit the forward case or select a Lab tab to reveal its details. Guide explains the active workspace. Escape closes a dialog. Reload clears session changes.

## Build and test

Run inside studio/. The scientific code and reproducibility instructions are in [the research record](../science/RELEASE.md).

- `npm test` checks original field parity, family evaluation and energy against all 12 held-out cases, invalid inputs, reconstructions, sensor decisions and report handling.
- `npm run build` type-checks and creates dist/ plus a single-file offline build. The embedded Three.js renderer, model and evidence intentionally exceed Vite's default chunk warning threshold. pack.mjs inlines the production JS and CSS. Keep the Stage 3 report as a sibling file.
- `npm run check:browser` serves the build temporarily on loopback port 8731 and exercises Chrome with external requests blocked. It separately opens the file build offline. Captures go into shots/. The standalone Stage 1 and original HTML files remain available.
- `node snapshot.mjs` refreshes only the legacy model snapshot. Run only after reviewing upstream changes.

## Review materials

[90-second presentation](DEMO.md) · [Scientific methods](../science/RELEASE.md) · [Results and checkpoints](../science/release/) · [Original analytical checks](../science/runs/run01/review.html)
