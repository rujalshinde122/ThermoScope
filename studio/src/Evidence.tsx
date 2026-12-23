import { useEffect, useState, useRef } from "react";
import { X } from "lucide-react";
import polished from "./evidence/adaptive-polished.json";
import coverage from "./evidence/adaptive-coverage.json";
import trials from "./evidence/adaptive.json";
import scores from "./evidence/validation.json";
import hardware from "./evidence/devices-Darwin.json";
import model from "./evidence/model.json";
import intel from "./evidence/investigations.json";

const names = [
  "Held-out cases",
  "Adaptive learning",
  "Sensor trials",
  "Hardware",
];
const f = (n: number, d = 3) => n.toFixed(d);
export function Evidence({ close }: { close: () => void }) {
  const [tab, select] = useState(0),
    [stage, set] = useState(3),
    [seed, choose] = useState(7);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  const [round, setRound] = useState(2);
  const results = [trials, coverage, polished][round];
  const rows = (round === 0 ? trials : coverage)
    .filter((r) => r.seed === seed)
    .sort((a, b) => +("Adaptive" === a.method) - +("Adaptive" === b.method));
  return (
    <dialog
      className="research"
      ref={dialog}
      onCancel={close}
      aria-label="Experiments and runs"
    >
      <div className="row">
        <h1>Experiments &amp; runs</h1>
        <button onClick={close}>
          <X />
          Close
        </button>
      </div>
      <div className="workflow">
        {names.map((s, i) => (
          <button key={s} aria-pressed={i === tab} onClick={() => select(i)}>
            {s}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <h2>TS-27.1 · parameterized PyTorch PINN</h2>
          <p>
            48 training cases · {scores.filter((s) => s.passed).length} of{" "}
            {scores.length} held-out cases passed · 81² independent solver ·
            illustrative material presets
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Material",
                  "Size · mm",
                  "X, Y · %",
                  "Edge + rise",
                  "W",
                  "RMSE · K",
                  "Peak Δ · K",
                  "Δ mm",
                  "Energy gap",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scores.map(({ case: v, metrics: m }, i) => (
                <tr key={i}>
                  <td>{v[0]}</td>
                  <td>{v.slice(1, 4).join(" × ")}</td>
                  <td>{v.slice(4, 6).join(", ")}</td>
                  <td>
                    {v[6]} + {v[7]}
                  </td>
                  <td>{v[8]}</td>
                  <td>{f(m.rmse_K, 5)}</td>
                  <td>{f(m.peak_K, 4)}</td>
                  <td>{m.final_position_mm}</td>
                  <td>{f(m.energy_percent)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Peak Δ is the largest peak temperature error. Position is evaluated
            at 30 s. Energy is the largest cumulative imbalance at 0.05 s
            intervals. Results belong to these cases only.
          </p>
          <a target="_blank" href="./stage3.html" rel="noreferrer">
            Open original Stage 3 rod and plate report ↗
          </a>
        </>
      ) : tab === 1 ? (
        <>
          <h2>Residual-based adaptive refinement</h2>
          <p>
            Research only · Adaptive RMSE improved on two of three seeds.{" "}
            {round === 0
              ? "All three adaptive runs missed the 5% energy gate."
              : round === 1
                ? "Adding 512 modal constraints brought one adaptive run within 5%."
                : "After 160 additional L-BFGS steps all six runs passed the energy gate."}
          </p>
          <div className="row">
            <label>
              Trial
              <select value={round} onChange={(e) => setRound(+e.target.value)}>
                {["Initial", "+ Coverage", "+ L-BFGS"].map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Seed{" "}
              <select value={seed} onChange={(e) => choose(+e.target.value)}>
                {model.plan.rar.seeds.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Sampling at step {stage * 120}{" "}
              <input
                type="range"
                min="0"
                max="3"
                value={stage}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
            <span>384 sites · 480 Adam steps</span>
          </div>
          <div className="clouds">
            {rows.map((r) => (
              <div key={r.method}>
                <b>{r.method}</b>
                <svg
                  viewBox="0 0 300 200"
                  aria-label={r.method + " sampling locations"}
                >
                  {r.evolution[stage].points.map(([x, y, t], i) => (
                    <circle
                      key={i}
                      cx={50 + 200 * x}
                      cy={200 * (1 - y)}
                      r="2.4"
                      opacity={0.25 + (0.75 * t) / 30}
                      fill={i >= 288 && stage ? "#d96c2c" : "#3477c5"}
                    >
                      <title>
                        {f(200 * x, 1)}, {f(200 * y, 1)} mm · {t} s
                      </title>
                    </circle>
                  ))}
                </svg>
              </div>
            ))}
          </div>
          <p>
            Orange marks replacement points. Opacity increases with time. Both
            methods evaluate the same candidate pools. Sampling is included in
            elapsed time.
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Strategy",
                  "Seed",
                  "RMSE · K",
                  "Max residual · K/s",
                  "Energy gap",
                  "Selection · ms",
                  "Total · s",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.seed + r.method}>
                  <td>{r.method}</td>
                  <td>{r.seed}</td>
                  <td>{f(r.rmse_K, 5)}</td>
                  <td>{f(r.max_residual_K_s, 4)}</td>
                  <td>{f(r.energy_pct, 2)}%</td>
                  <td>{f(1000 * r.sampling_s, 1)}</td>
                  <td>{f(r.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : tab === 2 ? (
        <>
          <h2>Choose one additional sensor</h2>
          <p>
            Four mirrored pairs · 15 readings per probe · same observation
            budget · held-out RMSE in °C
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Policy",
                  "Correct",
                  "Wrong",
                  "Unresolved",
                  "Mismatch",
                  "Before",
                  "After",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {intel.placement.map((r) => (
                <tr key={r.method}>
                  <td>{r.method}</td>
                  <td>{r.correct}</td>
                  <td>{r.wrong}</td>
                  <td>{r.unresolved}</td>
                  <td>{r.mismatch}</td>
                  <td>{f(r.before, 4)}</td>
                  <td>{f(r.after, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Inverse power and sparse reconstruction</h2>
          <p>
            Power MAE in watts · mean reconstruction RMSE on withheld locations
            and odd seconds in °C
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Noise · K",
                  "Probes",
                  "Power fit",
                  "Single reading",
                  "Reconstruction",
                  "Prior",
                  "Interpolation",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {intel.groups.map((g) => (
                <tr key={g.sigma + "-" + g.n}>
                  <td>{g.sigma}</td>
                  <td>{g.n}</td>
                  <td>{f(g.power.mae)}</td>
                  <td>{f(g.power.simple_mae)}</td>
                  <td>{f(g.sparse.heldout, 4)}</td>
                  <td>{f(g.sparse.prior, 4)}</td>
                  <td>{f(g.sparse.interpolation, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            360 inverse fits · {intel.inverse.ambiguous} ambiguous ·{" "}
            {intel.inverse.outside} out of range · 90 sparse trials. Virtual
            experiments only.
          </p>
        </>
      ) : (
        <>
          <h2>
            Measured on this Mac · {hardware.host} · PyTorch{" "}
            {hardware.torchVersion}
          </h2>
          <p>
            Median of five trials, three calls each after two warm-ups. Each fit
            resets the same checkpoint and performs 20 float32 SGD updates at
            8,192 identical modal samples. Prediction covers all 52,111 field
            samples.
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Device",
                  "Fit ms",
                  "Speedup",
                  "Predict ms",
                  "Speedup",
                  "RMSE · °C",
                ].map((s, i) => (
                  <th key={i}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hardware.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{f(r.train)}</td>
                  <td>{f(hardware.rows[0].train / r.train, 2)}×</td>
                  <td>{f(r.predict)}</td>
                  <td>{f(hardware.rows[0].predict / r.predict, 2)}×</td>
                  <td>{f(r.rmse, 7)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Utilization and memory</h2>
          <table>
            <thead>
              <tr>
                {[
                  "Device",
                  "Fit CPU",
                  "Predict CPU",
                  "System GPU",
                  "Process peak",
                  "Live GPU tensors",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hardware.rows.map((r) => (
                <tr key={r.name}>
                  <td>
                    {r.device} · {r.threads} thread(s)
                  </td>
                  <td>{f(r.train_cpu_pct, 1)}%</td>
                  <td>{f(r.predict_cpu_pct, 1)}%</td>
                  <td>
                    {r.gpu_system_mean_pct == null
                      ? "—"
                      : f(r.gpu_system_mean_pct, 1) + "%"}
                  </td>
                  <td>{f(r.process_highwater_bytes / 1048576, 1)} MiB</td>
                  <td>
                    {r.accelerator_live_bytes == null
                      ? "—"
                      : f(r.accelerator_live_bytes / 1048576, 2) + " MiB"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            CPU process time divided by elapsed time, where 100% means one busy
            core. Thread limits do not pin cores. Peak RSS is cumulative across
            this process. System GPU is the mean of a separate mixed workload
            sample from macOS, including other apps.
          </p>
          <p>
            MPS synchronized, fallback disabled. Kernel times exclude setup,
            host transfers, rendering and the reference. CUDA has no local
            measurements.
          </p>
        </>
      )}
    </dialog>
  );
}
