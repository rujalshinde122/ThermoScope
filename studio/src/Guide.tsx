import { useEffect, useRef } from "react";
import { X } from "lucide-react";
const topics = [
  [
    [
      "Run your first case",
      "Configure the plate, then choose a heater and power. Run case animates 31 calculated frames. In Immersive mode open Case setup to see the controls and history. The parameterized network runs locally using exported PyTorch weights.",
    ],
    [
      "Read the plate",
      "Colour represents temperature and each contour joins points of equal temperature. Drag to orbit. Choose Top to inspect a point accurately. Relief uses temperature as height. Reset restores the camera.",
    ],
    [
      "Material and geometry",
      "These constant-property presets are illustrative. Conductivity, density and heat capacity affect both the model and the independent solver. Dimensions and thickness are in mm. Only the stated ranges are supported. Check the Lab for held-out validation. A custom case is a prediction, not a measurement.",
    ],
    [
      "Heat and boundaries",
      "The edges stay at the selected temperature. The faces are insulated. The initial field is uniform unless you add a sine-shaped preheat with its maximum at the centre. A Gaussian heater stays on at constant power. A is specified in percent from the lower left. B reflects A across the vertical centreline.",
    ],
    [
      "Inspect and export",
      "Click or focus the plate and press the arrow keys to move by one grid interval. Probe P shows one point over time. Find peak selects a current maximum. CSV exports all 52,111 field samples with case settings.",
    ],
  ],
  [
    [
      "Two heaters",
      "Only one heater is on. The centre P is equally warm for both. Choose Try centreline and reveal a virtual reading. Both still fit. Use suggestion and reveal again. This first exercise uses the saved spectral model, a single 30 s reading and ±0.10 °C tolerance.",
    ],
    [
      "Estimate power",
      "The heater position is known. Choose 1, 3 or 5 probes. The fit uses even-second readings and a frozen parameterized response to estimate one unknown power. The ± band uses 1.96 noise standard errors with a 0.01 °C floor. It omits model bias. Half-width over 1 W is flagged as ambiguous.",
    ],
    [
      "Reconstruct field",
      "Here two of four possible heater locations are active. The solver hides their powers. Fit four nonnegative strengths from the available histories. Compare the result with the hidden field on odd seconds away from the sensors. Try one probe, then five on the same hidden case.",
    ],
    [
      "Place a sensor",
      "One extra sensor is allowed. Choose a point or accept the maximum RMS gap across 15 readings. The midpoint of both fields is the starting prediction. If the likelihood ratio is below 20, the result stays unresolved. A large mismatch flags neither candidate. The dashed circles exclude points closer than 25 mm to a heater.",
    ],
    [
      "What is measured?",
      "These are repeatable virtual experiments on Plate 01. New hidden case changes the hidden inputs and noise. Recorded trials are a separate seeded evaluation. Open Experiments & runs in the Lab for comparisons across all policies and noise levels.",
    ],
  ],
  [
    [
      "Check accuracy",
      "Studio and Lab share the heater, time and material. The independent 81 × 81 finite difference solver adapts its step to the geometry and diffusivity. The maps share a 41 × 41 grid. Purple uses a separate scale in millikelvin. 1 mK = 0.001 °C.",
    ],
    [
      "Training",
      "The default model learns a shared response for 576 spatial modes. Its weights were fit offline from the heat equation. Toggle to the original fixed plate or refit its 9,600 coefficients on the browser CPU. A successful refit changes only this session and resets plate settings.",
    ],
    [
      "Adaptive learning",
      "Open Experiments & runs. The spatial residual measures a heat-equation violation in K/s. It differs from a temperature mismatch in °C. Compare sampling rounds and matched seeds. Failed energy checks remain visible.",
    ],
    [
      "Benchmarks",
      "The Mac run times 20 updates and a separate prediction kernel. Speedup is first-row time divided by current time. Below 1× means slower. Utilization and scope are under Hardware. Import thermoscope-v1 reports locally. Importing replaces the table, not the recorded study.",
    ],
    [
      "Evidence and limits",
      "The held-out cases use illustrative material properties and fixed-temperature edges. Energy compares input, change in storage and heat leaving all four edges. Check the Stage 3 report for the rod sanity check and the previous model. Numerical agreement does not establish physical accuracy.",
    ],
  ],
];
export function Guide({
  mode,
  title,
  close,
}: {
  mode: number;
  title: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title + " guide"}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="guide">
        <div className="row">
          <b>Guide</b>
          <button onClick={close} aria-label="Close guide">
            <X />
          </button>
        </div>
        <h1>{title}</h1>
        {topics[mode].map(([s, text], i) => (
          <details key={s} open={i === 0}>
            <summary>{s}</summary>
            <p>{text}</p>
          </details>
        ))}
      </div>
    </dialog>
  );
}
