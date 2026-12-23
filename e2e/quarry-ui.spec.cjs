"use strict";

const { test, expect, action, checkpoint, move, readSlot, seedSlots } = require("./fixtures.cjs");
const { PROGRESS_KEY } = require("../src/persistence/storage.js");
const legacy = require("../tests/fixtures/chronicle-legacy-saves.json");

const battle = page => page.locator("#quarry-combat");
const command = (page, name) => battle(page).locator(`button[data-action="${name}"]`);
const step = page => command(page, "quarryStep").and(page.locator('[data-value="floor:4,5"]'));
const legendAndControls = ".quarry-terrain span, .quarry-meter, #quarry-actions button, .quarry-skip, .quarry-secondary button";

async function openBattle(page) {
  await page.goto("/");
  await checkpoint(page, "quarryFight");
  await action(page, "fight").click();
  await expect(battle(page)).toBeVisible();
}

async function expectMeters(page, stamina, enemyHealth) {
  await expect(battle(page).getByRole("meter", { name: "ХП" })).toHaveAttribute("aria-valuenow", "8");
  await expect(battle(page).getByRole("meter", { name: "Запас сил" })).toHaveAttribute("aria-valuenow", String(stamina));
  await expect(page.locator("#quarry-order-list li").nth(1)).toHaveAttribute("title",
    new RegExp(`ХП ${enemyHealth} / 8`));
}

async function stableFrame(page) {
  await expect(battle(page)).not.toHaveAttribute("aria-busy", "true");
  await page.mouse.move(0, 0);
  await battle(page).evaluate(async screen => {
    await document.fonts.ready;
    const selectors = [
      [".quarry-order", "::before"], [".quarry-character", "::before"],
      [".quarry-order", "::after"], [".quarry-character", "::after"],
      ["#quarry-actions", "::before"], ["#quarry-actions .quarry-rivets-top", "::before"],
      [".quarry-map", null], [".quarry-art", null]
    ];
    const urls = new Set();
    for (const [selector, pseudo] of selectors) {
      const background = getComputedStyle(screen.querySelector(selector), pseudo).backgroundImage;
      for (const [, url] of background.matchAll(/url\("([^"]+)"\)/g)) urls.add(url);
    }
    const backgrounds = [...urls].map(url => Object.assign(new Image(), { src: url }));
    await Promise.all([...screen.querySelectorAll("img"), ...backgrounds].map(image => image.decode()));
  });
}

function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function expectClearOf(locator, controls) {
  await expect(locator).toBeVisible();
  const overlay = await locator.boundingBox();
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    expect(box, "Контроль должен иметь видимые границы").not.toBeNull();
    expect(overlaps(overlay, box), (await control.textContent()).trim()).toBe(false);
  }
}

