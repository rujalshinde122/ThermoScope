// Explicit refresh only. Reads original files and writes exclusively inside studio/src.
import { readFileSync, writeFileSync } from "node:fs";
const read = (name) =>
  readFileSync(new URL("../ui/" + name, import.meta.url), "utf8");
const fit = read("fit.js").split("let fitting=")[0];
if (!fit.includes("function trainer()") || fit.includes("function refit"))
  throw Error("Inspect upstream fit before refreshing");
const data = [
  read("model.js"),
  read("physics.js"),
  fit,
  "export {pred, ref, residual, network, model, trainer, rms, mirror, xy, allowed, gap, suggest, center}",
].join("\n");
writeFileSync(new URL("src/baseline.js", import.meta.url), data);
writeFileSync(
  new URL("src/example.json", import.meta.url),
  read("example.json"),
);
