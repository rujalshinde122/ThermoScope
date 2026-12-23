import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
export async function offline(browser) {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 960, height: 600 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.setDefaultTimeout(8000);
  await p.goto(pathToFileURL("dist/Studio.html").href);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.waitForSelector(".plate");
  for (const theme of ["Immersive", "Engineering"]) {
    await click("Simulation Studio");
    await click(theme);
    await click("Top");
    await p.locator(".plate").click();
    await click("Thermal Intelligence");
    await click("Two heaters");
    await click("New hidden case");
    await click("Use suggestion");
    await click("Reveal reading");
    assert.match(await p.innerText(".answer"), /Only heater/);
    for (const [i, flow] of [
      "Estimate power",
      "Reconstruct field",
      "Place a sensor",
    ].entries()) {
      await click(flow);
      await p.locator("aside .primary").click();
      if (i === 1) await p.locator("aside select").first().selectOption("5");
      if (i === 1) await p.locator("aside .primary").click();
      await p.waitForSelector("section[role=status]");
      await p.screenshot({ path: "shots/small" + theme + i + ".png" });
    }
    await click("Research & Compute Lab");
    await click("Energy");
    await p.getByText(/Within 5%/).waitFor();
    await click("Experiments & runs");
    await click("Adaptive learning");
    await p.locator("dialog select").first().selectOption("0");
    await p.getByText(/All three adaptive/).waitFor();
    await p.keyboard.press("Escape");
    await click("Device comparison");
    await p
      .getByText(/Apple GPU/)
      .first()
      .waitFor();
    await p.screenshot({ path: "shots/smallDevices" + theme + ".png" });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), 960);
  }
  assert.deepEqual(errors, []);
  await p.close();
  console.log(
    "Offline file launch and all three workspaces passed in both modes",
  );
}