test("UI-01 applies the restored materials, clipped frames and active portrait", async ({ page }) => {
  await openBattle(page);
  await stableFrame(page);
  const assets = await battle(page).evaluate(screen => {
    const background = (selector, pseudo) => getComputedStyle(screen.querySelector(selector), pseudo).backgroundImage;
    const imports = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules])
      .filter(rule => rule.type === CSSRule.IMPORT_RULE).map(rule => rule.styleSheet?.href);
    return {
      imports,
      order: background(".quarry-order", "::before"),
      hero: background(".quarry-character", "::before"),
      actions: background("#quarry-actions", "::before"),
      rails: [".quarry-order", ".quarry-character", "#quarry-actions", ".quarry-skip"]
        .map(selector => background(selector)),
      carvings: [background(".quarry-order", "::after"), background(".quarry-character", "::after")],
      rivets: [...screen.querySelectorAll(".quarry-rivets")].map(el => getComputedStyle(el, "::after").backgroundImage),
      arena: background(".quarry-map"),
      icons: [...screen.querySelectorAll(".quarry-art")].map(icon => getComputedStyle(icon).backgroundImage),
      figures: [...screen.querySelectorAll("img")].map(img => img.complete && img.naturalWidth > 0 && img.currentSrc)
    };
  });
  expect(assets.imports).toEqual(expect.arrayContaining([expect.stringContaining("/src/combat/combat.css")]));
  for (const material of [assets.order, assets.hero, assets.actions, ...assets.rails]) {
    expect(material).toContain("/assets/interface/oak-grain.jpg");
  }
  for (const carving of assets.carvings) {
    expect(carving).toContain("/assets/interface/iron-carving-left.png");
    expect(carving).toContain("/assets/interface/iron-carving-right.png");
  }
  expect(assets.rivets).toHaveLength(7);
  for (const rivet of assets.rivets) expect(rivet).toContain("/assets/interface/iron-corner.png");
  expect(assets.arena).toContain("/assets/quarry-combat/arena.png");
  expect(assets.icons).toHaveLength(6);
  for (const icon of assets.icons) expect(icon).toContain("/assets/quarry-combat/hud-art.png");
  expect(assets.figures).toEqual([
    expect.stringContaining("/assets/quarry-combat/animations/hero.png"),
    expect.stringContaining("/assets/quarry-combat/animations/guard.png")
  ]);
  const queue = battle(page).locator(".quarry-order-card");
  await expect(queue).toHaveCount(2);
  await expect(queue.locator(".quarry-art").first()).toBeVisible();
  await expect(queue.locator(".quarry-art").last()).toBeVisible();
  const current = queue.and(page.locator('[aria-current="step"]'));
  await expect(current).toHaveCount(1);
  expect(await current.evaluate(el => getComputedStyle(el, "::after").boxShadow)).toContain("inset");
  await expect(page.locator(".quarry-enemy-health i")).toBeVisible();
  for (const selector of [".quarry-order", ".quarry-character", "#quarry-actions", ".quarry-action"]) {
    await expect(battle(page).locator(selector).first()).toHaveCSS("clip-path", /^polygon\(/);
  }
  const flare = command(page, "flare");
  const face = () => flare.evaluate(el => getComputedStyle(el, "::before").backgroundImage);
  const idle = await face();
  expect(await command(page, "strike").evaluate(el => getComputedStyle(el, "::before").backgroundImage))
    .not.toBe(idle);
  await flare.hover();
  expect(await face()).not.toBe(idle);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await flare.focus();
  await expect(flare).toBeFocused();
  expect(await flare.evaluate(el => el.matches(":focus-visible"))).toBe(true);
  expect(await face()).not.toBe(idle);
});

