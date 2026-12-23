import { solve, defaultPlate } from "./family.ts";
import report from "./evidence/investigations.json" with { type: "json" };
type Frames = Float64Array[];
const fitTimes = Array.from({ length: 15 }, (_, i) => 2 * i + 2);
const testTimes = fitTimes.map((t) => t - 1);
const cache = new Map<string, ReturnType<typeof solve>>();
export function source(x: number, y: number) {
  const key = x + "," + y;
  if (!cache.has(key))
    cache.set(
      key,
      solve(
        { ...defaultPlate, x: x / 2, y: y / 2 },
        { power: 10, right: false },
      ),
    );
  return cache.get(key)!;
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  };
}
const gaussian = (r: () => number) =>
  Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
const dot = (a: number[], b: number[]) =>
  a.reduce((sum, x, j) => sum + x * b[j], 0);
const mix = (sets: Frames[], powers: number[]) =>
  sets[0].map((f, t) =>
    f.map((_, i) =>
      sets.reduce((sum, s, j) => sum + (s[t][i] * powers[j]) / 10, 0),
    ),
  );
function trainMatrix(frame: Frames, ids: number[]) {
  return fitTimes.flatMap((t) => ids.map((i) => frame[t][i]));
}
function score(a: Frames, b: Frames, ids: number[]) {
  const omit = new Set(ids);
  let sum = 0;
  for (const t of testTimes)
    for (let i = 0; i < 1681; i++)
      if (!omit.has(i)) sum += (a[t][i] - b[t][i]) ** 2;
  return Math.sqrt(sum / (testTimes.length * (1681 - omit.size)));
}
export function infer(inputs: number[][], obs: number[], sigma: number) {
  const a = inputs.map((row) => row.map((v) => v / 10));
  const gram = a.map((v) => a.map((w) => dot(v, w))),
    b = a.map((v) => dot(v, obs));
  if (a.length === 1) {
    const watts = b[0] / gram[0][0],
      width = (1.96 * Math.max(0.01, sigma)) / Math.sqrt(gram[0][0]);
    return {
      watts: [watts],
      width,
      status:
        watts + width < 5 || watts - width > 30
          ? "Outside range"
          : width > 1
            ? "Ambiguous"
            : "Estimated",
    };
  }
  const scale = Math.max(
    ...gram.map((v) => v.reduce((s, z) => s + Math.abs(z), 0)),
  );
  let watts = a.map(() => 0);
  for (let n = 0; n < 150; n++)
    watts = watts.map((w, i) =>
      Math.min(30, Math.max(0, w + (b[i] - dot(gram[i], watts)) / scale)),
    );
  return {
    watts,
    width: 0,
    status: obs.length / 15 < 3 ? "Limited coverage" : "Reconstructed",
  };
}
export function investigate(
  sparse: boolean,
  seed: number,
  count: number,
  sigma: number,
) {
  const models = sparse
    ? report.sources.map(([x, y]) => source(x, y))
    : [source(50, 100)];
  const rng = random(seed),
    actual = sparse ? [0, 0, 0, 0] : [Math.round((5 + 25 * rng()) * 10) / 10];
  if (sparse) {
    const j = Math.floor(4 * rng()),
      k = (j + 1 + Math.floor(3 * rng())) % 4;
    actual[j] = 5 + 10 * rng();
    actual[k] = 5 + 10 * rng();
  }
  const truth = mix(
      models.map((s) => s.reference),
      actual,
    ),
    ids = report.sensors.slice(0, count);
  // A larger sensor budget must preserve every previously revealed reading.
  const obs = trainMatrix(truth, report.sensors)
    .map((v) => v + sigma * gaussian(rng))
    .filter((_, i) => i % report.sensors.length < count);
  const inputs = models.map((s) => trainMatrix(s.predicted, ids));
  const result = infer(inputs, obs, sigma);
  const fitted = mix(
    models.map((s) => s.predicted),
    result.watts,
  );
  const error = truth.map((f, t) =>
    f.map((v, i) => Math.abs(v - fitted[t][i])),
  );
  const span = Math.ceil(
    Math.max(...truth.concat(fitted).map((f) => Math.max(...f))),
  );
  const maximum = Math.ceil(
    1000 * Math.max(...error.map((f) => Math.max(...f))),
  );
  return {
    ids,
    truth,
    actual,
    fitted,
    error,
    span,
    maximum,
    obs,
    ...result,
    rmse: score(fitted, truth, ids),
    simple: (10 * obs.at(-count)!) / inputs[0].at(-count)!,
  };
}
export function sensorStudy(
  x: number,
  y: number,
  seed: number,
  sigma: number,
  q: number | null,
) {
  const a = source(x, y),
    b = source(200 - x, y),
    rng = random(seed),
    right = rng() > 0.5;
  const truth = right ? b.reference : a.reference;
  const allowed = (i: number) => {
    const u = 5 * (i % 41),
      v = 5 * Math.floor(i / 41);
    return (
      u > 0 &&
      u < 200 &&
      v > 0 &&
      v < 200 &&
      i !== 840 &&
      [x, 200 - x].every((j) => Math.hypot(u - j, v - y) >= 25)
    );
  };
  const gap = a.predicted[0].map((_, i) =>
    allowed(i)
      ? Math.sqrt(
          fitTimes.reduce(
            (s, t) => s + (a.predicted[t][i] - b.predicted[t][i]) ** 2,
            0,
          ) / 15,
        )
      : -1,
  );
  const best = gap.indexOf(Math.max(...gap)),
    i = q ?? best;
  const ids = [840, i],
    obs = trainMatrix(truth, ids).map((v) => v + sigma * gaussian(rng));
  const [l, r] = [a, b].map((model) =>
    trainMatrix(model.predicted, ids).reduce(
      (s, v, j) => s + (v - obs[j]) ** 2,
      0,
    ),
  );
  const decision =
    Math.sqrt(Math.min(l, r) / 30) > 3 * Math.max(0.01, sigma)
      ? "Mismatch"
      : Math.abs(l - r) < 2 * Math.log(20) * Math.max(0.01, sigma) ** 2
        ? "Unresolved"
        : l < r
          ? "Heater A"
          : "Heater B";
  const prior = mix([a.predicted, b.predicted], [5, 5]);
  const estimate =
    decision === "Heater B"
      ? b.predicted
      : decision === "Heater A"
        ? a.predicted
        : prior;
  return {
    a,
    b,
    i,
    allowed,
    best,
    gap,
    decision,
    before: score(prior, truth, ids),
    after: score(estimate, truth, ids),
    right,
    obs,
  };
}
