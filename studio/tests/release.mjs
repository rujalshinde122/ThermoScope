import assert from "node:assert/strict";
export async function release(p, click, shot) {
  await click("Simulation Studio");
  await click("Guide");
  await p.keyboard.press("Escape");
  await p.locator(".plateEdit").click();
  await p.selectOption("dialog select", "Steel");
  const fields = p.locator(".fields input");
  for (const [i, value] of [160, 240, 1.8, 22, 2, 35, 60].entries())
    await fields.nth(i).fill(String(value));
  await shot("configure");
  await click("Apply case");
  await shot("rectangle");
  await click("Research & Compute Lab");
  await shot("rectangleLab");
  await click("Energy");
  await p.getByText(/Within 5%/).waitFor();
  await shot("energy");
  await click("Experiments & runs");
  for (const [i, name] of [
    "Held-out cases",
    "Adaptive learning",
    "Sensor trials",
    "Hardware",
  ].entries()) {
    await click(name);
    await shot("evidence" + i);
  }
  await p.keyboard.press("Escape");
  await click("Device comparison");
  await shot("hardware");
  await click("Thermal Intelligence");
  for (const [i, name] of [
    "Estimate power",
    "Reconstruct field",
    "Place a sensor",
  ].entries()) {
    await click(name);
    await shot("inputs" + i);
    await p.locator("aside .primary").click();
    await shot("study" + i);
    assert.ok(await p.locator("section[role=status]").count());
    await click("Immersive");
    await shot("studyDark" + i);
    await click("Engineering");
  }
  await p.reload();
}
