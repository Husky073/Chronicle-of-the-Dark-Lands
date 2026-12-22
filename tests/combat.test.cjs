"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createContext, runInContext } = require("node:vm");

function loadCombat(flareRange) {
  const context = createContext();
  for (const file of [
    "src/core/state.js", "src/combat/quarry-board.js", "src/combat/rules.js", "src/combat/battle.js", "src/combat/view.js"
  ]) {
    let source = readFileSync(path.join(__dirname, "..", file), "utf8");
    if (file === "src/combat/rules.js" && flareRange !== undefined) {
      assert.match(source, /const FLARE_RANGE = \d+;/);
      source = source.replace(/const FLARE_RANGE = \d+;/, `const FLARE_RANGE = ${flareRange};`);
    }
    runInContext(source, context, { filename: file });
  }
  return runInContext(`({
    createGameState, beginBattle, advanceBattle, resolveCombatTurn, renderQuarryCombat, quarryThreat
  })`, context);
}

function quarryBattle(combat, enemyHex, stamina = 6) {
  const game = { ...combat.createGameState(), view: "region", region: "quarry", stamina };
  assert.equal(combat.beginBattle(game, { name: "Страж", intent: "attack" }), true);
  game.battle.enemyHex = enemyHex;
  return game;
}

function actionButton(combat, game, action) {
  const elements = Object.fromEntries([
    "quarry-hero", "quarry-guard", "quarry-hexes", "quarry-hero-ring", "quarry-swing",
    "quarry-order-list", "quarry-meters", "quarry-actions", "quarry-status"
  ].map(id => [id, { style: {}, dataset: {}, querySelector: () => ({}) }]));
  combat.renderQuarryCombat(elements, game, { guardDetour: {}, oilAction: "" });
  const button = elements["quarry-actions"].innerHTML.match(new RegExp(`<button[^>]+data-action="${action}"[^>]*>`));
  assert.ok(button, `Missing button for ${action}`);
  return button[0];
}

test("one flare range determines the actual hit, button availability, and rendered hint", () => {
  const standard = loadCombat();
  const shorter = loadCombat(2);
  const inRange = quarryBattle(standard, "floor:1,6");
  const outOfRange = quarryBattle(shorter, "floor:1,6");

  const standardButton = actionButton(standard, inRange, "flare");
  assert.doesNotMatch(standardButton, / disabled/);
  assert.match(standardButton, /Дальность 3 кл\./);
  const shorterButton = actionButton(shorter, outOfRange, "flare");
  assert.match(shorterButton, / disabled/);
  assert.match(shorterButton, /дальность — 2 кл\./);
  assert.deepEqual([...standard.quarryThreat(inRange.battle)], [...shorter.quarryThreat(outOfRange.battle)]);

  assert.equal(standard.resolveCombatTurn(inRange, "flare").outcome, "continue");
  assert.equal(inRange.battle.health, 4);
  assert.equal(inRange.stamina, 4);
  assert.equal(shorter.resolveCombatTurn(outOfRange, "flare"), undefined);
  assert.equal(outOfRange.battle.health, 8);
  assert.equal(outOfRange.stamina, 6);
});

test("the rendered buttons and turn agree on sword reach and available stamina", () => {
  const combat = loadCombat();
  const distant = quarryBattle(combat, "floor:2,6");
  const adjacent = quarryBattle(combat, "floor:3,6", 1);

  assert.match(actionButton(combat, distant, "strike"), /Подойдите вплотную[^>]* disabled/);
  assert.equal(combat.resolveCombatTurn(distant, "strike"), undefined);
  assert.match(actionButton(combat, adjacent, "flare"), / disabled/);
  assert.equal(combat.resolveCombatTurn(adjacent, "flare"), undefined);
  assert.doesNotMatch(actionButton(combat, adjacent, "strike"), / disabled/);
  assert.equal(combat.resolveCombatTurn(adjacent, "strike").outcome, "continue");
  assert.equal(adjacent.stamina, 0);
  assert.equal(adjacent.battle.health, 5);
});

test("terminal battle results close the battle and preserve its encounter data for the caller", () => {
  const combat = loadCombat();
  const victory = { ...combat.createGameState(), view: "region" };
  const defeat = { ...combat.createGameState(), view: "region", health: 4 };
  const encounter = { name: "Патруль у моста", intent: "attack", crossing: "entry" };
  assert.equal(combat.beginBattle(victory, encounter), true);
  assert.equal(combat.beginBattle(victory, { name: "Другой противник", intent: "guard" }), false);
  assert.equal(combat.beginBattle(defeat, { name: "Страж", intent: "attack", roadGuards: true }), true);
  victory.battle.health = 3;

  const won = combat.advanceBattle(victory, "strike");
  assert.equal(won.outcome, "victory");
  assert.equal(won.battle.crossing, "entry");
  assert.equal(won.battle.swordStrikes, 1);
  assert.equal(victory.battle, null);
  assert.equal(victory.cargo, 0);
  assert.equal(victory.view, "region");

  const lost = combat.advanceBattle(defeat, "strike");
  assert.equal(lost.outcome, "defeat");
  assert.equal(lost.battle.roadGuards, true);
  assert.equal(defeat.battle, null);
  assert.equal(defeat.health, 0);
  assert.equal(defeat.view, "region");
});
