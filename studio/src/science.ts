import {
  pred,
  ref,
  residual,
  network,
  model,
  trainer,
  rms,
  mirror,
  xy,
  allowed,
} from "./baseline.js";
export {
  pred,
  ref,
  residual,
  rms,
  mirror,
  xy,
  allowed,
  center,
  gap,
  suggest,
} from "./baseline.js";

export type Case = { right: boolean; power: number };
export const base: Case = { right: false, power: 10 };
export const position = (i: number) => xy(i).join(", ") + " mm";
export const deg = (rise: number, d = 2) => (25 + rise).toFixed(d) + " °C";
export const index = (c: Case, i: number) => (c.right ? mirror(i) : i);
export const field = (frames: Float64Array[], t: number, c: Case) =>
  frames[t].map((_, i) => frames[t][index(c, i)] * (c.power / 10));
export const trace = (frames: Float64Array[], i: number, c: Case) =>
  frames.map((f) => 25 + f[index(c, i)] * (c.power / 10));
export function advance(
  i: number,
  key: string,
  valid: (i: number) => boolean = () => true,
) {
  const delta: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: 41,
    ArrowDown: -41,
  };
  const step = delta[key];
  if (!step) return i;
  for (let k = i + step; k >= 0 && k < 1681; k += step) {
    if (Math.abs(step) === 1 && Math.floor(k / 41) !== Math.floor(i / 41))
      break;
    if (valid(k)) return k;
  }
  return i;
}
export function observe(i: number, hiddenRight: boolean) {
  if (!allowed(i)) throw Error("Inaccessible site");
  const reading = ref[30][hiddenRight ? mirror(i) : i];
  const fits = (k: number) => Math.abs(pred[30][k] - reading) <= 0.1;
  const a = fits(i),
    b = fits(mirror(i));
  return {
    reading,
    decision:
      a && b
        ? "Both heaters still fit"
        : a
          ? "Only heater A fits"
          : b
            ? "Only heater B fits"
            : "Neither heater fits",
  };
}
// Reuse the original browser solver. Only publish the complete, checked fit.
export async function refit(progress: (n: number) => void) {
  const fit = trainer(),
    w: Float64Array[] = [],
    m = model.m;
  for (let j = 0; j < m; j++) {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    for (let i = 0; i < m; i++) w.push(fit(j, i));
    progress(w.length);
  }
  const previous = model.w;
  try {
    model.w = w;
    const next = network(),
      errors = next.map((row, t) => row.map((v, i) => Math.abs(v - ref[t][i])));
    const error = rms(errors.map(rms));
    if (!(error < 0.05)) throw Error("Validation failed");
    pred.splice(0, pred.length, ...next);
    residual.splice(0, residual.length, ...errors);
    return error;
  } catch (e) {
    model.w = previous;
    throw e;
  }
}
export type Report = {
  protocol: string;
  host: string;
  backend: string;
  rows: { name: string; train: number; predict: number; rmse: number }[];
};
export function parseReport(raw: string): Report {
  const data: Report = JSON.parse(raw);
  const label = (s: unknown) =>
    typeof s === "string" && /^[\w .·-]{1,60}$/.test(s) && s.trim().length > 0;
  if (
    data?.protocol !== "thermoscope-v1" ||
    !label(data.host) ||
    !label(data.backend) ||
    !Array.isArray(data.rows) ||
    ![2, 3].includes(data.rows.length) ||
    !data.rows.every(
      (r) =>
        label(r?.name) &&
        [r.train, r.predict, r.rmse].every(Number.isFinite) &&
        r.train > 0 &&
        r.predict > 0 &&
        r.rmse >= 0,
    )
  )
    throw Error("Invalid report");
  return data;
}
export function csv(c: Case) {
  const rows = [
    "time_s,x_mm,y_mm,power_W,heater,pinn_C,reference_C,absolute_error_C",
  ];
  for (let t = 0; t <= 30; t++)
    for (let i = 0; i < 1681; i++) {
      const k = index(c, i),
        scale = c.power / 10;
      rows.push(
        [
          t,
          ...xy(i),
          c.power,
          c.right ? "B" : "A",
          (25 + scale * pred[t][k]).toFixed(6),
          (25 + scale * ref[t][k]).toFixed(6),
          (scale * residual[t][k]).toFixed(6),
        ].join(","),
      );
    }
  return rows.join("\n");
}
