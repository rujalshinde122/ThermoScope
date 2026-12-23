# ThermoScope · 90-second demonstration

Open Studio.html locally in Chrome with stage3.html in the same folder. Use a landscape window at least 1280 × 800 where possible. Reload to return to the baseline. Close the guide before presenting.

**0–20 seconds · Predict**

“Where will this plate get hot? A 10 W heater warms a thin plate whose edges stay at 25 degrees. Our network learned the heat equation without temperature labels.”

Press Run case, then Find peak. Open Configure briefly to show materials, dimensions and boundaries. Close it without changing the case.

**20–45 seconds · Locate the source**

“Two different heaters give the same centre reading. If we can afford just one more sensor, where should it go?”

Open Thermal Intelligence. Try centreline, then Reveal reading. Both fit. Use suggestion and reveal again. Read the actual winning side shown on screen. The predicted difference at the suggestion is approximately 3.73 °C.

**45–65 seconds · Recover missing information**

“We can also recover an unknown input or estimate a field from a few measurements. We score the prediction on locations and times we hid.”

Choose Reconstruct field. Select one sensor and reconstruct. Select five and reconstruct again. Show the two held-out errors. Describe the observed change on this case. The four possible heater sites are known.

**65–90 seconds · Verify the evidence**

“Independent finite differences check the field. Energy accounting checks how much heat is stored or conducted out. Our Mac benchmark uses the same workload on each device.”

Open Research & Compute Lab, Energy, then Device comparison. The saved Mac trial shows 3.53× for 20 training updates and 5.74× for prediction on MPS relative to one CPU thread. These are kernel times. Use Experiments & runs to answer questions about accuracy, adaptive sampling, sensor policies or resource use.

## Rehearsal and fallback

- Confirm organizer rules for prepared code, checkpoints, AI assistance and offline demonstrations. Identify this as a local implementation using synthetic cases. The device table is recorded. Do not present it as live telemetry.
- Without a server, open Studio.html. Without WebGL, open stage3.html for a canvas-only case study or the original ThermoScope.html in the project root. A screenshot fallback is included with the presentation package.
- This covers thin homogeneous rectangular plates, fixed-temperature edges, insulated faces and idealized properties. The single-plate recovery tests are constrained. Adaptive sampling helped two of three seeds. No physical sensor calibration, CUDA timing or distributed implementation is claimed.
