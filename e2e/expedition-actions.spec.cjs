"use strict";

const { test, expect, action, screen, seedSlots, readSlot } = require("./fixtures.cjs");
const { snapshotGame } = require("../src/persistence/save.js");
const { forestAction, guardAction } = require("../tests/fixtures/expedition-actions.cjs");

async function start(page, game) {
  await seedSlots(page, { player: JSON.stringify({ current: snapshotGame(game), checkpoint: null }) });
  await page.goto("/");
  await screen(page, "region");
}

for (const light of [0, 1, 2]) {
  test(`TECH-01 collection button matches the result at ${light} light`, async ({ page }) => {
    await start(page, forestAction("metal", { light }));
    const collect = action(page, "collect");
    await expect(collect).toContainText(/1 свет/);
    if (light === 0) {
      await expect(collect).toBeDisabled();
      return;
    }
    await expect(collect).toBeEnabled();
    await collect.click();
    await screen(page, light === 1 ? "camp" : "region");
    const { current } = JSON.parse(await readSlot(page));
    expect(current.light).toBe(light - 1);
    expect(current.cargo).toBe(light === 1 ? 0 : 2);
  });
}

for (const light of [1, 2]) {
  test(`TECH-01 cache buttons and warnings at ${light} light`, async ({ page }) => {
    const game = forestAction("cache", { light });
    game.expedition.acknowledgedCache = true;
    await page.addInitScript(() => { Math.random = () => 0.2; });
    await start(page, game);
    const search = action(page, "searchCache");
    await expect(search).toContainText(/1 свет/);
    if (light === 1) {
      await expect(search).toBeDisabled();
      await expect(search).toContainText(/фонарь погаснет/i);
      await action(page, "skipCache").click();
    } else {
      await expect(search).toBeEnabled();
      await expect(search).toContainText(/не хватить на обратный путь/i);
      await search.click();
    }
    const { current } = JSON.parse(await readSlot(page));
    expect(current.light).toBe(1);
    expect(current.cargo).toBe(light === 2 ? 3 : 0);
    expect(current.resolved).toContain("resource");
  });
}

test("TECH-01 the bribe button excludes the crate and carries its actual cost", async ({ page }) => {
  await start(page, guardAction({ cargo: 0, metal: 1, crateLocation: "carried", bridgeRestored: true }));
  const bribe = action(page, "bribeGuards");
  await expect(bribe).toBeDisabled();
  await expect(bribe).toContainText(/2 металла/);
  await expect(bribe).toContainText(/недостаточно металла/i);
});

test("TECH-01 the enabled bribe consumes one unit from each source", async ({ page }) => {
  await start(page, guardAction({ cargo: 1, metal: 1 }));
  const bribe = action(page, "bribeGuards");
  await expect(bribe).toBeEnabled();
  await expect(bribe).toContainText(/2 металла/);
  await bribe.click();
  const { current } = JSON.parse(await readSlot(page));
  expect(current.expedition.guards).toBeNull();
  expect([current.cargo, current.metal]).toEqual([0, 0]);
});
