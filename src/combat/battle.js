(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { QUARRY_HEX_BY_ID, QUARRY_START } = require("./quarry-board.js");
  const { isQuarryBattle, ENEMY_HEALTH, resolveCombatTurn } = require("./rules.js");

  function savedQuarryHex(id) {
    // Older battles stored numeric positions on a five-by-five board.
    if (!Number.isInteger(id) || id < 0 || id >= 25 || id === 0 || id === 5) return id;
    // Move cells that would now land on a cliff or rubble to nearby clear ground.
    const moved = { 4: "floor:6,3", 9: "floor:8,6" };
    return moved[id] ?? `floor:${3 + id % 5},${4 + Math.floor(id / 5)}`;
  }

  function restoreQuarryPositions(battle, { heroHex, enemyHex }) {
    const hero = savedQuarryHex(heroHex);
    const enemy = savedQuarryHex(enemyHex);
    const valid = QUARRY_HEX_BY_ID.has(hero) && QUARRY_HEX_BY_ID.has(enemy) && hero !== enemy;
    battle.heroHex = valid ? hero : QUARRY_START.heroHex;
    battle.enemyHex = valid ? enemy : QUARRY_START.enemyHex;
  }

  function setBattleState(game, battle, savedPositions = {}) {
    game.battle = battle;
    if (isQuarryBattle(game)) restoreQuarryPositions(battle, savedPositions);
  }

  function beginBattle(game, { name, intent, from, crossing, roadGuards, encounterId }) {
    if (game.battle) return false;
    const battle = { name, health: ENEMY_HEALTH, intent, swordStrikes: 0 };
    if (encounterId !== undefined) battle.encounterId = encounterId;
    if (from !== undefined) battle.from = from;
    if (crossing) battle.crossing = crossing;
    if (roadGuards) battle.roadGuards = true;
    setBattleState(game, battle);
    return true;
  }

  function endBattle(game) {
    const { battle } = game;
    game.battle = null;
    return battle;
  }

  function advanceBattle(game, action, destination) {
    const turn = resolveCombatTurn(game, action, destination);
    if (!turn || turn.outcome === "continue") return turn;
    return { ...turn, battle: endBattle(game) };
  }

  module.exports = { setBattleState, beginBattle, endBattle, advanceBattle };
});
