"use strict";

const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
const {
  test,
  expect,
  action,
  pin,
  hud,
  screen,
  move,
  checkpoint,
  seedSlots,
  readSlot,
  countSlotWrites
} = require("./fixtures.cjs");
const { PROGRESS_KEY } = require("../src/persistence/storage.js");
const { snapshotGame } = require("../src/persistence/save.js");
const { executeCommand } = require("../src/core/commands.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { forestAction, guardAction } = require("../tests/fixtures/expedition-actions.cjs");
const legacy = require("../tests/fixtures/chronicle-legacy-saves.json");

const slot = async (page, mode) => JSON.parse(await readSlot(page, mode));
const combat = (page, type) => page.locator('#quarry-combat button[data-action="' + type + '"]');
const menu = page => page.locator("#progress-button");
const notice = page => page.locator("#save-notice");

async function expectActiveMode(page, mode) {
  await expect(page.locator("#mode-player")).toHaveAttribute("aria-pressed", String(mode === "player"));
  await expect(page.locator("#mode-developer")).toHaveAttribute("aria-pressed", String(mode === "developer"));
}

async function openGame(page, game) {
  await seedSlots(page, { player: JSON.stringify({ saveVersion: 1, current: snapshotGame(game), checkpoint: null }) });
  await page.goto("/");
  await screen(page, game.battle ? "combat" : game.view);
}

test("TECH-5.0 B13 игрок не видит ручной откат, разработчик открывает latest и тестовую точку", async ({ page }) => {
  await seedSlots(page, { player: legacy.equipped });
  await page.goto("/");
  await menu(page).click();
  await expect(page.locator("#checkpoint-form")).toBeHidden();
  await expect(page.locator("#progress-reset")).toBeEnabled();
  await page.locator("#mode-developer").click();
  await expect(page.locator("#checkpoint-form")).toBeVisible();
  await page.locator("#checkpoint-select").selectOption("latest");
  await page.locator("#checkpoint-load").click();
  await screen(page, "camp");
  await checkpoint(page, "quarryFight");
  await action(page, "fight").click();
  await expect(page.locator("#quarry-combat")).toBeVisible();
});

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [390, 844]
]) {
  test("TECH-5.0 M05 M16 B14 защита несовместимого слота и меню " + width + "×" + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const raw = JSON.stringify({ ...JSON.parse(legacy.midbattle), saveVersion: 999 });
    await seedSlots(page, { player: raw, developer: legacy.equipped });
    await page.goto("/");
    await expect(notice(page)).toContainText(/обновите игру/i);
    await expect(notice(page)).toBeInViewport();
    await expect(menu(page)).toBeInViewport();
    await expect(page.locator("#quarry-combat")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await menu(page).click();
    await expectActiveMode(page, "player");
    await expect(page.locator("#progress-reset")).toBeDisabled();
    await expect(page.locator("#developer-form")).toBeHidden();
    await expect(page.locator("#checkpoint-form")).toBeHidden();
    await expect(page.locator("#mode-developer")).toBeInViewport();
    await page.locator("#mode-developer").click();
    await expectActiveMode(page, "developer");
    await expect(page.locator("#checkpoint-form")).toBeVisible();
    await expect(page.locator("#developer-form")).toBeVisible();
    await expect(page.locator("#checkpoint-load")).toBeEnabled();
    await expect(page.locator("#progress-reset")).toBeEnabled();
    await page.locator("#progress-close").click();
    await screen(page, "camp");
    await expect(hud(page, "metal")).toHaveText("4");
    expect(await readSlot(page)).toBe(raw);
  });

  test("TECH-5.0 M05 M16 B14 заблокирован только режим разработчика " + width + "×" + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const raw = JSON.stringify({ ...JSON.parse(legacy.midbattle), saveVersion: 999 });
    await seedSlots(page, { mode: "developer", player: legacy.equipped, developer: raw });
    await page.goto("/");

    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await page.reload();
      await menu(page).click();
      await expectActiveMode(page, "developer");
      await expect(page.locator("#save-status")).toContainText(/обновите игру/i);
      await expect(page.locator("#progress-reset")).toBeDisabled();
      await expect(page.locator("#checkpoint-form")).toBeHidden();
      await expect(page.locator("#developer-form")).toBeHidden();
      expect(await readSlot(page, "developer")).toBe(raw);
    }

    await page.locator("#mode-player").click();
    await expectActiveMode(page, "player");
    await expect(page.locator("#progress-reset")).toBeEnabled();
    expect(await readSlot(page, "developer")).toBe(raw);
    await page.reload();
    await screen(page, "camp");
    await expect(hud(page, "metal")).toHaveText("4");
    await menu(page).click();
    await expectActiveMode(page, "player");
    expect(await readSlot(page, "developer")).toBe(raw);

    const player = await readSlot(page);
    await page.locator("#mode-developer").click();
    await expect(page.locator("#save-status")).toContainText(/обновите игру/i);
    await expectActiveMode(page, "player");
    expect(await readSlot(page)).toBe(player);
    expect(await readSlot(page, "developer")).toBe(raw);
  });
}

