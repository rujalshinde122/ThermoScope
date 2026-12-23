import { useLayoutEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { thermal, errors, texture } from "./texture";
import { advance, allowed, center, xy } from "./science";
export function Legend({
  power = 10,
  error = false,
  low = 25,
  range = error ? 1.2 * power : 0.7 * power,
}: {
  power?: number;
  error?: boolean;
  low?: number;
  range?: number;
}) {
  const ramp = error ? errors : thermal;
  return (
    <div className="legend">
      <b>{error ? "mK" : "°C"}</b>
      <div
        className="bar"
        style={{ background: "linear-gradient(to top," + ramp.join(",") + ")" }}
      />
      <div className="ticks">
        {ramp.map((s, i) => (
          <span key={s}>
            {error
              ? +((range * (4 - i)) / 4).toFixed(2)
              : +(low + (range * (7 - i)) / 7).toFixed(1)}
          </span>
        ))}
      </div>
    </div>
  );
}
export function Timeline({
  time,
  playing,
  play,
  seek,
}: {
  time: number;
  playing: boolean;
  play: () => void;
  seek: (v: number) => void;
}) {
  return (
    <footer>
      <button id="play" aria-label={playing ? "Pause" : "Play"} onClick={play}>
        {playing ? <Pause /> : <Play />}
      </button>
      <output>{time} s</output>
      <div className="track">
        <input
          type="range"
          aria-label="Elapsed seconds"
          min="0"
          max="30"
          value={time}
          onChange={(e) => seek(+e.target.value)}
        />
        <div>
          {[0, 5, 10, 15, 20, 25, 30].map((t) => (
            <span key={t}>{t} s</span>
          ))}
        </div>
      </div>
    </footer>
  );
}
export function Chart({
  a,
  b,
  time,
  labels,
  zero = false,
  minimum = 25,
}: {
  a: number[];
  b: number[];
  time: number;
  labels: string[];
  zero?: boolean;
  minimum?: number;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [[w, h], set] = useState([260, 125]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      set([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const low = zero ? 0 : minimum,
    high = zero
      ? Math.ceil(Math.max(...a, ...b, 1))
      : Math.max(low + 1, Math.ceil(Math.max(...a, ...b)));
  const X = (i: number) => 32 + ((w - 48) * i) / 30,
    Y = (v: number) => h - 22 - ((h - 34) * (v - low)) / (high - low);
  return (
    <div className="chart">
      <svg
        ref={ref}
        role="img"
        aria-label={
          labels.join(" and ") +
          " in " +
          (zero ? "millikelvin" : "°C") +
          " over 30 seconds"
        }
      >
        {[low, (low + high) / 2, high].map((v) => (
          <g key={v}>
            <text x="13" y={Y(v)}>
              {v}
            </text>
            <line
              x1="31"
              x2={w - 10}
              y1={Y(v)}
              y2={Y(v)}
              stroke="var(--edge)"
            />
          </g>
        ))}
        {[0, 5, 10, 15, 20, 25, 30].map((i) => (
          <text key={i} x={X(i)} y={h - 8}>
            {i}s
          </text>
        ))}
        <line
          x1={X(time)}
          x2={X(time)}
          y1="7"
          y2={h - 22}
          stroke="var(--muted)"
        />
        {[a, b].map((arr, i) => (
          <polyline
            key={i}
            points={arr.map((v, j) => [X(j), Y(v)].join(",")).join(" ")}
            fill="none"
            stroke={i ? "var(--ink)" : "var(--accent)"}
            strokeWidth={i ? 1.5 : 3}
            strokeDasharray={i ? "5 4" : undefined}
          />
        ))}
        <circle cx={X(time)} cy={Y(a[time])} r="4" fill="var(--accent)" />
      </svg>
      <div className="key">
        {labels.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  );
}
export function FieldMap({
  values,
  name,
  max,
  error = false,
  q,
  ratio = 1,
  markers = [],
  pick,
  labelMarkers = false,
  centres = [50, 100],
  valid = allowed,
}: {
  values: Float64Array;
  name: string;
  max: number;
  error?: boolean;
  q?: number | null;
  ratio?: number;
  markers?: number[];
  labelMarkers?: boolean;
  centres?: number[];
  valid?: (i: number) => boolean;
  pick?: (i: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    ref.current!.getContext("2d")!.drawImage(texture(values, max, error), 0, 0);
  }, [values, max, error]);
  const close = q != null && Math.hypot(...xy(q).map((n) => n - 100)) < 22;
  return (
    <figure>
      <h2>{name}</h2>
      <div className="surface">
        <canvas
          width="600"
          height="600"
          ref={ref}
          className="map"
          style={
            { aspectRatio: ratio, "--ratio": ratio } as React.CSSProperties
          }
          tabIndex={pick ? 0 : undefined}
          aria-label={name + (pick ? " · Click or use arrow keys for Q" : "")}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            pick?.(
              Math.round((40 * (e.clientX - r.left)) / r.width) +
                41 * Math.round((40 * (r.bottom - e.clientY)) / r.height),
            );
          }}
          onKeyDown={(e) => {
            if (pick && e.key.startsWith("Arrow")) {
              e.preventDefault();
              pick(advance(q ?? center, e.key, valid));
            }
          }}
        />
        {!!markers.length && (
          <svg className="overlay" viewBox="0 0 400 400">
            {markers.map((i, j) => (
              <g key={i}>
                <circle
                  key={i}
                  cx={10 * (i % 41)}
                  cy={400 - 10 * Math.floor(i / 41)}
                  r="7"
                  stroke="white"
                  strokeWidth="2"
                  fill="#172638"
                />
                {labelMarkers && (
                  <text
                    style={{ fill: "white", fontSize: 16 }}
                    x={10 * (i % 41)}
                    y={380 - 10 * Math.floor(i / 41)}
                  >
                    P{j + 1}
                  </text>
                )}
              </g>
            ))}
          </svg>
        )}
        {pick && (
          <svg className="overlay" viewBox="0 0 400 400">
            <g stroke="white" strokeDasharray="5 4" opacity=".72" fill="none">
              <path d="M200 0V400" />
              <circle cx={2 * centres[0]} cy={400 - 2 * centres[1]} r="50" />
              <circle
                cx={400 - 2 * centres[0]}
                cy={400 - 2 * centres[1]}
                r="50"
              />
            </g>
            {[center, q].map((k, j) => {
              if (k == null) return null;
              const [x, y] = xy(k),
                dx = close ? (j ? 40 : -40) : 0,
                dy = close ? -35 : 0;
              return (
                <g
                  key={j}
                  transform={"translate(" + 2 * x + " " + (400 - 2 * y) + ")"}
                >
                  <line x2={dx} y2={dy} stroke="white" strokeWidth="2" />
                  <circle r="4" fill="white" />
                  <circle
                    cx={dx}
                    cy={dy}
                    r="14"
                    fill="#122333"
                    stroke="white"
                    strokeWidth="2"
                  />
                  <text
                    x={dx}
                    y={dy}
                    style={{ fill: "white", fontSize: 15, fontWeight: 650 }}
                  >
                    {j ? "Q" : "P"}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </figure>
  );
}
