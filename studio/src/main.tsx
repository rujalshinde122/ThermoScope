import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Box,
  Crosshair,
  Download,
  Focus,
  Layers,
  Moon,
  Mountain,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Waves,
  X,
} from "lucide-react";
import { Plate, home } from "./Plate";
import { Chart, Legend, Timeline } from "./widgets";
import { base, mirror, refit } from "./science";
import sample from "./evidence/devices-Darwin.json";
import {
  solve,
  defaultPlate,
  exportFields,
  formatPoint,
  type Settings,
} from "./family";
import { Setup } from "./Setup";
import { Intelligence } from "./Intelligence";
import type { Report } from "./science";
import { Investigation } from "./Investigation";
import { Lab } from "./Lab";
import { Guide } from "./Guide";
import "./style.css";

const modes = [
  "Simulation Studio",
  "Thermal Intelligence",
  "Research & Compute Lab",
];
function download(content: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function App() {
  const [mode, setMode] = useState(0),
    [dark, setDark] = useState(false),
    [drawer, show] = useState(false),
    [guide, help] = useState(false);
  const [c, setup] = useState(base),
    [probe, pick] = useState(1000),
    [time, setTime] = useState(30),
    [playing, run] = useState(false);
  const [cam, rotate] = useState(home),
    [lines, contour] = useState(true);
  const [revision, refresh] = useState(0),
    [progress, setProgress] = useState(""),
    [busy, lock] = useState(false);
  const [report, load] = useState<Report>(sample);
  const [tab, select] = useState(0);
  const [experiment, change] = useState({
    q: null as number | null,
    hidden: Math.random() < 0.5,
    read: false,
  });
  const [plate, setPlate] = useState<Settings>(defaultPlate),
    [editing, edit] = useState(false),
    [legacy, useLegacy] = useState(false);
  const solution = useMemo(
    () => solve(plate, c, legacy),
    [plate, c, revision, legacy],
  );
  const values = solution.predicted[time],
    side = c.right ? "B" : "A",
    source = legacy ? (revision ? "CPU refit" : "Saved PINN") : "PyTorch PINN";
  const a = solution.predicted.map((f) => plate.edge + f[probe]),
    b = solution.reference.map((f) => plate.edge + f[probe]);
  const [workflow, chooseWorkflow] = useState(0);
  const label = legacy
    ? "Original plate"
    : plate === defaultPlate
      ? "Plate 01"
      : plate.material + " plate";
  useEffect(() => {
    if (!playing) return;
    if (time === 30) {
      run(false);
      return;
    }
    const timer = setTimeout(() => setTime(time + 1), 310);
    return () => clearTimeout(timer);
  }, [playing, time]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (guide) help(false);
        else show(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [guide]);
  const play = () => {
    if (time === 30 && !playing) setTime(0);
    run(!playing);
  };
  const timeline = (
    <Timeline
      time={time}
      playing={playing}
      play={play}
      seek={(v) => {
        run(false);
        setTime(v);
      }}
    />
  );
  const fit = async () => {
    lock(true);
    run(false);
    try {
      const score = await refit((n) =>
        setProgress(n + " / 400 readouts fitted"),
      );
      setProgress("CPU fit active · " + score.toFixed(5) + " °C RMSE at 10 W");
      refresh((v) => v + 1);
      setPlate(defaultPlate);
      useLegacy(true);
      change((current) => ({ ...current, read: false }));
    } catch {
      setProgress("Refit failed. Previous fit retained.");
    } finally {
      lock(false);
    }
  };
  const tools = (
    <div className="tools">
      {(["Angled", "Top", "Relief"] as const).map((s, i) => (
        <button
          key={s}
          aria-pressed={cam.mode === s}
          onClick={() => rotate({ ...cam, mode: s })}
          title={
            i === 2 ? "Height shows temperature, not deformation" : s + " view"
          }
        >
          {[<Box />, <Focus />, <Mountain />][i]}
          {s}
        </button>
      ))}
      <i />
      <button aria-pressed={lines} onClick={() => contour(!lines)}>
        <Waves />
        Contours
      </button>
      <button onClick={() => rotate(home)}>
        <RotateCcw />
        Reset
      </button>
    </div>
  );
  const runCase = (
    <button
      className="primary"
      onClick={() => {
        setTime(0);
        run(true);
        show(false);
      }}
    >
      <Play />
      Run case
    </button>
  );
  const details = (
    <aside>
      <section>
        <div className="row">
          <h2>Case setup</h2>
          {dark && (
            <button onClick={() => show(false)}>
              <X />
              Close
            </button>
          )}
        </div>
        <button
          className="plateEdit"
          onClick={() => {
            run(false);
            edit(true);
          }}
        >
          <span>
            {plate.material}
            <small>
              {plate.width} × {plate.height} × {plate.thickness} mm
            </small>
          </span>
          <SlidersHorizontal />
          Configure
        </button>
        <div className="row compact">
          Edges {plate.edge} °C
          <b>
            Heater {+(solution.x * plate.width).toFixed(1)},{" "}
            {+(solution.y * plate.height).toFixed(1)} mm
          </b>
        </div>
        <div className="field">Heater position</div>
        <div className="seg">
          {[false, true].map((right) => (
            <button
              key={String(right)}
              aria-pressed={c.right === right}
              onClick={() => {
                if (c.right !== right) {
                  setup({ ...c, right });
                  pick(mirror(probe));
                }
              }}
            >
              {right ? "B · Right" : "A · Left"}
            </button>
          ))}
        </div>
        <label className="row" htmlFor="power">
          Heater power <b>{c.power} W</b>
        </label>
        <input
          type="range"
          min="5"
          max="30"
          id="power"
          value={c.power}
          onChange={(e) => setup({ ...c, power: +e.target.value })}
        />
        <div className="ends">
          <span>5 W</span>
          <span>30 W</span>
        </div>
        {runCase}
      </section>
      <section>
        <div className="row">
          <h2>Probe P</h2>
          <button
            id="peak"
            onClick={() => pick(values.indexOf(Math.max(...values)))}
          >
            <Crosshair />
            Find peak
          </button>
        </div>
        <div className="row">
          Position <b id="position">{formatPoint(plate, probe)}</b>
        </div>
        <small className="units">Temperature history · °C</small>
        <Chart
          minimum={plate.edge}
          a={a}
          b={b}
          time={time}
          labels={["Prediction", "Reference"]}
        />
        <div id="readout">
          <div className="row">
            Prediction <b>{a[time].toFixed(3)} °C</b>
          </div>
          <div className="row">
            Reference <b>{b[time].toFixed(3)} °C</b>
          </div>
          <div className="row">
            Absolute error{" "}
            <b>{(solution.errors[time][probe] * 1000).toFixed(2)} mK</b>
          </div>
        </div>
      </section>
    </aside>
  );
  const plateName = (
    <div className="case">
      <Layers />
      <b>{label}</b>
      <span>/</span>Transient conduction
    </div>
  );
  const studio = (
    <>
      <div className="toolbar">
        {plateName}
        {tools}
      </div>
      <div className="work">
        <article>
          <div className="scene">
            <Plate
              values={values}
              max={solution.ceiling}
              plate={plate}
              probe={probe}
              pick={pick}
              camera={cam}
              rotate={rotate}
              lines={lines}
            />
            <div className="caption">
              {dark && plateName}
              <h1>
                {cam.mode === "Relief"
                  ? "Relief · °C as height"
                  : "Temperature field"}
              </h1>
              {source}　·　Heater {side}　·　{c.power} W　·　{time} s
            </div>
            <Legend low={plate.edge} range={solution.ceiling} />
            <div className="hint">
              Click to probe　·　Arrow keys to adjust
              {cam.mode !== "Top" && "　·　Drag to rotate"}
            </div>
          </div>
          {dark && (
            <div className="dock">
              {tools}
              <button aria-expanded={drawer} onClick={() => show(!drawer)}>
                <SlidersHorizontal />
                Case setup
              </button>
              {!drawer && runCase}
            </div>
          )}
          {timeline}
        </article>
        {(!dark || drawer) && details}
      </div>
    </>
  );
  return (
    <div className={(dark ? "dark " : "") + ["studio", "probe", "lab"][mode]}>
      <header>
        <strong>
          <svg
            width="30"
            height="30"
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <path d="M2 20Q5 3 18 3Q32 3 29 15Q26 29 13 29Q0 29 2 20ZM7 19Q9 8 18 8Q27 8 24 16Q22 24 13 24Q6 24 7 19ZM12 18Q13 13 17 13Q21 13 19 17Q18 20 14 20Q11 20 12 18Z" />
          </svg>
          ThermoScope
        </strong>
        <nav>
          {modes.map((name, i) => (
            <button
              key={name}
              aria-current={i === mode ? "page" : undefined}
              onClick={() => {
                if (mode !== i) {
                  setMode(i);
                  show(false);
                  run(false);
                }
              }}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="actions">
          {mode !== 1 && (
            <button
              aria-label="Export CSV"
              title="Export the active 31-frame field as CSV"
              onClick={() =>
                download(
                  exportFields(solution),
                  "Plate01-" + side + "-" + c.power + "W.csv",
                )
              }
            >
              <Download />
            </button>
          )}
          <button
            onClick={() => {
              run(false);
              help(true);
            }}
          >
            <BookOpen />
            Guide
          </button>
          <button
            className="theme"
            onClick={() => {
              setDark(!dark);
              show(false);
            }}
          >
            {dark ? <Sun /> : <Moon />}
            {dark ? "Engineering" : "Immersive"}
          </button>
        </div>
      </header>
      <main>
        {mode === 0 ? (
          studio
        ) : mode === 1 ? (
          <Intelligence workflow={workflow} select={chooseWorkflow}>
            <Investigation
              experiment={experiment}
              change={change}
              dark={dark}
              source={revision ? "CPU refit" : "Saved spectral"}
            />
          </Intelligence>
        ) : (
          <Lab
            {...{
              c,
              solution,
              label,
              toggle: () => {
                setPlate(defaultPlate);
                useLegacy(!legacy);
              },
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
            }}
          />
        )}
      </main>
      {editing && (
        <Setup
          plate={plate}
          close={() => edit(false)}
          apply={(p) => {
            setPlate(p);
            useLegacy(false);
            edit(false);
            setTime(30);
          }}
        />
      )}
      {guide && (
        <Guide mode={mode} title={modes[mode]} close={() => help(false)} />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
