import { useState } from "react";
import { Crosshair, RotateCcw } from "lucide-react";
import {
  allowed,
  base,
  center,
  deg,
  field,
  gap,
  mirror,
  observe,
  position,
  pred,
  ref,
  suggest,
  trace,
} from "./science";
import { Chart, FieldMap, Legend } from "./widgets";
export type Experiment = { q: number | null; hidden: boolean; read: boolean };
type Props = {
  experiment: Experiment;
  change: (e: Experiment) => void;
  dark: boolean;
  source: string;
};
export function Investigation({ experiment: e, change, dark, source }: Props) {
  const [warning, warn] = useState(false),
    [history, expand] = useState(false);
  const { q, read } = e,
    best = suggest(30),
    i = q ?? center;
  const observed = read && q !== null ? observe(q, e.hidden) : null;
  function choose(k: number) {
    warn(!allowed(k));
    if (allowed(k)) change({ ...e, q: k, read: false });
  }
  const result = observed ? (
    <div className="answer" role="status">
      <b>{observed.decision}</b>
      <p>Virtual reading {deg(observed.reading)} · tolerance ±0.10 °C</p>
    </div>
  ) : null;
  const buttons = (
    <div className="steps">
      <button onClick={() => choose(center + 205)}>Try centreline</button>
      <button
        onClick={() => choose(best)}
        disabled={q === best}
        className={q !== best && (q === null || read) ? "primary" : ""}
      >
        <Crosshair />
        {q === best ? "Suggested point selected" : "Use suggestion"}
      </button>
      {q !== null && !read && (
        <button
          className="primary"
          onClick={() => change({ ...e, read: true })}
        >
          Reveal reading
        </button>
      )}
    </div>
  );
  const comparison = (
    <>
      <div className="row">
        Probe Q <b>{position(i)}</b>
      </div>
      <div className="row">
        If A is active <b>{deg(pred[30][i])}</b>
      </div>
      <div className="row">
        If B is active <b>{deg(pred[30][mirror(i)])}</b>
      </div>
      <div className="row">
        Predicted gap <b>{gap(i, 30).toFixed(2)} °C</b>
      </div>
    </>
  );
  return (
    <>
      <div className="toolbar">
        <div className="case">
          <b>Sensor placement</b>
          <span>/</span>Plate 01 · 10 W · 30 s{dark && " · " + source}
        </div>
        <button
          onClick={() => {
            warn(false);
            change({ q: null, hidden: Math.random() < 0.5, read: false });
          }}
        >
          <RotateCcw />
          New hidden case
        </button>
      </div>
      <div className="work">
        <article className="sheet">
          <h1>Which heater is active?</h1>
          <p>
            Only one heater is on. The centre thermometer P reads{" "}
            <b>{deg(ref[30][center])}</b> in either case.
          </p>
          <div className="maps">
            <FieldMap
              name="A · Left heater"
              values={pred[30]}
              max={7}
              q={q}
              pick={choose}
            />
            <FieldMap
              name="B · Right heater"
              values={field(pred, 30, { ...base, right: true })}
              max={7}
              q={q}
              pick={choose}
            />
            <Legend />
          </div>
          <p id="note" role="status">
            {warning
              ? "Choose an interior point outside both 25 mm circles and away from P."
              : q === null
                ? "Place a second thermometer Q on either map, or use the suggestion."
                : "Click either map to move Q. Dashed circles mark the heater exclusion zones."}
          </p>
          {dark ? (
            <div className="experimentDock">
              {result || (
                <b>
                  {q === null
                    ? "Where should you measure next?"
                    : "Q · " +
                      position(i) +
                      "　 A " +
                      deg(pred[30][i]) +
                      "　 B " +
                      deg(pred[30][mirror(i)]) +
                      "　 Gap " +
                      gap(i, 30).toFixed(2) +
                      " °C"}
                </b>
              )}
              {buttons}
              <button onClick={() => expand(!history)}>
                {history ? "Hide details" : "Show details"}
              </button>
            </div>
          ) : (
            <div className="strip">
              {source} predictions　·　Top view　·　Origin at lower left　·　200
              × 200 mm
            </div>
          )}
        </article>
        {(!dark || history) && (
          <aside>
            <section>
              <h2>
                {q === null
                  ? "Choose a measurement"
                  : read
                    ? "Compare the evidence"
                    : "Check your choice"}
              </h2>
              {q === null ? (
                <p>
                  Look for a spot where one plate is hot and the other is cool.
                  A larger gap makes the heaters easier to tell apart.
                </p>
              ) : (
                comparison
              )}
              <div className="recommend">
                <b>Suggested point · {position(best)}</b>
                <p>
                  Largest accessible gap at 30 s　
                  <b>{gap(best, 30).toFixed(2)} °C</b>
                </p>
              </div>
              {!dark && buttons}
              {!dark && result}
            </section>
            <section>
              <h2>
                {q === null
                  ? "P · Identical predictions"
                  : "Q · Predicted temperatures"}
              </h2>
              <Chart
                a={trace(pred, i, base)}
                b={trace(pred, mirror(i), base)}
                time={30}
                labels={["A · Left", "B · Right"]}
              />
              <p>
                {q === null
                  ? "Both curves overlap at the centre."
                  : read
                    ? "The reading comes from a hidden numerical simulation."
                    : "Reveal one virtual reading to test both predictions."}
              </p>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
