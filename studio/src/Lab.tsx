import { useMemo, useState, type ReactNode } from "react";
import { Upload } from "lucide-react";
import { rms, parseReport, type Report, type Case } from "./science";
import { Legend, Chart, FieldMap } from "./widgets";
import sample from "./evidence/devices-Darwin.json";
import { energy, type Solution } from "./family";
import { Evidence } from "./Evidence";

type Props = {
  c: Case;
  solution: Solution;
  label: string;
  toggle: () => void;
  time: number;
  timeline: ReactNode;
  tab: number;
  select: (t: number) => void;
  report: Report;
  load: (r: Report) => void;
  source: string;
  fit: () => void;
  busy: boolean;
  progress: string;
  dark: boolean;
};
export function Lab({
  c,
  solution,
  label,
  toggle,
  time,
  timeline,
  tab,
  select,
  report,
  load,
  source,
  fit,
  busy,
  progress,
  dark,
}: Props) {
  const [issue, message] = useState(""),
    [open, show] = useState(false);
  const errors = solution.errors[time],
    maxs = solution.errors.map((r) => Math.max(...r) * 1000),
    means = solution.errors.map((r) => rms(r) * 1000);
  const { p, ceiling, err } = solution,
    ratio = p.width / p.height;
  const [evidence, inspect] = useState(false);
  const imported = report !== sample;
  const tabs = (
    <div className="tabs">
      {["Accuracy", "Training", "Device comparison", "Energy"].map((s, i) => (
        <button
          key={s}
          aria-pressed={tab === i && (!dark || open)}
          onClick={() => {
            show(!(open && tab === i));
            select(i);
            message("");
          }}
        >
          {s}
        </button>
      ))}
      <button className="studyButton" onClick={() => inspect(true)}>
        Experiments &amp; runs
      </button>
    </div>
  );
  return (
    <>
      {evidence && <Evidence close={() => inspect(false)} />}
      <div className="toolbar">
        <div className="case">
          <b>{label}</b>
          <span>/</span>Heater {c.right ? "B" : "A"} · {c.power} W · {time} s
        </div>
        <span>{source}　·　41 × 41 samples</span>
      </div>
      <article className={"sheet " + (dark && !open ? "expanded" : "")}>
        <h1>How close is the prediction?</h1>
        <p>
          At {time} s the largest difference is{" "}
          <b>{(Math.max(...errors) * 1000).toFixed(2)} mK</b>. The root mean
          square error is <b>{(rms(errors) * 1000).toFixed(2)} mK</b>.
        </p>
        <div className="maps">
          <FieldMap
            values={solution.predicted[time]}
            max={ceiling}
            ratio={ratio}
            name="PINN prediction"
          />
          <FieldMap
            values={solution.reference[time]}
            max={ceiling}
            ratio={ratio}
            name="Numerical reference"
          />
          <Legend low={p.edge} range={ceiling} />
          <FieldMap
            values={errors}
            max={err / 1000}
            ratio={ratio}
            name="Absolute error"
            error
          />
          <Legend range={err} error />
        </div>
        {timeline}
        {tabs}
        {(!dark || open) && (
          <div id="details">
            {tab === 0 ? (
              <>
                <div>
                  <h2>Error over time · mK</h2>
                  <p>1 mK = 0.001 °C</p>
                  <p>31 frames · 1 s intervals</p>
                </div>
                <Chart
                  a={maxs}
                  b={means}
                  time={time}
                  labels={["Maximum", "RMSE"]}
                  zero
                />
                <div>
                  <div className="row">
                    All frames · RMSE <b>{rms(means).toFixed(3)} mK</b>
                  </div>
                  <div className="row">
                    Reference grid <b>81 × 81</b>
                  </div>
                  <p>Finite differences · Δt = 1/{solution.steps} s</p>
                </div>
              </>
            ) : tab === 1 ? (
              <>
                <div>
                  <h2>{source}</h2>
                  <p>
                    {solution.legacy
                      ? "Original spectral fit · fixed features and 9,600 output weights."
                      : "TS-27.1 · trained on 48 cases. 24 × 24 sine modes and a shared neural time response."}
                  </p>
                  <button onClick={toggle} disabled={busy}>
                    {solution.legacy
                      ? "Use parameterized PINN"
                      : "Compare original · reset plate"}
                  </button>
                </div>
                <div>
                  <b>Original CPU refit · 10 W baseline</b>
                  <p>
                    Activates the original Plate 01 after validation. Resets
                    custom geometry.
                  </p>
                  <p role="status">{progress}</p>
                </div>
                <button className="primary" onClick={fit} disabled={busy}>
                  {busy ? "Fitting…" : "Refit network"}
                </button>
              </>
            ) : tab === 3 ? (
              <Energy solution={solution} time={time} />
            ) : (
              <>
                <div className="report">
                  <b>
                    {imported ? "Imported" : "Measured"} · {report.host} ·{" "}
                    {report.backend}
                  </b>
                  <p>
                    10 W · median kernels ·{" "}
                    {imported ? "external report" : "float32 · 8,192 points"}
                  </p>
                  <div className="actions">
                    <label className="upload">
                      <Upload />
                      Load results.json
                      <input
                        aria-label="Load results.json"
                        type="file"
                        accept=".json"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          try {
                            if (file.size > 100000) throw Error();
                            load(parseReport(await file.text()));
                            message("");
                          } catch {
                            message(
                              "Invalid report. Previous results retained.",
                            );
                          }
                        }}
                      />
                    </label>
                    {imported && (
                      <button
                        onClick={() => {
                          load(sample);
                          message("");
                        }}
                      >
                        Restore Mac run
                      </button>
                    )}
                  </div>
                  <div role="alert">{issue}</div>
                </div>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Device",
                        "Fit · 20 steps",
                        "Speedup",
                        "Predict",
                        "Speedup",
                        "RMSE",
                      ].map((s, i) => (
                        <th key={i}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r, i) => (
                      <tr key={i}>
                        <td>{r.name}</td>
                        <td>{r.train.toFixed(4)} ms</td>
                        <td>{(report.rows[0].train / r.train).toFixed(2)}×</td>
                        <td>{r.predict.toFixed(4)} ms</td>
                        <td>
                          {(report.rows[0].predict / r.predict).toFixed(2)}×
                        </td>
                        <td>{r.rmse.toFixed(5)} °C</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        )}
      </article>
    </>
  );
}

function Energy({ solution, time }: { solution: Solution; time: number }) {
  const history = useMemo(
    () => (solution.legacy ? null : energy(solution)),
    [solution],
  );
  if (!history)
    return (
      <p>
        Live energy is available for the parameterized model.{" "}
        <a href="./stage3.html" target="_blank" rel="noreferrer">
          Review the original saved fit at 10 W ↗
        </a>
      </p>
    );
  const r = history[time];
  return (
    <>
      <div>
        <h2>Energy · {time} s</h2>
        <p>Input − outflow − change in storage</p>
        <p>Edge flux integrated every 0.05 s</p>
      </div>
      <div>
        <div className="row">
          Supplied<b>{r.input.toFixed(3)} J</b>
        </div>
        <div className="row">
          Through edges<b>{r.out.toFixed(3)} J</b>
        </div>
        <div className="row">
          Stored change<b>{r.stored.toFixed(3)} J</b>
        </div>
      </div>
      <div>
        <div className="row">
          Balance gap<b>{r.residual.toFixed(4)} J</b>
        </div>
        <div className="row">
          Worst so far<b>{time ? r.worst.toFixed(3) + "%" : "—"}</b>
        </div>
        <p>
          {time
            ? r.worst < 5
              ? "Within 5% target"
              : "Outside 5% target"
            : "Zero input at startup"}
        </p>
      </div>
    </>
  );
}