for (const viewport of [{ width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`UI-01 panels and build labels fit at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openBattle(page);

    const screen = battle(page);
    const { width, scrollWidth } = await screen.evaluate(el => ({
      width: document.documentElement.clientWidth,
      scrollWidth: Math.max(document.documentElement.scrollWidth, el.scrollWidth)
    }));
    expect(scrollWidth).toBeLessThanOrEqual(width);
    const [turn, order, skip, arena, hero, profile, meters, terrain, actions] = await Promise.all([
      ".quarry-turn", ".quarry-order", ".quarry-skip", ".quarry-arena", ".quarry-character", ".quarry-profile",
      ".quarry-meters", ".quarry-terrain", "#quarry-actions"
    ].map(selector => screen.locator(selector).boundingBox()));
    expect(Math.abs(turn.x + turn.width / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(skip.width).toBeLessThan(order.width);
    expect(Math.abs(skip.x + skip.width / 2 - order.x - order.width / 2)).toBeLessThanOrEqual(1);
    expect(skip.y).toBeLessThan(order.y + order.height);
    expect(profile.y + profile.height).toBeLessThan(meters.y);
    expect(terrain.x).toBeGreaterThanOrEqual(meters.x + meters.width);
    expect(terrain.y).toBeGreaterThan(profile.y + profile.height);
    for (const line of await screen.locator(".quarry-terrain span").all()) {
      await expect(line).toBeVisible();
      expect(await line.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const bounds = await line.boundingBox();
      expect(bounds.x).toBeGreaterThan(terrain.x);
      expect(bounds.x + bounds.width).toBeLessThan(terrain.x + terrain.width);
    }
    if (viewport.width < 620) {
      expect(turn.y + turn.height).toBeLessThanOrEqual(arena.y + 1);
      expect(arena.y + arena.height).toBeLessThanOrEqual(hero.y + 1);
      expect(actions.y - hero.y - hero.height).toBeGreaterThanOrEqual(6);
    } else {
      expect(hero.x + hero.width).toBeLessThan(actions.x);
      expect(Math.abs(actions.x + actions.width / 2 - width / 2)).toBeLessThanOrEqual(1);
      expect(Math.abs(hero.y + hero.height - actions.y - actions.height)).toBeLessThanOrEqual(1);
    }

    const badge = page.locator(".chronicle-build");
    await expectClearOf(badge, screen.locator(legendAndControls));
    await badge.evaluate(el => { el.textContent = "PORTABLE · v0.64.0 · 56369d7"; });
    await badge.scrollIntoViewIfNeeded();
    await expect(badge).toBeInViewport();
    await expectClearOf(badge, screen.locator(legendAndControls));
    await step(page).click();
    await expect(step(page)).toHaveAttribute("data-tile", "hero");
    await command(page, "flare").click();
    await expectMeters(page, 3, 6);
  });
}

test("UI-01 a failed save keeps its notice and the keyboard skip usable", async ({ page }) => {
  const saved = JSON.parse(legacy.midbattle);
  Object.assign(saved.current, { hookCrafted: true, equipment: "oil" });
  await seedSlots(page, { player: JSON.stringify(saved) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(battle(page)).toBeVisible();
  await expect(command(page, "oil")).toBeVisible();
  await command(page, "oil").click();
  await expect(command(page, "oil")).toBeDisabled();
  await page.evaluate(key => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException("Test storage quota", "QuotaExceededError");
      return setItem.call(this, name, value);
    };
  }, PROGRESS_KEY + ".player");
  await command(page, "flare").click();
  const notice = page.locator("#save-notice");
  await expect(notice).toContainText(/автосохранение недоступно/i);
  await expectClearOf(notice, battle(page).locator(legendAndControls));
  await expectClearOf(page.locator(".chronicle-build"), battle(page).locator(legendAndControls));

  const skip = command(page, "quarrySkip");
  await page.keyboard.press("Tab");
  await skip.focus();
  await expect(skip).toBeFocused();
  expect(await skip.evaluate(el => el.matches(":focus-visible"))).toBe(true);
  const result = battle(page).locator(".quarry-result");
  const previous = await result.textContent();
  await page.keyboard.press("Enter");
  await expect(result).not.toHaveText(previous);
  await expect(notice).toBeVisible();
});

test("UI-01 a bridge patrol still uses the regular opponent card", async ({ page }) => {
  await page.goto("/");
  await checkpoint(page, "patrol");
  await move(page, "entry");
  await expect(battle(page)).toBeHidden();
  await expect(page.locator("#encounter")).toBeVisible();
  await expect(page.locator("#encounter h2")).toHaveText("Патруль у моста");
});

test.describe("UI-01 visual baselines", () => {
  test.skip(process.env.CHRONICLE_QUARRY_VISUALS !== "1", "Эталоны включаются после визуальной приёмки UI-01");
  test.use({ deviceScaleFactor: 1, locale: "ru-RU", reducedMotion: "reduce" });
  const initial = [
    ["turn", ".quarry-turn"],
    ["character", ".quarry-character"],
    ["actions-disabled", "#quarry-actions"]
  ];

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const size = `${viewport.width}x${viewport.height}`;
    // Chromium can vary a few antialiased pixels on the mobile panels' clipped edges.
    const options = { animations: "disabled", threshold: 0.1, maxDiffPixels: viewport.width === 390 ? 8 : 0 };
    for (const [name, selector] of initial) {
      test(`UI-01 ${name} ${size}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await openBattle(page);
        await expectMeters(page, 5, 8);
        await expect(page.locator('#quarry-order-list [aria-current="step"]')).toHaveCount(1);
        await expect(command(page, "strike")).toBeDisabled();
        await expect(command(page, "flare")).toBeEnabled();
        await expect(command(page, "recoverStamina")).toBeEnabled();
        await stableFrame(page);
        await expect(battle(page).locator(selector)).toHaveScreenshot(`quarry-${name}-${size}.png`, options);
      });
    }

    test(`UI-01 actions-enabled ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openBattle(page);
      await step(page).click();
      await page.reload();
      await expect(battle(page)).toBeVisible();
      await expect(step(page)).toHaveAttribute("data-tile", "hero");
      expect(JSON.parse(await readSlot(page, "developer")).current.battle.heroHex).toBe("floor:4,5");
      await expect(command(page, "strike")).toBeDisabled();
      await command(page, "flare").click();
      await expectMeters(page, 3, 6);
      await expect(command(page, "strike")).toBeEnabled();
      await stableFrame(page);
      await expect(battle(page).locator("#quarry-actions")).toHaveScreenshot(`quarry-actions-enabled-${size}.png`, options);
    });
  }
});
