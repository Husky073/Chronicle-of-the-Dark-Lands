"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { executeCommand } = require("../src/core/commands.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { snapshotGame, restoreGame } = require("../src/persistence/save.js");
const { forestAction, guardAction } = require("./fixtures/expedition-actions.cjs");
const { createGameState } = require("../src/core/state.js");
const {
  explorePoint, startFight, pendingExpeditionEvent, acknowledgeExpeditionEvent, resolveCache, hideFromGuards, bribeGuards
} = require("../src/expedition/events.js");
const { startExpedition, fightTurn, finishExpedition } = require("../src/expedition/expedition.js");
const { collect, takeCrate, leaveCrate } = require("../src/expedition/loot.js");
const { moveTo, routeToExit, links, useOil } = require("../src/expedition/movement.js");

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
  startExpedition(game, rolls(0.1, 0, 0, 0.2));
  moveTo(game, "fork");
  explorePoint(game);
  assert.equal(pendingExpeditionEvent(game), "cache");
  resolveCache(game, true, rolls());
  assert.equal(game.light, 4);
  assert.equal(acknowledgeExpeditionEvent(game), true);
  moveTo(game, "entry");
  assert.equal(game.point, "fork");
  resolveCache(game, true, rolls());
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

test("TECH-5.0 B02 B03 тайник фиксируется при генерации и не меняется при осмотре или обыске", () => {
  for (const [roll, cargo, health] of [[0.59, 3, 8], [0.6, 0, 6], [0.85, 0, 8]]) {
    const game = forestRun();
    let draws = 0;
    const random = rolls(0.1, 0, 0, roll);
    startExpedition(game, () => {
      draws++;
      return random();
    });
    assert.equal(draws, 4);
    assert.equal(game.cargo, 0);
    moveTo(game, "fork");
    explorePoint(game);
    acknowledgeExpeditionEvent(game);
    resolveCache(game, true, rolls());
    assert.deepEqual([game.cargo, game.health, game.light], [cargo, health, 3]);
    assert.equal(resolveCache(game, true, rolls()), false);
  }
});

test("TECH-5.0 B10 нельзя отступить по заблокированному мосту или при нехватке света", () => {
  const { withdraw } = require("../src/expedition/expedition.js");
  for (const [bridgeRestored, light] of [[false, 3], [true, 0]]) {
    const game = forestRun();
    game.bridgeRestored = true;
    startExpedition(game, rolls(0.8, 0, 0));
    moveTo(game, "resource");
    explorePoint(game);
    startFight(game);
    fightTurn(game, "strike");
    Object.assign(game, { bridgeRestored, light });
    const before = snapshotGame(game);
    assert.equal(withdraw(game, rolls()), false);
    assert.deepEqual(snapshotGame(game), before);
  }
});

test("TECH-5.0 B06 B14 повтор результата боя не начисляет груз, вторая встреча оплачивается отдельно", () => {
  const { advanceBattle } = require("../src/combat/battle.js");
  const { applyBattleResult } = require("../src/expedition/expedition.js");
  const game = forestRun();
  startExpedition(game, rolls(0.8, 0, 0));
  game.expedition.events.fight = "forestEnemy";
  const { prepareEncounters } = require("../src/expedition/encounters.js");
  prepareEncounters(game.expedition, rolls());
  moveTo(game, "fork");
  moveTo(game, "resource");
  explorePoint(game);
  startFight(game);
  game.battle.health = 3;
  const won = advanceBattle(game, "strike");
  applyBattleResult(game, won, rolls());
  assert.equal(game.cargo, 3);
  const saved = snapshotGame(game);
  assert.equal(applyBattleResult(game, won, rolls()), false);
  assert.deepEqual(snapshotGame(game), saved);
  const loaded = restoreGame(saved);
  assert.equal(applyBattleResult(loaded, won, rolls()), false);
  assert.deepEqual(snapshotGame(loaded), saved);
  moveTo(loaded, "fight");
  explorePoint(loaded);
  startFight(loaded);
  assert.notEqual(loaded.battle.encounterId, won.battle.encounterId);
  loaded.battle.health = 3;
  fightTurn(loaded, "strike");
  assert.equal(loaded.cargo, 6);
});

test("TECH-5.0 B03 проверка цены, пропуска, трёх исходов и смертельной ловушки", () => {
  for (const [roll, hp, cargo, health, view] of [
    [0.2, 8, 3, 8, "region"], [0.7, 8, 0, 6, "region"], [0.95, 8, 0, 8, "region"], [0.7, 1, 0, 0, "camp"]
  ]) {
    const game = forestAction("cache", { light: 2, health: hp, metal: 5 }, rolls(roll));
    acknowledgeExpeditionEvent(game);
    const loaded = restoreGame(snapshotGame(game));
    assert.equal(executeCommand(loaded, { type: "searchCache" }).ok, true);
    assert.deepEqual([loaded.light, loaded.cargo, loaded.health, loaded.view, loaded.metal], [1, cargo, health, view, 5]);
    assert.equal(loaded.lastEncounter.outcome, "searched");
    assert.equal(loaded.lastEncounter.awarded, cargo > 0);
    const result = snapshotGame(loaded);
    assert.equal(executeCommand(loaded, { type: "searchCache" }).ok, false);
    assert.deepEqual(snapshotGame(loaded), result);
  }
  const game = forestAction("cache", { light: 1 }, rolls(0.2));
  acknowledgeExpeditionEvent(game);
  const before = snapshotGame(game);
  assert.equal(executeCommand(game, { type: "searchCache" }).ok, false);
  assert.deepEqual(snapshotGame(game), before);
  assert.equal(executeCommand(game, { type: "skipCache" }).ok, true);
  assert.deepEqual([game.light, game.cargo, game.lastEncounter.outcome], [1, 0, "skipped"]);
  assert.equal(executeCommand(game, { type: "searchCache" }).ok, false);
});

