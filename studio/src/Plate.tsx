import { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as T from "three";
import { advance, xy } from "./science";
import { formatPoint, type Settings } from "./family";
import { texture } from "./texture";
export type Camera = {
  yaw: number;
  tilt: number;
  mode: "Angled" | "Top" | "Relief";
};
export const home: Camera = { yaw: 0.49, tilt: 0.66, mode: "Angled" };
type Props = {
  values: Float64Array;
  max: number;
  probe: number;
  pick: (k: number) => void;
  camera: Camera;
  rotate: (camera: Camera) => void;
  plate: Settings;
  lines: boolean;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function createScene(canvas: HTMLCanvasElement) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const face = new T.Mesh(new T.PlaneGeometry(1, 1, 40, 40), material);
  const base = new T.Mesh(
    new T.BoxGeometry(1, 1, 0.01),
    new T.MeshStandardMaterial({ color: 0xa2afbf, roughness: 0.6 }),
  );
  base.position.z = -0.0051;
  const sun = new T.DirectionalLight(0xffffff, 2);
  sun.position.set(-3, -4, 5);
  scene.add(face, base, sun, new T.AmbientLight(0xffffff, 1.1));
  const ray = new T.Raycaster();
  return {
    draw(
      w: number,
      h: number,
      scale: number,
      yaw: number,
      tilt: number,
      img: HTMLCanvasElement,
      heights: Float64Array | null,
      ax: number,
      ay: number,
      thickness: number,
    ) {
      renderer.setSize(w, h, false);
      face.scale.set(ax, ay, 1);
      base.scale.set(ax, ay, thickness / 2);
      base.position.z = -0.0025 * thickness - 0.0001;
      cam.left = -w / (2 * scale);
      cam.right = -cam.left;
      cam.top = h / (2 * scale);
      cam.bottom = -cam.top;
      cam.position.set(
        3 * Math.sin(yaw) * Math.cos(tilt),
        -3 * Math.cos(yaw) * Math.cos(tilt),
        3 * Math.sin(tilt),
      );
      cam.up.set(0, 0, 1);
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      if (material.map?.image !== img) {
        material.map?.dispose();
        const map = new T.CanvasTexture(img);
        map.colorSpace = T.SRGBColorSpace;
        material.map = map;
        material.needsUpdate = true;
      }
      const pos = face.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, heights?.[(40 - Math.floor(i / 41)) * 41 + (i % 41)] ?? 0);
      pos.needsUpdate = true;
      face.geometry.computeBoundingSphere();
      renderer.render(scene, cam);
    },
    hit(x: number, y: number) {
      ray.setFromCamera(new T.Vector2(2 * x - 1, 1 - 2 * y), cam);
      const uv = ray.intersectObject(face)[0]?.uv;
      return uv ? Math.round(40 * uv.x) + 41 * Math.round(40 * uv.y) : null;
    },
    dispose() {
      face.geometry.dispose();
      base.geometry.dispose();
      base.material.dispose();
      material.map?.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
export function Plate({
  values,
  max,
  probe,
  pick,
  camera,
  rotate,
  lines,
  plate,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof createScene> | null>(null);
  const [size, setSize] = useState([0, 0]),
    [w, h] = size;
  const drag = useRef<{
    x: number;
    y: number;
    c: Camera;
    moved: boolean;
  } | null>(null);
  const top = camera.mode === "Top",
    relief = camera.mode === "Relief";
  const yaw = top ? 0 : camera.yaw,
    tilt = top ? Math.PI / 2 - 0.0001 : camera.tilt;
  const C = Math.cos(yaw),
    S = Math.sin(yaw),
    V = Math.sin(tilt),
    ax = plate.width / 200,
    ay = plate.height / 200,
    F = Math.abs(C) * ax + Math.abs(S) * ay,
    G = Math.abs(S) * ax + Math.abs(C) * ay;
  const scale = Math.max(
    1,
    Math.min((w - 194) / F, (h - (top ? 165 : 132)) / (V * G)),
  );
  const image = useMemo(
    () => texture(values, max, false, lines),
    [values, max, lines],
  );
  const z = useMemo(
    () => (relief ? values.map((v) => (0.27 * v) / max) : null),
    [relief, values, max],
  );
  useLayoutEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() =>
      setSize([el.clientWidth, el.clientHeight]),
    );
    observer.observe(el);
    engine.current = createScene(el);
    return () => {
      observer.disconnect();
      engine.current?.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (w && h)
      engine.current?.draw(
        w,
        h,
        scale,
        yaw,
        tilt,
        image,
        z,
        ax,
        ay,
        plate.thickness,
      );
  }, [w, h, scale, yaw, tilt, image, z, ax, ay, plate]);
  function project(x: number, y: number, height = 0) {
    const X = ax * (x / 200 - 0.5),
      Y = ay * (y / 200 - 0.5);
    return [
      w / 2 + scale * (C * X + S * Y),
      h / 2 + scale * (V * (S * X - C * Y) - height * Math.cos(tilt)),
    ];
  }
  const [px, py] = project(...xy(probe), z?.[probe]);
  const tx = clamp(px + (px < w / 2 ? 70 : -70), 70, w - 132),
    ty = py < 105 || (px < 250 && py < 180) ? py + 62 : py - 62;
  const corners = [
    project(0, 0),
    project(200, 0),
    project(200, 200),
    project(0, 200),
  ];
  return (
    <>
      <canvas
        ref={canvas}
        className="plate"
        tabIndex={0}
        aria-label={
          "Plate 01, probe " +
          formatPoint(plate, probe) +
          ", " +
          (plate.edge + values[probe]).toFixed(2) +
          " °C" +
          ". Arrow keys move the probe."
        }
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            pick(advance(probe, e.key));
          }
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            c: camera,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) d.moved = true;
          if (d.moved && !top)
            rotate({
              ...d.c,
              yaw: d.c.yaw + dx * 0.008,
              tilt: clamp(d.c.tilt + dy * 0.005, 0.45, 1.4),
            });
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.moved) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const k = engine.current?.hit(
            (e.clientX - rect.left) / w,
            (e.clientY - rect.top) / h,
          );
          if (k != null) pick(k);
        }}
      />
      {w > 0 && (
        <svg className="overlay" width={w} height={h} aria-hidden="true">
          {corners.map(([x, y], j) => {
            const [u, v] = corners[(j + 1) % 4],
              a = Math.atan2(v - y, u - x),
              len = Math.hypot(v - y, u - x);
            if (u - x < -0.01 || (Math.abs(u - x) < 0.01 && x < w / 2))
              return null;
            return (
              <g
                key={j}
                transform={
                  "translate(" +
                  x +
                  " " +
                  y +
                  ") rotate(" +
                  (a * 180) / Math.PI +
                  ")"
                }
              >
                <path
                  d={"M0 12V26 M0 20H" + len + " M" + len + " 12V26"}
                  stroke="var(--hair)"
                  fill="none"
                />
                <text
                  transform={
                    "translate(" +
                    len / 2 +
                    " 35) rotate(" +
                    (Math.abs(a) > Math.PI / 2 ? 180 : 0) +
                    ")"
                  }
                >
                  {j % 2 ? plate.height : plate.width} mm
                </text>
              </g>
            );
          })}
          <g transform={"translate(53 " + (h - 56) + ")"}>
            {[
              [C, S * V, "X", "#bc5a50"],
              [S, -C * V, "Y", "#269478"],
              [0, -1, "Z", "#528ce4"],
            ].map(([x, y, s, col]) =>
              top && s === "Z" ? null : (
                <g key={s}>
                  <line
                    x2={+x * 32}
                    y2={+y * 32}
                    stroke={String(col)}
                    strokeWidth="2"
                  />
                  <text x={+x * 46} y={+y * 46} style={{ fill: String(col) }}>
                    {s}
                  </text>
                </g>
              ),
            )}
          </g>
          <line
            x1={px}
            y1={py}
            x2={tx}
            y2={ty}
            stroke="white"
            strokeWidth="2"
          />
          <circle
            cx={px}
            cy={py}
            r="6"
            fill="#122333"
            stroke="white"
            strokeWidth="2"
          />
          <rect
            x={tx - 58}
            y={ty - 16}
            width="116"
            height="32"
            rx="5"
            fill="#142334"
            stroke="#ffffffaa"
          />
          <text
            x={tx}
            y={ty}
            style={{ fill: "white", fontSize: 14, fontWeight: 600 }}
          >
            P　{(plate.edge + values[probe]).toFixed(2) + " °C"}
          </text>
        </svg>
      )}
    </>
  );
}
