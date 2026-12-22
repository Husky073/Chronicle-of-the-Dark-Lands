"use strict";

const { test, expect, hud, screen, move, checkpoint, readSlot } = require("./fixtures.cjs");

function resourceForm(page) {
  const form = page.locator("#developer-form");
  return { form, cargo: form.locator('[name="cargo"]'), metal: form.locator('[name="metal"]'), submit: form.locator('button[type="submit"]') };
}

test("BUG-03 rejects removing the patrol's cargo and keeps a permitted edit on reload", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await move(page, "entry");
  await screen(page, "combat");
  const player = await readSlot(page);
  const original = await readSlot(page, "developer");
  const { current, checkpoint: beforeCheckpoint } = JSON.parse(original);
  expect(current.battle.crossing).toBe("entry");
  expect(current.cargo).toBe(4);

  await page.locator("#progress-button").click();
  const { cargo, metal, submit } = resourceForm(page);
  await cargo.fill("0");
  await metal.fill("13");
  await submit.click();
  await expect(page.locator("#save-status")).toContainText(/патрул/i);
  await expect(hud(page, "metal")).toHaveText(String(current.metal));
  expect(await readSlot(page, "developer")).toBe(original);
  await page.locator("#progress-close").click();
  await page.reload();
  await screen(page, "combat");
  expect(await readSlot(page, "developer")).toBe(original);

  await page.locator("#progress-button").click();
  await expect(cargo).toHaveValue("4");
  await cargo.fill("2");
  await submit.click();
  await expect(page.locator("#save-status")).toContainText(/значения сохранены/i);
  await page.locator("#progress-close").click();
  await page.reload();
  await screen(page, "combat");
  const { current: updated, checkpoint: afterCheckpoint } = JSON.parse(await readSlot(page, "developer"));
  expect(updated.cargo).toBe(2);
  expect(updated.battle).toEqual(current.battle);
  expect(updated.metal).toBe(current.metal);
  expect(afterCheckpoint).toEqual(beforeCheckpoint);
  expect(await readSlot(page)).toBe(player);
});

test("outside a patrol battle the developer can set cargo to zero", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await page.locator("#progress-button").click();
  const { cargo, submit } = resourceForm(page);
  await cargo.fill("0");
  await submit.click();
  await expect(page.locator("#save-status")).toContainText(/значения сохранены/i);
  await page.locator("#progress-close").click();
  await page.reload();
  await screen(page, "region");
  expect(JSON.parse(await readSlot(page, "developer")).current.cargo).toBe(0);
});
