import checkpoint from "./evidence/model.json" with { type: "json" };
import { field, pred, ref, type Case } from "./science.ts";

export type Settings = {
  material: keyof typeof checkpoint.plan.materials;
  width: number;
  height: number;
  thickness: number;
  x: number;
  y: number;
  edge: number;
  preheat: number;
};
export const defaultPlate: Settings = {
  material: "Aluminium",
  width: 200,
  height: 200,
  thickness: 2,
  x: 25,
  y: 50,
  edge: 25,
  preheat: 0,
};
export const { materials, ranges } = checkpoint.plan;
const m = checkpoint.plan.modes;
const [w0, b0, w1, b1, w2, b2] = checkpoint.weights as [
  number[][],
  number[],
  number[][],
  number[],
  number[][],
  number[],
];
const k = Array.from({ length: m }, (_, i) => (i + 1) * Math.PI);
const basis = Array.from({ length: 41 }, (_, i) =>
  k.map((a) => Math.sin((i * a) / 40)),
);
export function validate(p: Settings, power: number) {
  if (!Object.hasOwn(materials, p.material))
    throw Error("Unsupported material");
  const inputs = { ...p, power };
  for (const [key, [lo, hi]] of Object.entries(ranges)) {
    const x = inputs[key as keyof typeof ranges];
    if (!Number.isFinite(x) || x < lo || x > hi)
      throw Error(key + " must be in " + lo + "–" + hi);
  }
}
export const coordinates = (p: Settings, i: number) => [
  ((i % 41) * p.width) / 40,
  (Math.floor(i / 41) * p.height) / 40,
];
export const formatPoint = (p: Settings, i: number) =>
  coordinates(p, i)
    .map((v) => +v.toFixed(3))
    .join(", ") + " mm";

function response() {
  const mid = new Float64Array(b0.length);
  return (s: number, rate: number) => {
    const u = (2 * Math.log1p(s)) / checkpoint.span - 1,
      v = Math.log1p(rate) / 2 - 1;
    for (let j = 0; j < mid.length; j++)
      mid[j] = Math.tanh(w0[j][0] * u + w0[j][1] * v + b0[j]);
    let q = b2[0];
    for (let j = 0; j < b1.length; j++) {
      let h = b1[j];
      for (let i = 0; i < mid.length; i++) h += w1[j][i] * mid[i];
      q += w2[0][j] * Math.tanh(h);
    }
    return (s / (1 + s)) * (1 + q);
  };
}

function project(length: number, pos: number) {
  const modes = new Float64Array(m);
  let total = 0;
  for (let j = 0; j <= 200; j++) {
    const q = Math.exp(-0.5 * (((j / 200 - pos) * length) / 0.012) ** 2);
    total += q;
    for (let i = 0; i < m; i++) modes[i] += q * Math.sin((j / 200) * k[i]);
  }
  return modes.map((v) => v / total);
}

