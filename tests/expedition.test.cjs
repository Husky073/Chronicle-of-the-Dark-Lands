"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createContext, runInContext } = require("node:vm");

const context = createContext();
for (const file of [
  "src/core/state.js", "src/map/data.js", "src/map/routes.js", "src/settlements/model.js",
  "src/combat/quarry-board.js", "src/combat/rules.js", "src/combat/battle.js", "src/expedition/expedition.js",
  "src/expedition/movement.js", "src/expedition/events.js", "src/expedition/loot.js"
]) {
  runInContext(readFileSync(path.join(__dirname, "..", file), "utf8"), context, { filename: file });
}
const {
  createGameState, startExpedition, moveTo, explorePoint, collect, routeToExit, startFight, fightTurn,
  finishExpedition, pendingExpeditionEvent, acknowledgeExpeditionEvent, resolveCache, hideFromGuards,
  bribeGuards, takeCrate, leaveCrate, links, useOil
} = runInContext(`({
  createGameState, startExpedition, moveTo, explorePoint, collect, routeToExit, startFight, fightTurn,
  finishExpedition, pendingExpeditionEvent, acknowledgeExpeditionEvent, resolveCache, hideFromGuards,
  bribeGuards, takeCrate, leaveCrate, links, useOil
})`, context);

function forestRun() {
  return { ...createGameState(), view: "location-map", selected: "forest" };
}

function rolls(...values) {
  return () => {
    assert.ok(values.length, "Unexpected random draw");
    return values.shift();
  };
}

test("a forest expedition collects metal, wins a battle, and delivers the loot", () => {
  const game = forestRun();
  startExpedition(game, rolls(0.8, 0.3, 0));
  assert.equal(game.point, "entry");
  moveTo(game, "warehouse");
  assert.equal(game.point, "entry");
  assert.equal(game.light, 5);

  moveTo(game, "fork");
  explorePoint(game);
  startFight(game);
  assert.equal(game.battle.name, "Лесной зверь");
  fightTurn(game, "strike");
  fightTurn(game, "strike");
  fightTurn(game, "flare");
  assert.equal(game.battle, null);
  assert.equal(game.health, 4);
  assert.equal(game.cargo, 3);

  moveTo(game, "resource");
  explorePoint(game);
  collect(game);
  collect(game);
  assert.equal(game.cargo, 5);
  assert.equal(game.metal, 0);
  assert.equal(routeToExit(game).light, 2);
  moveTo(game, "fork");
  moveTo(game, "entry");
  assert.equal(game.light, 0);
  finishExpedition(game);
  assert.equal(game.view, "camp");
  assert.equal(game.metal, 5);
  assert.equal(game.recovered, true);
  assert.equal(game.cargo, 0);
  assert.equal(game.expedition, null);
});

test("losing a battle returns the player to camp and forfeits only expedition loot", () => {
  const game = forestRun();
  game.health = 4;
  game.metal = 8;
  startExpedition(game, rolls(0.8, 0, 0));

  moveTo(game, "fork");
  explorePoint(game);
  collect(game);
  assert.equal(game.cargo, 2);
  moveTo(game, "resource");
  explorePoint(game);
  startFight(game);
  fightTurn(game, "strike");

  assert.equal(game.view, "camp");
  assert.equal(game.health, 0);
  assert.equal(game.metal, 8);
  assert.equal(game.cargo, 0);
  assert.equal(game.battle, null);
  assert.equal(game.expedition, null);
  assert.match(game.lastResult, /Добыча вылазки потеряна/);
});

test("running out of light in the prologue gives the caller a fresh run", () => {
  const game = createGameState();
  game.light = 1;
  const result = moveTo(game, "fork");
  assert.equal(game.light, 0);
  assert.equal(result.nextRun.view, "prologue");
  assert.equal(result.nextRun.point, "trail");
  assert.equal(result.nextRun.light, 5);
  assert.match(result.nextRun.lastResult, /Фонарь погас вдали от выхода/);
});

test("a cache requires acknowledgement before search and blocks movement until resolved", () => {
  const game = forestRun();
  startExpedition(game, rolls(0.1, 0, 0));
  moveTo(game, "fork");
  explorePoint(game);
  assert.equal(pendingExpeditionEvent(game), "cache");
  resolveCache(game, true, rolls());
  assert.equal(game.light, 4);
  assert.equal(acknowledgeExpeditionEvent(game), true);
  moveTo(game, "entry");
  assert.equal(game.point, "fork");
  resolveCache(game, true, rolls(0.2));
  assert.equal(game.cargo, 3);
  assert.equal(game.light, 3);
  moveTo(game, "entry");
  finishExpedition(game);
  assert.equal(game.metal, 3);
});

test("guards on the way back can notice the player and accept a bribe", () => {
  const game = forestRun();
  game.metal = 2;
  startExpedition(game, rolls(0.8, 0, 0));
  moveTo(game, "fork");
  moveTo(game, "fight");
  moveTo(game, "fork", "", rolls(0.1));
  assert.equal(pendingExpeditionEvent(game), "approaching");
  acknowledgeExpeditionEvent(game);
  hideFromGuards(game, rolls(0.9));
  assert.equal(pendingExpeditionEvent(game), "noticed");
  acknowledgeExpeditionEvent(game);
  bribeGuards(game);
  assert.equal(game.metal, 0);
  assert.equal(game.expedition.guards, null);
  moveTo(game, "entry");
  finishExpedition(game);
  assert.equal(game.view, "camp");
});

test("a carried crate changes route cost, can be set down, and can be delivered", () => {
  const game = forestRun();
  Object.assign(game, { bridgeRestored: true, equipment: "oil", light: 7, maxLight: 7 });
  startExpedition(game, rolls(0.8, 0, 0));
  moveTo(game, "resource");
  moveTo(game, "warehouse");
  explorePoint(game);
  takeCrate(game);
  assert.equal(game.crateLocation, "carried");
  assert.equal(links(game, "warehouse")[0].light, 2);
  leaveCrate(game);
  assert.equal(game.crateLocation, "warehouse");
  assert.equal(links(game, "warehouse")[0].light, 1);
  takeCrate(game);
  useOil(game);
  assert.equal(routeToExit(game).light, 4);
  moveTo(game, "resource");
  moveTo(game, "entry");
  finishExpedition(game);
  assert.equal(game.metal, 4);
  assert.equal(game.crateDelivered, true);
  assert.equal(game.crateLocation, null);
});

test("winning a patrol battle completes the pending bridge crossing and charges its light cost", () => {
  const game = forestRun();
  Object.assign(game, { bridgeRestored: true, crateDelivered: true });
  startExpedition(game, rolls(0.8, 0.3, 0));
  moveTo(game, "resource");
  explorePoint(game);
  collect(game);
  const lightBeforeCrossing = game.light;

  moveTo(game, "entry");
  assert.equal(game.point, "resource");
  assert.equal(game.light, lightBeforeCrossing);
  assert.equal(game.battle.crossing, "entry");
  for (const action of ["strike", "flare", "strike", "flare"]) fightTurn(game, action);

  assert.equal(game.battle, null);
  assert.equal(game.point, "entry");
  assert.equal(game.light, lightBeforeCrossing - 1);
  assert.equal(game.cargo, 2);
  assert.match(game.lastResult, /Патруль побеждён/);
  finishExpedition(game);
  assert.equal(game.metal, 2);
});
