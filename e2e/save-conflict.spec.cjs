"use strict";

const { test, expect, action, pin, move, screen, seedSlots, readSlot } = require("./fixtures.cjs");
const legacy = require("../tests/fixtures/chronicle-legacy-saves.json");
const { PROGRESS_KEY } = require("../src/persistence/storage.js");

const notice = page => page.locator("#save-notice");
const reloadButton = page => page.getByRole("button", { name: "Загрузить актуальное прохождение" });

async function confirmReload(page, accept) {
  const pending = page.waitForEvent("dialog");
  const click = reloadButton(page).click();
  const dialog = await pending;
  const message = dialog.message();
  await (accept ? dialog.accept() : dialog.dismiss());
  await click;
  expect(message).toMatch(/несохран[её]нные действия/i);
}

test("BUG-02 shows a persistent mobile conflict and reloads only after confirmation", async ({ page: a, context }) => {
  const b = await context.newPage();
  await b.setViewportSize({ width: 390, height: 844 });
  await a.goto("/");
  await b.goto("/");
  await move(a, "fork");
  const newer = await readSlot(a);
  await action(b, "explore").click();

  await expect(notice(b)).toContainText(/другой вкладке/);
  await expect(notice(b)).toBeInViewport();
  expect(await readSlot(a)).toBe(newer);
  await confirmReload(b, false);
  await expect(pin(b, "trail")).toHaveAttribute("aria-current", "location");
  await action(b, "select", "fork").click();
  await expect(notice(b)).toBeInViewport();
  expect(await readSlot(a)).toBe(newer);

  await b.locator("#progress-button").click();
  await b.locator("#mode-developer").click();
  await b.locator("#progress-close").click();
  await expect(notice(b)).toBeHidden();
  await b.locator("#progress-button").click();
  await b.locator("#mode-player").click();
  await b.locator("#progress-close").click();
  await expect(notice(b)).toContainText(/другой вкладке/);

  const key = PROGRESS_KEY + ".player";
  await a.evaluate(name => localStorage.removeItem(name), key);
  await confirmReload(b, true);
  await expect(notice(b)).toContainText(/не удалось загрузить/i);
  await expect(pin(b, "trail")).toHaveAttribute("aria-current", "location");
  await pin(b, "trail").click();
  expect(await readSlot(a)).toBeNull();

  await a.evaluate(({ name, saved }) => localStorage.setItem(name, saved), { name: key, saved: newer });
  await confirmReload(b, true);
  await expect(pin(b, "fork")).toHaveAttribute("aria-current", "location");
  await expect(notice(b)).toBeHidden();
  await move(b, "rubble");
  await b.reload();
  await expect(pin(b, "rubble")).toHaveAttribute("aria-current", "location");
  expect(JSON.parse(await readSlot(b)).current.point).toBe("rubble");
});

test("BUG-02 shows automatic recovery and backs up the exact damaged save on the next write", async ({ page }) => {
  const original = JSON.parse(legacy.equipped);
  const damaged = JSON.stringify({ ...original, current: { ...original.current, health: -1 } });
  await seedSlots(page, { player: damaged });
  await page.goto("/");
  await screen(page, "camp");
  await expect(notice(page)).toContainText(/последней контрольной точки/);
  expect(await readSlot(page)).toBe(damaged);
  await page.locator("#village-region-exit .village-region-label").click();
  await screen(page, "location-map");
  expect(await readSlot(page, "player.corrupt-backup")).toBe(damaged);
  expect(await readSlot(page, "player.migration-backup")).toBe(damaged);
  expect(JSON.parse(await readSlot(page)).current.equipment).toBe("hook");
  await page.reload();
  await screen(page, "location-map");
  await expect(notice(page)).toBeHidden();
});

for (const [kind, warning] of [["blocked", /заблокировал/i], ["quota", /автосохранение недоступно/i]]) {
  test(`BUG-02 displays a ${kind} failure until writing succeeds`, async ({ page }) => {
    await page.addInitScript(({ kind, key }) => {
      const { getItem, setItem } = Storage.prototype;
      window.testStorageFailure = true;
      Storage.prototype.getItem = function (name) {
        if (kind === "blocked" && window.testStorageFailure && name.startsWith(key)) {
          throw new DOMException("Storage blocked", "SecurityError");
        }
        return getItem.call(this, name);
      };
      Storage.prototype.setItem = function (name, value) {
        if (kind === "quota" && window.testStorageFailure && name.startsWith(key)) {
          throw new DOMException("Storage quota reached", "QuotaExceededError");
        }
        return setItem.call(this, name, value);
      };
    }, { kind, key: PROGRESS_KEY });
    await page.goto("/");
    await action(page, "explore").click();
    await expect(notice(page)).toContainText(warning);
    await expect(notice(page)).toContainText(/в этой вкладке/);
    await page.evaluate(() => { window.testStorageFailure = false; });
    await expect(notice(page)).toBeVisible();
    await move(page, "fork");
    await expect(notice(page)).toBeHidden();
    expect(JSON.parse(await readSlot(page)).current.point).toBe("fork");
  });
}

test("TECH-5.0 M15 устаревшая вкладка не заменяет миграцию и копию другой вкладки", async ({ page: a, context }) => {
  const b = await context.newPage();
  await seedSlots(a, { player: legacy.equipped });
  await a.goto("/");
  await b.goto("/");
  await a.locator("#village-region-exit .village-region-label").click();
  await screen(a, "location-map");
  const saved = await readSlot(a);
  await b.locator("#village-region-exit .village-region-label").click();
  await expect(notice(b)).toContainText(/другой вкладке/);
  expect(await readSlot(b)).toBe(saved);
  expect(await readSlot(b, "player.migration-backup")).toBe(legacy.equipped);
  await confirmReload(b, false);
  await expect(notice(b)).toBeVisible();
  await b.evaluate(key => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (name) {
      if (name === key && window.blockRead) throw new Error("Read failed");
      return get.call(this, name);
    };
    window.blockRead = true;
  }, PROGRESS_KEY + ".player");
  await confirmReload(b, true);
  await expect(notice(b)).toContainText(/не удалось загрузить/i);
  await b.evaluate(() => { window.blockRead = false; });
  await confirmReload(b, true);
  await expect(notice(b)).toBeHidden();
  expect(await readSlot(a)).toBe(saved);
  expect(await readSlot(b, "player.migration-backup")).toBe(legacy.equipped);
});
