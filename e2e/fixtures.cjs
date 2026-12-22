"use strict";

const { test: base, expect } = require("@playwright/test");
const { PROGRESS_KEY } = require("../src/persistence/storage.js");

const test = base.extend({
  browserErrors: [async ({ context }, use) => {
    const errors = [];
    const watch = page => page.on("pageerror", error => errors.push(error.message));
    context.pages().forEach(watch);
    context.on("page", watch);
    context.on("response", response => {
      if (response.request().resourceType() === "script" && response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    context.on("requestfailed", request => {
      if (request.resourceType() === "script") errors.push(`${request.failure()?.errorText} ${request.url()}`);
    });
    await use();
    expect(errors, "Ошибки браузера и загрузки скриптов").toEqual([]);
  }, { auto: true }]
});

const action = (page, type, value) => page.locator(
  `#details button[data-action="${type}"]${value === undefined ? "" : `[data-value="${value}"]`}`
);
const pin = (page, value) => page.locator(`#pins button[data-value="${value}"]`);
const hud = (page, resource) => page.locator(`#hud [data-resource="${resource}"] strong`);
const screen = (page, name) => expect(page.locator("#scene")).toHaveAttribute("data-scene", name);

async function move(page, point) {
  await action(page, "select", point).click();
  await action(page, "move", point).click();
}

async function checkpoint(page, name) {
  await page.locator("#progress-button").click();
  await page.locator("#mode-developer").click();
  await page.locator("#checkpoint-select").selectOption(name);
  await page.locator("#checkpoint-load").click();
}

function seedSlots(page, records) {
  const entries = Object.entries(records).map(([key, value]) => [PROGRESS_KEY + "." + key, value]);
  return page.addInitScript(items => {
    if (sessionStorage.getItem("chronicle-test-seeded")) return;
    for (const [key, value] of items) localStorage.setItem(key, value);
    sessionStorage.setItem("chronicle-test-seeded", "1");
  }, entries);
}

const readSlot = (page, slot = "player") => page.evaluate(key => localStorage.getItem(key), PROGRESS_KEY + "." + slot);

async function countSlotWrites(page) {
  await page.evaluate(key => {
    const setItem = Storage.prototype.setItem;
    window.testSlotWrites = 0;
    Storage.prototype.setItem = function (name, value) {
      if (name === key + ".player" || name === key + ".developer") window.testSlotWrites++;
      return setItem.call(this, name, value);
    };
  }, PROGRESS_KEY);
  return () => page.evaluate(() => window.testSlotWrites);
}

module.exports = { test, expect, action, pin, hud, screen, move, checkpoint, seedSlots, readSlot, countSlotWrites };