test("TECH-5.0 B01 вход в регион создаёт КТ, карта мира и F5 её сохраняют", async ({ page }) => {
  await seedSlots(page, { player: legacy.equipped });
  await page.goto("/");
  await page.locator("#village-region-exit .village-region-label").click();
  await pin(page, "forest").click();
  await action(page, "enter").click();
  await screen(page, "region");
  const saved = await readSlot(page);
  const { current, checkpoint: entry } = JSON.parse(saved);
  expect(entry.game).toEqual(current);
  expect(current.expedition.id).toBeTruthy();
  expect(Object.keys(current.expedition.events)).toHaveLength(2);
  const writes = await countSlotWrites(page);
  await page.locator("#map-world").click();
  await screen(page, "world-map");
  await page.locator("#map-location").click();
  await screen(page, "region");
  expect(await writes()).toBe(0);
  await page.reload();
  await screen(page, "region");
  expect(await readSlot(page)).toBe(saved);
});

test("TECH-5.0 B02 тайник фиксируется при входе и не перебрасывается после F5", async ({ page }) => {
  await seedSlots(page, { player: legacy.equipped });
  await page.goto("/");
  await page.locator("#village-region-exit .village-region-label").click();
  await pin(page, "forest").click();
  await page.evaluate(() => {
    const rolls = [0.1, 0, 0, 0.2];
    Math.random = () => rolls.shift();
  });
  await action(page, "enter").click();
  await screen(page, "region");
  const initial = await slot(page);
  expect(initial.current.expedition.encounters.fork.loot).toEqual({ metal: 3 });
  expect(initial.current.cargo).toBe(0);
  await move(page, "fork");
  await action(page, "explore").click();
  await expect(page.locator("#expedition-event-dialog")).toBeVisible();
  await page.reload();
  await page.locator('#expedition-event-dialog button[type="submit"]').click();
  await expect(action(page, "searchCache")).toBeEnabled();
  await page.evaluate(() => {
    Math.random = () => {
      throw Error("Новый бросок тайника");
    };
  });
  await action(page, "searchCache").click();
  const result = await slot(page);
  expect(result.current.cargo).toBe(3);
  expect(result.current.light).toBe(5);
  expect(result.checkpoint.game).toEqual(result.current);
  expect(result.current.lastEncounter.encounterId).toBe(initial.current.expedition.encounters.fork.encounterId);
  await page.reload();
  await expect(action(page, "searchCache")).toHaveCount(0);
  expect(await slot(page)).toEqual(result);
});

for (const [roll, hp, cargo, health, scene, outcome] of [
  [0.2, 8, 3, 8, "region", "searched"],
  [0.7, 8, 0, 6, "region", "searched"],
  [0.95, 8, 0, 8, "region", "searched"],
  [0.7, 1, 0, 0, "camp", "searched"],
  [0.2, 8, 0, 8, "region", "skipped"]
]) {
  test("TECH-5.0 B03 тайник " + outcome + " " + roll + " при HP " + hp, async ({ page }) => {
    const game = forestAction("cache", { health: hp, light: 2, metal: 4 }, () => roll);
    game.expedition.acknowledgedCache = true;
    await openGame(page, game);
    await action(page, outcome === "skipped" ? "skipCache" : "searchCache").click();
    await screen(page, scene);
    const result = await slot(page);
    expect(result.checkpoint.game).toEqual(result.current);
    expect(result.current.lastEncounter.outcome).toBe(outcome);
    expect([result.current.cargo, result.current.health, result.current.light, result.current.metal]).toEqual([
      cargo,
      health,
      outcome === "skipped" ? 2 : 1,
      4
    ]);
    await page.reload();
    await screen(page, scene);
    expect(await slot(page)).toEqual(result);
  });
}

