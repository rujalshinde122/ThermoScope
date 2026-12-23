import { release } from "./release.mjs";
import { offline } from "./offline.mjs";
import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 8731, strictPort: true },
});
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  await p.route("**/*", (route) => {
    if (new URL(route.request().url()).hostname === "127.0.0.1")
      return route.continue();
    errors.push("External dependency " + route.request().url());
    return route.abort();
  });
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  p.setDefaultTimeout(8000);
  await p.goto(process.env.PREVIEW || "http://127.0.0.1:8731/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: "shots/" + name + ".png" });
    console.log(
      name,
      await p.evaluate(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
        ...[...document.querySelectorAll("aside")].map(
          (el) => el.scrollHeight - el.clientHeight,
        ),
      ]),
    );
  };
  await p.waitForSelector(".plate");
  await shot("studio1280");
  await release(p, click, shot);
  await p.waitForSelector(".plate");
  const initial = await p.locator(".overlay circle").first().getAttribute("cx");
  await p.mouse.move(450, 400);
  await p.mouse.down();
  await p.mouse.move(490, 440, { steps: 4 });
  await p.mouse.up();
  await p.waitForFunction(
    (cx) => document.querySelector(".overlay circle").getAttribute("cx") !== cx,
    initial,
  );
  await click("Reset");
  await click("Top");
  await p.locator(".plate").click();
  assert.equal(await p.innerText("#position"), "100, 100 mm");
  await p.press(".plate", "ArrowRight");
  assert.equal(await p.innerText("#position"), "105, 100 mm");
  await click("B · Right");
  await click("Find peak");
  assert.equal(await p.innerText("#position"), "150, 100 mm");
  await p.press("#power", "End");
  await click("Relief");
  await shot("relief");
  await click("Immersive");
  await click("Case setup");
  assert.equal(await p.innerText("#position"), "150, 100 mm");
  await shot("drawer");
  await click("Engineering");
  await click("Reset");
  await click("A · Left");
  await p.press("#power", "Home");
  await click("Run case");
  await p.waitForFunction(
    () => document.querySelector("output").textContent === "2 s",
  );
  await click("Pause");
  const download = p.waitForEvent("download");
  await click("Export CSV");
  const file = await download;
  assert.equal(file.suggestedFilename(), "Plate01-A-5W.csv");
  await click("Thermal Intelligence");
  await click("Try centreline");
  await click("Reveal reading");
  assert.match(await p.innerText(".answer"), /Both heaters/);
  await click("Immersive");
  assert.match(await p.innerText(".answer"), /Both heaters/);
  await click("Use suggestion");
  await click("Reveal reading");
  assert.match(await p.innerText(".answer"), /Only heater/);
  await shot("resolved");
  await click("Engineering");
  await click("Research & Compute Lab");
  assert.match(await p.innerText(".toolbar"), /5 W/);
  assert.equal(
    await p
      .locator(".legend")
      .last()
      .locator(".ticks span")
      .first()
      .innerText(),
    "6",
  );
  await click("Device comparison");
  await p.setInputFiles("input[type=file]", "package.json");
  await p.waitForSelector("[role=alert]:not(:empty)");
  await p.setInputFiles("input[type=file]", "src/example.json");
  await p.getByText(/Imported · Linux/).waitFor();
  await shot("devices");
  await click("Training");
  await click("Refit network");
  await p.getByText(/CPU fit active/).waitFor();
  await click("Simulation Studio");
  await p.reload();
  await p.waitForSelector(".plate");
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [960, 600],
  ]) {
    await p.setViewportSize({ width, height });
    for (const [i, name] of ["studio", "probe", "lab"].entries()) {
      await p.locator("nav button").nth(i).click();
      await shot(name + width);
      assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
      assert.ok(
        await p.evaluate(() =>
          [...document.querySelectorAll("aside")].every(
            (el) => el.scrollHeight <= el.clientHeight,
          ),
        ),
      );
      await click("Immersive");
      await shot(name + "Dark" + width);
      if (i === 1 && width === 960) {
        await click("Try centreline");
        await click("Reveal reading");
        await shot("smallResult");
        await click("New hidden case");
      }
      await click("Guide");
      await p.waitForSelector("dialog[open]");
      if (width === 1280) await shot(name + "Guide");
      await p.keyboard.press("Escape");
      await click("Engineering");
    }
  }
  assert.deepEqual(errors, []);
  await offline(b);
} finally {
  await b.close();
  await server.close();
}
