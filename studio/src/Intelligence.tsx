import { useMemo, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { investigate, sensorStudy } from "./experiments";
import research from "./evidence/investigations.json";
import config from "./evidence/model.json";
import { FieldMap, Legend } from "./widgets";
import { position } from "./science";
const pairs = config.plan.investigations.pairs;
const workflows = [
  "Two heaters",
  "Estimate power",
  "Reconstruct field",
  "Place a sensor",
];
export function Intelligence({
  children,
  workflow,
  select,
}: {
  children: ReactNode;
  workflow: number;
  select: (i: number) => void;
}) {
  return (
    <>
      <div className="workflow">
        {workflows.map((label, i) => (
          <button
            key={label}
            aria-pressed={i === workflow}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {workflow === 0 ? children : <Study key={workflow} workflow={workflow} />}
    </>
  );
}
function Study({ workflow }: { workflow: number }) {
  const sparse = workflow === 2,
    placement = workflow === 3;
  const [seed, renew] = useState(27501),
    [count, setCount] = useState(3),
    [sigma, noise] = useState(0.05),
    [pair, setPair] = useState(0),
    [q, choose] = useState<number | null>(null),
    [done, reveal] = useState(false),
    [time, seek] = useState(29);
  const [x, y] = pairs[pair];
  const r = useMemo(
    () => (placement ? null : investigate(sparse, seed, count, sigma)),
    [sparse, seed, count, sigma, placement],
  );
  const study = useMemo(
    () => (placement ? sensorStudy(x, y, seed, sigma, q) : null),
    [x, y, seed, sigma, q, placement],
  );
  const group = research.groups.find(
    (g) => g.n === count && g.sigma === sigma,
  )!;
  const sensors = research.sensors.slice(0, count);
  const reset = () => {
    renew((seed + 2654435769) >>> 0);
    reveal(false);
    choose(null);
  };
  const change = (i: number) => {
    if (study?.allowed(i)) {
      choose(i);
      reveal(false);
    }
  };
  return (
    <>
      <div className="toolbar">
        <div className="case">
          <b>Plate 01</b>
          <span>/</span>Virtual sensors · TS-27.1
        </div>
        <button onClick={reset}>
          <RotateCcw />
          New hidden case
        </button>
      </div>
      <div className="work investigation">
        <article className="sheet">
          <h1>
            {placement
              ? "Where will a second sensor help most?"
              : sparse
                ? "What happens between sensors?"
                : "How much power is the heater supplying?"}
          </h1>
          <p>
            {placement
              ? "Select a location on either map. The recommendation uses 15 readings per sensor."
              : sparse
                ? "Two unknown heaters are active among four possible sites. White markers show your sensors."
                : "The heater is at (50, 100) mm. Estimate its power from 15 readings at each sensor."}
          </p>
          {study && (
            <div className="maps">
              {[study.a, study.b].map((s, i) => (
                <FieldMap
                  key={i}
                  name={
                    (i ? "B" : "A") +
                    " · " +
                    (i ? 200 - x : x) +
                    ", " +
                    y +
                    " mm"
                  }
                  max={8}
                  values={s.predicted[30]}
                  pick={change}
                  q={study.i}
                  centres={[x, y]}
                  valid={study.allowed}
                />
              ))}
              <Legend range={8} />
            </div>
          )}
          {r &&
            (!done ? (
              <div className="maps">
                <FieldMap
                  name="Sensor positions"
                  labelMarkers
                  values={new Float64Array(1681)}
                  max={1}
                  markers={sensors}
                />
                <div className="readings">
                  <h2>Revealed readings · °C</h2>
                  <p>Sampled every 2 s · selected rows</p>
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        {sensors.map((i, j) => (
                          <th key={i}>P{j + 1}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[0, 3, 6, 10, 14].map((t) => (
                        <tr key={t}>
                          <td>{2 * t + 2} s</td>
                          {sensors.map((i, j) => (
                            <td key={i}>
                              {(25 + r.obs[t * count + j]).toFixed(2)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <>
                <div className="maps compare">
                  <FieldMap
                    name={sparse ? "Reconstruction" : "Fitted field"}
                    values={r.fitted[time]}
                    max={r.span}
                    markers={sensors}
                  />
                  <FieldMap
                    name="Hidden reference"
                    values={r.truth[time]}
                    max={r.span}
                  />
                  <Legend range={r.span} />
                  <FieldMap
                    name="Absolute error"
                    values={r.error[time]}
                    max={r.maximum / 1000}
                    error
                  />
                  <Legend range={r.maximum} error />
                </div>
                <footer>
                  <b>{time} s</b>
                  <input
                    type="range"
                    min={1}
                    max={29}
                    step={2}
                    value={time}
                    aria-label="Withheld second"
                    onChange={(e) => seek(+e.target.value)}
                  />
                  <span>Held-out frames</span>
                </footer>
              </>
            ))}
          <div className="strip">
            {study
              ? "10 W · 30 s maps · 25 mm exclusion radius · centre P and additional Q"
              : sensors
                  .map((i, j) => "P" + (j + 1) + " (" + position(i) + ")")
                  .join("　")}
          </div>
        </article>
        <aside>
          <section>
            <h2>Observation setup</h2>
            {placement ? (
              <label>
                Heater pair
                <select
                  value={pair}
                  onChange={(e) => {
                    setPair(+e.target.value);
                    choose(null);
                    reveal(false);
                  }}
                >
                  {pairs.map(([a, b], j) => (
                    <option value={j} key={j}>
                      {a} / {200 - a} mm at Y = {b} mm
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Sensor count
                <select
                  value={count}
                  onChange={(e) => {
                    setCount(+e.target.value);
                    reveal(false);
                  }}
                >
                  {[1, 3, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Noise · standard deviation
              <select
                value={sigma}
                onChange={(e) => {
                  noise(+e.target.value);
                  reveal(false);
                }}
              >
                {[0, 0.05, 0.2].map((n) => (
                  <option key={n} value={n}>
                    {n} °C
                  </option>
                ))}
              </select>
            </label>
            {study && (
              <>
                <div className="row">
                  Q<b>{position(study.i)}</b>
                </div>
                <div className="row">
                  RMS gap<b>{study.gap[study.i].toFixed(2)} °C</b>
                </div>
                <button
                  disabled={study.i === study.best}
                  onClick={() => change(study.best)}
                >
                  {study.i === study.best
                    ? "Suggested point selected"
                    : "Use best · " + position(study.best)}
                </button>
              </>
            )}
            <button className="primary" onClick={() => reveal(!done)}>
              {done
                ? "Review inputs"
                : placement
                  ? "Read histories"
                  : sparse
                    ? "Reconstruct"
                    : "Estimate power"}
            </button>
          </section>
          {done && (
            <section role="status">
              {r ? (
                <>
                  <h2>{r.status}</h2>
                  {!sparse ? (
                    <>
                      <div className="row">
                        Power
                        <b>
                          {r.watts[0].toFixed(2)} ± {r.width.toFixed(2)} W
                        </b>
                      </div>
                      <div className="row">
                        Hidden value<b>{r.actual[0].toFixed(2)} W</b>
                      </div>
                      <div className="row">
                        One reading<b>{r.simple.toFixed(2)} W</b>
                      </div>
                    </>
                  ) : (
                    <>
                      <p>Estimated / true power in W</p>
                      {r.watts.map((v, j) => (
                        <div key={j} className="row">
                          {research.sources[j].join(", ")} mm
                          <b>
                            {v.toFixed(2)} / {r.actual[j].toFixed(2)}
                          </b>
                        </div>
                      ))}
                    </>
                  )}
                  <div className="row">
                    Held-out RMSE<b>{r.rmse.toFixed(4)} °C</b>
                  </div>
                </>
              ) : (
                study && (
                  <>
                    <h2>{study.decision}</h2>
                    <p>
                      Source {study.right ? "B" : "A"} · Q at 30 s{" "}
                      {(25 + study.obs.at(-1)!).toFixed(2)} °C
                    </p>
                    <div className="row">
                      RMSE before<b>{study.before.toFixed(4)} °C</b>
                    </div>
                    <div className="row">
                      RMSE after<b>{study.after.toFixed(4)} °C</b>
                    </div>
                  </>
                )
              )}
            </section>
          )}
          <section>
            <h2>Recorded trials</h2>
            {placement ? (
              <>
                {research.placement.map((s) => (
                  <div className="row" key={s.method}>
                    {s.method}
                    <b>
                      {s.correct} / {s.n} correct
                    </b>
                  </div>
                ))}
                <p>Four pairs · three noise levels</p>
              </>
            ) : sparse ? (
              <>
                <p>Mean held-out RMSE · 10 mixtures</p>
                {Object.entries(group.sparse).map(([s, v]) => (
                  <div className="row" key={s}>
                    {s === "heldout"
                      ? "PINN"
                      : s === "prior"
                        ? "No observations"
                        : "Interpolation"}
                    <b>{v.toFixed(4)} °C</b>
                  </div>
                ))}
              </>
            ) : (
              <>
                <p>Mean absolute error · 40 cases</p>
                <div className="row">
                  History fit<b>{group.power.mae.toFixed(3)} W</b>
                </div>
                <div className="row">
                  One reading<b>{group.power.simple_mae.toFixed(3)} W</b>
                </div>
              </>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