async function refuseWrites(page) {
  await page.evaluate(key => {
    const write = Storage.prototype.setItem;
    window.refuseSave = true;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && window.refuseSave) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return write.call(this, name, value);
    };
  }, PROGRESS_KEY + ".player");
}

test("TECH-5.0 M14 B02 отказ записи скрывает новый исход тайника до повторной записи", async ({ page }) => {
  const game = forestAction("cache", { light: 2 });
  game.expedition.acknowledgedCache = true;
  await openGame(page, game);
  const before = await readSlot(page);
  await refuseWrites(page);
  await action(page, "searchCache").click();
  await expect(notice(page)).toContainText(/автосохранение недоступно/i);
  await expect(page.locator("#details")).not.toContainText("В тайнике найдено");
  expect(await readSlot(page)).toBe(before);
  await page.evaluate(() => {
    window.refuseSave = false;
  });
  await page.locator("#save-retry").click();
  await expect(notice(page)).toBeHidden();
  expect((await slot(page)).current.cargo).toBe(3);
  await page.reload();
  expect((await slot(page)).current.cargo).toBe(3);
});

test("TECH-5.0 B04 B05 B06 каждый ход и победа переживают F5, включая удар во время анимации", async ({ page }) => {
  await seedSlots(page, { player: legacy.quarryFight });
  await page.goto("/");
  await action(page, "fight").click();
  const before = await slot(page);
  expect(before.checkpoint.game).toEqual(before.current);
  expect(before.current.battle.encounterId).toBeTruthy();
  const quarry = page.locator("#quarry-combat");
  await page.reload();
  await expect(quarry).toBeVisible();
  const step = quarry.locator('button[data-value="floor:4,5"]');
  await step.click();
  await page.reload();
  await expect(step).toHaveAttribute("data-tile", "hero");
  expect((await slot(page)).current.battle.heroHex).toBe("floor:4,5");

  for (const [type, hp, stamina, enemy, strikes] of [
    ["flare", 8, 3, 6, 0],
    ["strike", 4, 2, 3, 1],
    ["strike", 4, 1, 2, 2]
  ]) {
    await combat(page, type).click();
    if (strikes === 1) await expect(quarry).toHaveAttribute("aria-busy", "true");
    const saved = await readSlot(page);
    const { current, checkpoint: preBattle } = JSON.parse(saved);
    expect(preBattle).toEqual(before.checkpoint);
    expect([current.health, current.stamina, current.battle.health, current.battle.swordStrikes]).toEqual([
      hp,
      stamina,
      enemy,
      strikes
    ]);
    await page.reload();
    await expect(quarry).toBeVisible();
    await expect(page.locator("#quarry-order-list li").nth(1)).toContainText("ХП " + enemy + " / 8");
    expect(await readSlot(page)).toBe(saved);
  }

  await combat(page, "strike").click();
  await screen(page, "region");
  const won = await readSlot(page);
  const result = JSON.parse(won);
  expect(result.current.lastEncounter).toMatchObject({ outcome: "victory", awarded: true, loot: { metal: 3 } });
  expect(result.current.battle).toBeNull();
  expect(result.checkpoint.game).toEqual(result.current);
  expect(result.current.cargo).toBe(3);
  await page.reload();
  await expect(page.locator(".action-result")).toContainText("Получено 3 металла");
  expect(await readSlot(page)).toBe(won);
});

test("TECH-5.0 M11 доставка из карьера сохраняет ровно 3 металла на складе после двух F5", async ({ page }) => {
  const game = makeDeveloperCheckpoint("quarryFight");
  for (const command of [
    { type: "fight" },
    { type: "quarryStep", value: "floor:4,5" },
    { type: "flare" },
    { type: "strike" },
    { type: "strike" },
    { type: "strike" }
  ]) {
    expect(executeCommand(game, command).ok, command.type).toBe(true);
  }
  await openGame(page, game);
  await screen(page, "region");
  await expect(pin(page, "fight")).toHaveAttribute("aria-current", "location");
  const won = (await slot(page)).current;
  expect(won.point).toBe("fight");
  expect(won.battle).toBeNull();
  expect(won.lastEncounter).toMatchObject({ outcome: "victory", awarded: true, loot: { metal: 3 } });
  expect([won.cargo, won.metal]).toEqual([3, 0]);

  await move(page, "fork");
  await move(page, "entry");
  await action(page, "return").click();
  for (let reload = 0; reload <= 2; reload++) {
    if (reload > 0) await page.reload();
    await screen(page, "camp");
    await expect(hud(page, "metal")).toHaveText("3");
    const { current } = await slot(page);
    expect([current.cargo, current.metal]).toEqual([0, 3]);
  }
});

