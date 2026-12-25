"use strict";

const { test, expect, action, pin, hud, screen, move, checkpoint, readSlot, countSlotWrites, seedSlots } = require("./fixtures.cjs");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { snapshotGame } = require("../src/persistence/save.js");

test("the prologue restores the fork after a reload", async ({ page }) => {
  await page.goto("/");
  await screen(page, "prologue");
  await expect(page.locator("#map-world")).toBeDisabled();
  await move(page, "fork");
  await expect(pin(page, "fork")).toHaveAttribute("aria-current", "location");
  const saved = await readSlot(page);
  expect(JSON.parse(saved).current.point).toBe("fork");

  await page.reload();
  await expect(pin(page, "fork")).toHaveAttribute("aria-current", "location");
  expect(await readSlot(page)).toBe(saved);
});

const closeWorld = {
  "Локация": page => page.locator("#map-location"),
  "Открыть": page => action(page, "locationMap"),
  "Чернолесье": page => page.locator('#pins button[data-action="locationMap"]')
};

for (const scene of ["region", "location-map"]) {
  for (const [name, control] of Object.entries(closeWorld)) {
    test(`BUG-01 returns from the world map to ${scene} via ${name} without saving`, async ({ page }) => {
      await page.goto("/");
      if (scene === "region") {
        await checkpoint(page, "warehouse");
        await pin(page, "resource").click();
      } else {
        await checkpoint(page, "equipped");
        await page.locator("#village-region-exit .village-region-label").click();
        await pin(page, "quarry").click();
      }
      await screen(page, scene);
      const saved = await readSlot(page, "developer");
      const { current } = JSON.parse(saved);
      const writes = await countSlotWrites(page);

      await page.locator("#map-world").click();
      await screen(page, "world-map");
      await control(page).click();
      await screen(page, scene);
      expect(await writes()).toBe(0);
      expect(await readSlot(page, "developer")).toBe(saved);
      await expect(pin(page, current.selected)).toHaveAttribute("aria-pressed", "true");
      await expect(hud(page, "light")).toHaveText(String(current.light));
      if (scene === "region") {
        await expect(pin(page, current.point)).toHaveAttribute("aria-current", "location");
        await action(page, "move", "resource").click();
        await expect(pin(page, "resource")).toHaveAttribute("aria-current", "location");
      } else {
        await action(page, "enter").click();
        await screen(page, "region");
        await expect(page.locator("#scene")).toHaveAttribute("data-region", "quarry");
      }
      expect(await writes()).toBeGreaterThan(0);
    });
  }
}

test("world map still opens an actual regional map from the village and a settlement", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "camp");
  await page.locator("#map-world").click();
  await closeWorld.Открыть(page).click();
  await screen(page, "location-map");
  await pin(page, "city").click();
  await screen(page, "settlement");
  await page.locator("#map-world").click();
  await closeWorld.Чернолесье(page).click();
  await screen(page, "location-map");
  await expect(pin(page, "city")).toHaveAttribute("aria-pressed", "true");
  expect(JSON.parse(await readSlot(page, "developer")).current.view).toBe("location-map");
});

test("BUG-01 closes the world map over a patrol battle without changing the encounter", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await move(page, "entry");
  await screen(page, "combat");
  const saved = await readSlot(page, "developer");
  expect(JSON.parse(saved).current.battle.crossing).toBe("entry");
  const writes = await countSlotWrites(page);
  await page.locator("#map-world").click();
  await screen(page, "world-map");
  await closeWorld.Открыть(page).click();
  await screen(page, "combat");
  expect(await readSlot(page, "developer")).toBe(saved);
  expect(await writes()).toBe(0);
  await expect(action(page, "strike")).toBeEnabled();
});

test("world map remains unavailable in a quarry battle and before acknowledging an event", async ({ page }) => {
  const game = makeDeveloperCheckpoint("warehouse");
  game.explored.add(game.point);
  game.crateLocation = null;
  game.expedition.events[game.point] = "cache";
  const { prepareEncounters } = require("../src/expedition/encounters.js");
  prepareEncounters(game.expedition, () => 0.2);
  await seedSlots(page, { player: JSON.stringify({ current: snapshotGame(game), checkpoint: null }) });
  await page.goto("/");
  await expect(page.locator("#expedition-event-dialog")).toBeVisible();
  await page.locator("#map-world").dispatchEvent("click");
  await screen(page, "region");
  await expect(page.locator("#expedition-event-dialog")).toBeVisible();

  await page.locator('#expedition-event-dialog button[type="submit"]').click();
  await checkpoint(page, "quarryFight");
  await action(page, "fight").click();
  await expect(page.locator("#quarry-combat")).toBeVisible();
  await page.locator("#map-world").dispatchEvent("click");
  await screen(page, "combat");
});