export function solve(p: Settings, c: Case, legacy = false) {
  validate(p, c.power);
  const [conductivity, density, cp] = materials[p.material];
  const w = p.width / 1000,
    h = p.height / 1000,
    capacity = (density * cp * p.thickness) / 1000,
    alpha = conductivity / (density * cp);
  const x = c.right ? 1 - p.x / 100 : p.x / 100,
    y = p.y / 100;
  if (
    legacy &&
    Object.keys(defaultPlate).some(
      (key) => p[key as keyof Settings] !== defaultPlate[key as keyof Settings],
    )
  )
    throw Error("Original fit requires Plate 01");
  const sx = project(w, x),
    sy = project(h, y),
    g = response();
  const predicted = Array.from({ length: 31 }, (_, t) => {
    if (legacy) return field(pred, t, c);
    const temp = new Float64Array(1681),
      partial = new Float64Array(41 * m);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        const rate = alpha * ((k[i] / h) ** 2 + (k[j] / w) ** 2);
        const b = (4 * c.power * sy[i] * sx[j]) / (capacity * w * h);
        const initial = i === 0 && j === 0 ? p.preheat : 0;
        const a = initial + (b / rate - initial) * g(rate * t, rate);
        for (let u = 0; u < 41; u++) partial[u * m + i] += basis[u][j] * a;
      }
    }
    for (let v = 0; v <= 40; v++)
      for (let u = 0; u <= 40; u++) {
        let sum = 0;
        for (let i = 0; i < m; i++) sum += basis[v][i] * partial[u * m + i];
        temp[v * 41 + u] = sum;
      }
    return temp;
  });
  // Independent explicit solver. Keep rx+ry <= 0.35 with a whole number of steps per second.
  const dx = w / 80,
    dy = h / 80,
    steps = Math.ceil((alpha * (1 / dx ** 2 + 1 / dy ** 2)) / 0.35);
  const rx = alpha / steps / dx ** 2,
    ry = alpha / steps / dy ** 2;
  let grid = new Float64Array(81 * 81),
    next = grid.slice(),
    sum = 0;
  const heat = grid.slice();
  for (let j = 1; j < 80; j++)
    for (let i = 1; i < 80; i++) {
      const n = j * 81 + i;
      heat[n] = Math.exp(
        -0.5 *
          ((((i / 80 - x) * w) / 0.012) ** 2 +
            (((j / 80 - y) * h) / 0.012) ** 2),
      );
      sum += heat[n];
      grid[n] =
        p.preheat * Math.sin((i * Math.PI) / 80) * Math.sin((j * Math.PI) / 80);
    }
  const source = heat.map(
    (a) => (a * c.power) / (sum * dx * dy * capacity * steps),
  );
  const reference = Array.from({ length: 31 }, (_, t) => {
    if (legacy) return field(ref, t, c);
    if (t)
      for (let step = 0; step < steps; step++) {
        for (let j = 1; j < 80; j++)
          for (let i = 81 * j + 1; i < 81 * j + 80; i++)
            next[i] =
              (1 - 2 * (rx + ry)) * grid[i] +
              rx * (grid[i - 1] + grid[i + 1]) +
              ry * (grid[i - 81] + grid[i + 81]) +
              source[i];
        const tmp = next;
        next = grid;
        grid = tmp;
      }
    return Float64Array.from(
      { length: 1681 },
      (_, i) => grid[162 * Math.floor(i / 41) + 2 * (i % 41)],
    );
  });
  const errors = predicted.map((a, t) =>
    a.map((v, i) => Math.abs(v - reference[t][i])),
  );
  const maxOf = (a: Float64Array[]) =>
    Math.max(...a.map((f) => Math.max(...f)));
  const ceiling = Math.ceil(Math.max(maxOf(predicted), maxOf(reference)));
  const err = Math.ceil(1000 * maxOf(errors));
  return {
    predicted,
    reference,
    errors,
    ceiling,
    err,
    p,
    c,
    steps: legacy ? 80 : steps,
    x,
    y,
    legacy,
  };
}
export type Solution = ReturnType<typeof solve>;
export function exportFields(s: Solution) {
  const rows = [
    "time_s,x_mm,y_mm,power_W,heater,pinn_C,reference_C,absolute_error_C,material,width_mm,height_mm,thickness_mm,heater_x_mm,heater_y_mm,edge_C,preheat_K,model",
  ];
  const { p, c } = s;
  for (let t = 0; t < 31; t++)
    for (let i = 0; i < 1681; i++)
      rows.push(
        [
          t,
          ...coordinates(p, i),
          c.power,
          c.right ? "B" : "A",
          (p.edge + s.predicted[t][i]).toFixed(7),
          (p.edge + s.reference[t][i]).toFixed(7),
          s.errors[t][i].toFixed(7),
          p.material,
          p.width,
          p.height,
          p.thickness,
          s.x * p.width,
          s.y * p.height,
          p.edge,
          p.preheat,
          s.legacy ? "spectral" : checkpoint.plan.id,
        ].join(","),
      );
  return rows.join("\n");
}

// Only odd sine modes have a nonzero integral. Integrate their normal derivatives
// on all four edges and accumulate the outward conductive power every 0.05 s.
export function energy(s: Solution) {
  if (s.legacy) throw Error("Use the Stage 3 report for the original model");
  const { p, c } = s;
  const [conductivity, density, cp] = materials[p.material];
  const w = p.width / 1000,
    h = p.height / 1000,
    cap = (density * cp * p.thickness) / 1000,
    alpha = conductivity / (density * cp);
  const sx = project(w, s.x),
    sy = project(h, s.y),
    g = response();
  const modes = [];
  for (let i = 0; i < m; i += 2)
    for (let j = 0; j < m; j += 2) {
      const rate = alpha * ((k[i] / h) ** 2 + (k[j] / w) ** 2);
      const b = (4 * c.power * sy[i] * sx[j]) / (cap * w * h);
      const init = i === 0 && j === 0 ? p.preheat : 0;
      modes.push({
        rate,
        init,
        change: b / rate - init,
        area: cap * ((2 * w) / k[j]) * ((2 * h) / k[i]),
        boundary:
          alpha *
          cap *
          ((((2 * k[i]) / h) * 2 * w) / k[j] +
            (((2 * k[j]) / w) * 2 * h) / k[i]),
      });
    }
  let last = 0,
    out = 0,
    worst = 0;
  const history = [];
  for (let step = 0; step <= 600; step++) {
    const seconds = step / 20,
      input = c.power * seconds;
    let stored = 0,
      flux = 0;
    for (const mode of modes) {
      const rise = mode.change * g(mode.rate * seconds, mode.rate);
      stored += rise * mode.area;
      flux += (mode.init + rise) * mode.boundary;
    }
    if (step) out += (last + flux) / 40;
    last = flux;
    const residual = input - out - stored;
    if (step) worst = Math.max(worst, (100 * Math.abs(residual)) / input);
    if (step % 20 === 0) history.push({ input, out, stored, residual, worst });
  }
  return history;
}