for (const retry of [true, false]) {
  test("TECH-5.0 B07 отказ записи победы и " + (retry ? "повтор записи" : "F5"), async ({ page }) => {
    const game = makeDeveloperCheckpoint("quarryFight");
    executeCommand(game, { type: "fight" });
    executeCommand(game, { type: "quarryStep", value: "floor:4,5" });
    for (const type of ["flare", "strike", "strike"]) executeCommand(game, { type });
    await openGame(page, game);
    const before = await readSlot(page);
    await refuseWrites(page);
    await combat(page, "strike").click();
    await expect(notice(page)).toContainText(/автосохранение недоступно/i);
    await expect(page.locator("#quarry-combat")).toBeHidden();
    expect(await readSlot(page)).toBe(before);
    if (retry) {
      await page.evaluate(() => {
        window.refuseSave = false;
      });
      await page.locator("#save-retry").click();
      await expect(notice(page)).toBeHidden();
    }
    await page.reload();
    const result = await slot(page);
    if (retry) {
      expect(result.current.cargo).toBe(3);
      expect(result.checkpoint.game).toEqual(result.current);
      expect(result.current.lastEncounter.awarded).toBe(true);
      expect(result.current.battle).toBeNull();
    } else {
      expect(await readSlot(page)).toBe(before);
      expect(result.current.battle.health).toBe(2);
      expect(result.current.cargo).toBe(0);
      await combat(page, "strike").click();
      await screen(page, "region");
      expect((await slot(page)).current.cargo).toBe(3);
    }
    await page.reload();
    expect((await slot(page)).current.cargo).toBe(3);
  });
}

for (const [type, health, light, outcome] of [
  ["strike", 4, 3, "defeat"],
  ["withdraw", 8, 1, "withdrawn"]
]) {
  test("TECH-5.0 B08 B10 провал вылазки после " + type + " сохраняет склад и теряет груз", async ({ page }) => {
    const game = forestAction("forestEnemy", { health, light, cargo: 4, metal: 9 });
    executeCommand(game, { type: "fight" });
    await openGame(page, game);
    await action(page, type).click();
    await screen(page, "camp");
    const after = await slot(page);
    expect(after.current.lastEncounter).toMatchObject({ outcome, awarded: false });
    expect([after.current.metal, after.current.cargo, after.current.battle]).toEqual([9, 0, null]);
    expect(after.current.health).toBe(type === "strike" ? 0 : 8);
    expect(after.current.light).toBe(type === "strike" ? 3 : 0);
    expect(after.checkpoint.game).toEqual(after.current);
    await page.reload();
    await screen(page, "camp");
    expect(await slot(page)).toEqual(after);
  });
}

test("TECH-5.0 B09 рана переживает F5, после отхода та же встреча начинается с полным HP", async ({ page }) => {
  await seedSlots(page, { player: legacy.midbattle });
  await page.goto("/");
  await combat(page, "flare").click();
  const injured = (await slot(page)).current;
  await page.reload();
  await expect(page.locator("#quarry-order-list li").nth(1)).toContainText("ХП 6 / 8");
  await combat(page, "withdraw").click();
  await screen(page, "region");
  const withdrawn = await slot(page);
  expect(withdrawn.current.battle).toBeNull();
  expect(withdrawn.current.point).toBe("fork");
  expect(withdrawn.current.light).toBe(injured.light - 1);
  expect(withdrawn.checkpoint.game).toEqual(withdrawn.current);
  await page.reload();
  await move(page, "fight");
  await action(page, "fight").click();
  const again = (await slot(page)).current;
  expect(again.battle.encounterId).toBe(injured.battle.encounterId);
  expect(again.battle.health).toBe(8);
  expect(again.expedition.encounters.fight.loot).toEqual(injured.expedition.encounters.fight.loot);
  expect([again.health, again.stamina, again.cargo]).toEqual([8, 3, 0]);
});

