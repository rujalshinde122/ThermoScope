import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  pred,
  ref,
  residual,
  rms,
  field,
  base,
  mirror,
  center,
  observe,
  suggest,
  gap,
  advance,
  csv,
  parseReport,
  refit,
} from "../src/science.ts";
const ui = (name) =>
  readFileSync(new URL("../../ui/" + name, import.meta.url), "utf8");
const original = vm.runInNewContext(
  ui("model.js") + "\n" + ui("physics.js") + "\n;({pred,ref})",
);
for (const [t, f] of pred.entries()) {
  assert.deepEqual([...f], [...original.pred[t]]);
  assert.deepEqual([...ref[t]], [...original.ref[t]]);
  const right = field(pred, t, { right: true, power: 20 });
  f.forEach((v, i) => {
    assert.equal(right[mirror(i)], 2 * v);
    if (!t || i % 41 === 0 || i % 41 === 40 || i < 41 || i >= 1640)
      assert.ok(Math.abs(v) < 1e-10);
  });
}
assert.ok(rms(residual.map(rms)) < 0.0011);
assert.equal(advance(40, "ArrowRight"), 40);
for (const side of [true, false]) {
  assert.equal(observe(center + 205, side).decision, "Both heaters still fit");
  assert.equal(
    observe(suggest(30), side).decision,
    side ? "Only heater B fits" : "Only heater A fits",
  );
}
assert.ok(Math.abs(gap(suggest(30), 30) - 3.727) < 0.001);
assert.equal(csv(base).split("\n").length, 52112);
const r = parseReport(ui("example.json"));
r.rows[0].train = 0;
assert.throws(() => parseReport(JSON.stringify(r)));
globalThis.requestAnimationFrame = (cb) => cb();
assert.ok((await refit(() => {})) < 0.0011);
console.log(
  "Baseline matches all original samples. Refit, symmetry, CSV, import and probe checks passed.",
);
