import { energy, solve, defaultPlate, exportFields } from "../src/family.ts";
import assert from "node:assert/strict";
import samples from "../src/evidence/validation.json" with { type: "json" };
import { writeFileSync } from "node:fs";
for (const [j, row] of samples.entries()) {
  const [material, width, height, thickness, x, y, edge, preheat, power] =
    row.case;
  const s = solve(
    { material, width, height, thickness, x, y, edge, preheat },
    { power, right: false },
  );
  const rmse = Math.sqrt(
    s.errors.reduce((v, a) => v + a.reduce((u, b) => u + b * b, 0), 0) / 52111,
  );
  assert.ok(Math.abs(rmse - row.metrics.rmse_K) < 1e-10);
  const balance = energy(s).at(-1);
  assert.ok(Math.abs(balance.worst - row.energy.worst_pct) < 1e-7);
  assert.ok(Math.abs(balance.out - row.energy.outflow_J) < 1e-7);
  if (j === 0) assert.equal(exportFields(s).split("\n").length, 52112);
  if (process.argv.includes("--dump"))
    writeFileSync(
      "../science/release/parity" + j + ".bin",
      Buffer.concat(
        [s.predicted, s.reference].flat().map((a) => Buffer.from(a.buffer)),
      ),
    );
}
assert.throws(() =>
  solve({ ...defaultPlate, width: 120 }, { right: false, power: 10 }),
);
console.log("All 12 cases match Python RMSE");