for (const [light, bridgeRestored, reason] of [
  [0, true, "Недостаточно света"],
  [3, false, "Путь для отступления закрыт"]
]) {
  test("TECH-5.0 B10 отказ отступления без записи " + reason, async ({ page }) => {
    const game = forestAction("forestEnemy", { previousPoint: "entry", light, bridgeRestored });
    executeCommand(game, { type: "fight" });
    await openGame(page, game);
    const before = await readSlot(page);
    const writes = await countSlotWrites(page);
    await expect(action(page, "withdraw")).toBeDisabled();
    await expect(action(page, "withdraw")).toContainText(reason);
    await action(page, "withdraw").dispatchEvent("click");
    expect(await writes()).toBe(0);
    expect(await readSlot(page)).toBe(before);
  });
}

test("TECH-5.0 B11 патруль приостанавливает переход, отступление и победа переживают F5", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await move(page, "entry");
  await expect(page.locator("#encounter h2")).toHaveText("Патруль у моста");
  const first = await slot(page, "developer");
  expect(first.current.battle.crossing).toBe("entry");
  expect(first.current.light).toBe(2);
  expect(first.checkpoint.game).toEqual(first.current);
  await action(page, "withdraw").click();
  await screen(page, "region");
  const withdrawn = await slot(page, "developer");
  expect(withdrawn.checkpoint.game).toEqual(withdrawn.current);
  expect([withdrawn.current.light, withdrawn.current.point]).toEqual([2, "resource"]);
  await page.reload();
  await move(page, "entry");
  expect((await slot(page, "developer")).current.battle.encounterId).toBe(first.current.battle.encounterId);
  for (const type of ["strike", "flare", "strike", "flare"]) await action(page, type).click();
  await screen(page, "region");
  const result = await slot(page, "developer");
  expect(result.current.battle).toBeNull();
  expect(result.current.lastEncounter.awarded).toBe(false);
  expect([result.current.point, result.current.light, result.current.cargo, result.current.metal]).toEqual([
    "entry",
    1,
    4,
    4
  ]);
  expect(result.checkpoint.game).toEqual(result.current);
  await page.reload();
  expect(await slot(page, "developer")).toEqual(result);
});

test("TECH-5.0 B12 дорожная стража не закрывает событие точки", async ({ page }) => {
  await openGame(page, guardAction({ light: 2 }));
  await action(page, "fightGuards").click();
  await screen(page, "combat");
  for (const type of ["strike", "flare", "strike", "flare"]) await action(page, type).click();
  await page.reload();
  await expect(action(page, "collect")).toBeEnabled();
  const { current } = await slot(page);
  expect(current.cargo).toBe(3);
  expect(current.resolved).not.toContain("resource");
});

test("TECH-5.0 B14 запуск через file:// продолжает старый бой после F5", async ({ page }) => {
  await seedSlots(page, { player: legacy.midbattle });
  await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
  await expect(page.locator("#quarry-combat")).toBeVisible();
  await combat(page, "flare").click();
  const advanced = await slot(page);
  expect(advanced.saveVersion).toBe(1);
  expect([advanced.current.health, advanced.current.stamina, advanced.current.battle.health]).toEqual([8, 3, 6]);
  await page.reload();
  await expect(page.locator("#quarry-order-list li").nth(1)).toContainText("ХП 6 / 8");
  expect(await slot(page)).toEqual(advanced);
});

test("TECH-5.0 M01 M06 B13 сброс исправного игрока создаёт новый слот, неверная версия защищена", async ({ page }) => {
  await seedSlots(page, { player: legacy.equipped, developer: JSON.stringify({ saveVersion: null }) });
  await page.goto("/");
  await menu(page).click();
  await page.locator("#mode-developer").click();
  await expect(page.locator("#mode-player")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#save-status")).toContainText(/версия сохранения некорректна/i);
  await expect(page.locator("#progress-reset")).toBeEnabled();
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#progress-reset").click();
  await screen(page, "prologue");
  expect((await slot(page)).saveVersion).toBe(1);
  expect((await slot(page)).checkpoint).toBeNull();
  expect(await readSlot(page, "developer")).toBe('{"saveVersion":null}');
});
