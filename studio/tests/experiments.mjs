import assert from "node:assert/strict";
import { investigate, sensorStudy, infer } from "../src/experiments.ts";
import { solve, defaultPlate } from "../src/family.ts";
import data from "../src/evidence/investigations.json" with { type: "json" };
import adaptive from "../src/evidence/adaptive-polished.json" with { type: "json" };
import hw from "../src/evidence/devices-Darwin.json" with { type: "json" };
const clean = investigate(false, 27501, 5, 0);
assert.ok(Math.abs(clean.actual[0] - clean.watts[0]) < 0.02);
assert.equal(infer([[10, 10]], [7, 7], 0).watts[0], 7);
assert.ok(investigate(true, 27501, 5, 0.05).rmse < 0.1);
assert.ok(investigate(true, 27501, 1, 0.05).rmse > 0.1);
const r = sensorStudy(50, 100, 27501, 0.05, null);
assert.ok(r.allowed(r.best));
assert.ok(r.after < r.before);
assert.equal(sensorStudy(50, 100, 27501, 0.05, 1045).decision, "Unresolved");
for (const t of data.placement)
  assert.equal(t.n, t.correct + t.unresolved + t.wrong + t.mismatch);
assert.equal(adaptive.length, 6);
assert.ok(adaptive.every((r) => r.energy_pct < 5 && r.rmse_K < 0.05));
assert.ok(
  hw.rows.every(
    (r) =>
      r.rmse < 0.05 && r.train_ms.length === 5 && r.predict_ms.length === 5,
  ),
);
assert.throws(() =>
  solve({ ...defaultPlate, x: 80 }, { right: false, power: 10 }),
);
assert.throws(() =>
  solve(
    { ...defaultPlate, material: "Copper" },
    { right: false, power: 10 },
    true,
  ),
);
console.log("Investigation, refinement and hardware evidence checks passed");
const few = investigate(true, 2028, 1, 0.2);
const many = investigate(true, 2028, 5, 0.2);
assert.deepEqual(
  few.obs,
  many.obs.filter((_, i) => i % 5 === 0),
);