test("TECH-5.0 B11 патруль сохраняет ID после отхода и списывает свет только при победе", () => {
  const game = makeDeveloperCheckpoint("patrol");
  moveTo(game, "entry");
  const id = game.battle.encounterId;
  assert.equal(game.light, 2);
  fightTurn(game, "strike");
  assert.equal(game.battle.health, 7);
  assert.equal(executeCommand(game, { type: "withdraw" }).ok, true);
  assert.deepEqual([game.point, game.light, game.cargo, game.metal], ["resource", 2, 4, 4]);
  const loaded = restoreGame(snapshotGame(game));
  assert.equal(loaded.resolved.has("bridgePatrol"), false);
  assert.equal(loaded.lastEncounter.outcome, "withdrawn");
  moveTo(loaded, "entry");
  assert.equal(loaded.battle.encounterId, id);
  assert.equal(loaded.battle.health, 8);
  assert.equal(loaded.stamina, 5);
  for (const command of ["strike", "strike", "strike", "strike"]) assert.notEqual(fightTurn(loaded, command), false);
  assert.deepEqual([loaded.point, loaded.light, loaded.cargo, loaded.metal], ["entry", 1, 4, 4]);
  assert.equal(loaded.lastEncounter.awarded, false);
  assert.equal(loaded.lastEncounter.outcome, "victory");
  assert.equal(loaded.resolved.has("bridgePatrol"), true);
});

test("TECH-5.0 B11 сброс ящика прекращает бой с патрулём только без другого груза", () => {
  for (const cargo of [0, 1]) {
    const game = makeDeveloperCheckpoint("patrol");
    Object.assign(game, { crateLocation: "carried", cargo });
    moveTo(game, "entry");
    const id = game.battle.encounterId;
    leaveCrate(game);
    assert.equal(Boolean(game.battle), cargo > 0);
    assert.equal(game.crateLocation, "resource");
    assert.equal(game.light, 2);
    assert.equal(game.resolved.has("bridgePatrol"), false);
    if (!cargo) {
      takeCrate(game);
      assert.equal(game.expedition.encounters.bridgePatrol.encounterId, id);
    }
  }
});

test("TECH-5.0 B12 победа над дорожной стражей оставляет событие, обход учитывает последний свет", () => {
  const game = guardAction({ light: 2 });
  assert.equal(executeCommand(game, { type: "fightGuards" }).ok, true);
  for (const type of ["strike", "flare", "strike", "flare"]) assert.equal(executeCommand(game, { type }).ok, true);
  assert.equal(game.cargo, 3);
  assert.equal(game.resolved.has(game.point), false);
  assert.equal(executeCommand(game, { type: "collect" }).ok, true);
  assert.equal(game.cargo, 5);
  for (const [point, light, allowed] of [["resource", 1, false], ["resource", 2, true], ["entry", 1, true]]) {
    const guards = guardAction({ point, selected: point, light });
    assert.equal(executeCommand(guards, { type: "fightGuards" }).ok, true);
    const before = snapshotGame(guards);
    assert.equal(executeCommand(guards, { type: "withdraw" }).ok, allowed);
    if (!allowed) assert.deepEqual(snapshotGame(guards), before);
    else {
      assert.equal(guards.light, light - 1);
      assert.equal(guards.cargo, 0);
      assert.equal(guards.lastEncounter.outcome, "bypassed");
      assert.equal(executeCommand(guards, { type: "fightGuards" }).ok, false);
      assert.equal(restoreGame(snapshotGame(guards)).battle, null);
    }
  }
});

test("TECH-5.0 B12 амулет доступен отдельным действием только в событии amulet", () => {
  for (const type of ["amulet", "quarryEnemy"]) {
    const game = makeDeveloperCheckpoint("quarryFight");
    if (type === "quarryEnemy") {
      game.expedition.events.fight = type;
      delete game.expedition.encounters.fight;
      const { prepareEncounters } = require("../src/expedition/encounters.js");
      prepareEncounters(game.expedition, rolls());
    }
    startFight(game);
    game.battle.health = 1;
    fightTurn(game, "flare");
    assert.equal(game.cargo, 3);
    assert.equal(game.amulet, null);
    assert.equal(executeCommand(game, { type: "takeAmulet" }).ok, type === "amulet");
    assert.equal(game.amulet, type === "amulet" ? "carried" : null);
    assert.equal(executeCommand(game, { type: "takeAmulet" }).ok, false);
  }
});
