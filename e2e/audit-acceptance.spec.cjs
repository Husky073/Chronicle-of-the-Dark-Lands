"use strict";

const { test, expect, action, screen, hud, move, checkpoint, seedSlots, readSlot } = require("./fixtures.cjs");
const legacy = require("../tests/fixtures/chronicle-legacy-saves.json");
const { start, combatTurns, village, battleStats } = require("../tests/fixtures/quarry-outcomes.cjs");

const savedGame = async (page, mode) => JSON.parse(await readSlot(page, mode)).current;
const quarry = page => page.locator("#quarry-combat");
const combatButton = (page, type) => quarry(page).locator(`button[data-action="${type}"]`);
const hex = (page, cell) => combatButton(page, "quarryStep").and(page.locator(`[data-value="${cell}"]`));

async function expectStats(page, mode, stats) {
  await expect.poll(async () => battleStats(await savedGame(page, mode))).toEqual(stats);
  if (stats[2] !== null) {
    await expect(quarry(page).locator('[data-meter="health"]')).toHaveAttribute("aria-valuenow", String(stats[0]));
    await expect(quarry(page).locator('[data-meter="stamina"]')).toHaveAttribute("aria-valuenow", String(stats[1]));
    await expect(page.locator("#quarry-order-list li").nth(1)).toContainText(`ХП ${stats[2]} / 8`);
  }
}

test("QA-02 quarry turns survive reload and pay exactly three metal on return", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "quarryFight");
  await action(page, "fight").click();
  await expect(quarry(page)).toBeVisible();
  await expectStats(page, "developer", start);
  await expect(hex(page, (await savedGame(page, "developer")).battle.enemyHex)).toBeDisabled();
  await hex(page, "floor:4,5").click();
  await expectStats(page, "developer", start);
  const stepped = (await savedGame(page, "developer")).battle;
  const queue = page.locator("#quarry-order-list");
  const order = await queue.innerText();
  expect(order).toContain("Бродячий страж");

  await page.reload();
  await expect(quarry(page)).toBeVisible();
  await expect(queue).toHaveText(order);
  expect((await savedGame(page, "developer")).battle).toEqual(stepped);
  expect(stepped.heroHex).toBe("floor:4,5");
  await expect(hex(page, stepped.heroHex)).toHaveAttribute("data-tile", "hero");
  await expect(hex(page, stepped.enemyHex)).toBeDisabled();

  for (const [type, stats] of combatTurns) {
    await combatButton(page, type).click();
    if (type === "strike") await expect(quarry(page)).not.toHaveAttribute("aria-busy", "true");
    await expectStats(page, "developer", stats);
  }
  await expect(quarry(page)).toBeHidden();
  await move(page, "fork");
  await move(page, "entry");
  await action(page, "return").click();
  await screen(page, "camp");
  await expect(hud(page, "metal")).toHaveText("3");
  for (let reload = 0; reload < 2; reload++) {
    await page.reload();
    await screen(page, "camp");
    await expect(hud(page, "metal")).toHaveText("3");
    await expectStats(page, "developer", village);
  }
});

test("QA-02 failed patrol detour discards loot and retains four metal", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await move(page, "fork");
  await expect(hud(page, "light")).toHaveText("1");
  await move(page, "fight");
  await screen(page, "camp");
  await expect(hud(page, "metal")).toHaveText("4");
  await page.reload();
  await screen(page, "camp");
  const game = await savedGame(page, "developer");
  expect([game.cargo, game.light, game.metal]).toEqual([0, 0, 4]);
});

test("QA-02 an old quarry battle continues with a flare and saves the new turn", async ({ page }) => {
  await seedSlots(page, { player: legacy.midbattle });
  await page.goto("/");
  await expect(quarry(page)).toBeVisible();
  await expect(page.locator("#save-notice")).toBeHidden();
  await expectStats(page, "player", start);
  await combatButton(page, "flare").click();
  await expectStats(page, "player", combatTurns[0][1]);
  const advanced = await readSlot(page);
  expect(advanced).not.toBe(legacy.midbattle);
  expect(JSON.parse(advanced).saveVersion).toBe(1);
  expect(await readSlot(page, "player.migration-backup")).toBe(legacy.midbattle);

  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(quarry(page)).toBeVisible();
    await expectStats(page, "player", combatTurns[0][1]);
    expect(await readSlot(page)).toBe(advanced);
    expect(await readSlot(page, "player.migration-backup")).toBe(legacy.midbattle);
  }
});
