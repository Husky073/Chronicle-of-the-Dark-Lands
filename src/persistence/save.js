(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { setBattleState } = require("../combat/battle.js");
  const { ENEMY_INTENTS, ENEMY_HEALTH } = require("../combat/rules.js");
  const { MAX_HEALTH, BASE_LIGHT, UPGRADED_LIGHT, MAX_STAMINA, createGameState } = require("../core/state.js");
  const { EXPEDITION_EVENTS, ROAD_GUARDS, eventAt } = require("../expedition/events.js");
  const { createExpedition } = require("../expedition/expedition.js");
  const { crateQuestActive } = require("../expedition/loot.js");
  const { BRIDGE_PATROL_NAME } = require("../expedition/movement.js");
  const { regions, prologue } = require("../map/data.js");
  const { isRegionalDestination, SETTLEMENTS } = require("../settlements/model.js");
  const { EQUIPMENT } = require("../settlements/services.js");

  function snapshotGame(source) {
    return {
      ...source,
      explored: [...source.explored],
      resolved: [...source.resolved],
      expedition: source.expedition && {
        ...source.expedition,
        events: { ...source.expedition.events },
        visited: [...source.expedition.visited]
      },
      battle: source.battle && { ...source.battle }
    };
  }

  function restoreGame(snapshot) {
    if (!snapshot || !Object.hasOwn(regions, snapshot.region)) return null;

    const view = snapshot.view === "world" ? "location-map" : snapshot.view;
    const map = view === "region" ? regions[snapshot.region] : view === "prologue" ? prologue : null;
    if (map) {
      if (!Object.hasOwn(map.points, snapshot.point) || !Object.hasOwn(map.points, snapshot.selected)) return null;
    } else if (view === "location-map") {
      if (!isRegionalDestination(snapshot.selected)) return null;
    } else if (view === "settlement") {
      if (!Object.hasOwn(SETTLEMENTS, snapshot.selected)) return null;
    } else if (view !== "camp") {
      return null;
    }

    if (![snapshot.metal, snapshot.cargo, snapshot.light, snapshot.health, snapshot.maxLight]
      .every(value => Number.isSafeInteger(value) && value >= 0)) return null;
    if ((map && snapshot.health < 1) || snapshot.health > MAX_HEALTH || snapshot.light > snapshot.maxLight ||
        ![BASE_LIGHT, UPGRADED_LIGHT].includes(snapshot.maxLight)) return null;
    if (Object.hasOwn(snapshot, "stamina") &&
        (!Number.isInteger(snapshot.stamina) || snapshot.stamina < 0 || snapshot.stamina > MAX_STAMINA)) return null;
    if (!Array.isArray(snapshot.resolved)) return null;
    if (snapshot.equipment != null && !Object.hasOwn(EQUIPMENT, snapshot.equipment)) return null;
    if (snapshot.amulet != null && !["carried", "stored", "equipped"].includes(snapshot.amulet)) return null;
    if (snapshot.amulet === "carried" && map !== regions.quarry) return null;
    if (snapshot.crateLocation != null && (map !== regions.forest ||
        (snapshot.crateLocation !== "carried" && !Object.hasOwn(map.points, snapshot.crateLocation)))) return null;

    const game = createGameState();
    for (const key of Object.keys(game)) {
      if (Object.hasOwn(snapshot, key)) game[key] = snapshot[key];
    }
    game.view = view;
    game.campSection = null;
    game.resolved = new Set(snapshot.resolved.filter(point => typeof point === "string"));
    const hasVisitedPoints = Array.isArray(snapshot.explored);
    const explored = hasVisitedPoints ? snapshot.explored : snapshot.resolved;
    game.explored = new Set(map ? explored.filter(point => typeof point === "string" && Object.hasOwn(map.points, point)) : []);
    if (!hasVisitedPoints && map && !game.battle) game.selected = game.point;
    const savedResult = snapshot.lastResult ?? (Array.isArray(snapshot.journal) ? snapshot.journal[0] : "");
    game.lastResult = typeof savedResult === "string" ? savedResult : "";

    if (game.view === "region") {
      if (game.expedition == null) {
        if (game.crateLocation === "warehouse" && !crateQuestActive(game)) game.crateLocation = null;
        game.expedition = createExpedition(game, true);
      } else {
        const { events, visited, seenEvent, returnChecked, guards, acknowledgedGuards, acknowledgedCache } = game.expedition;
        if (!events || typeof events !== "object" || Array.isArray(events) ||
            !Object.entries(events).every(([point, id]) => Object.hasOwn(map.points, point) && Object.hasOwn(EXPEDITION_EVENTS, id)) ||
            !Array.isArray(visited) || !visited.includes(game.point) || !visited.every(point => Object.hasOwn(map.points, point)) ||
            typeof seenEvent !== "boolean" || typeof returnChecked !== "boolean" ||
            ![null, "approaching", "noticed"].includes(guards) || (guards && (!returnChecked || game.battle))) return null;
        game.expedition = {
          events: { ...events }, visited: [...new Set(visited)], seenEvent, returnChecked, guards,
          acknowledgedGuards: acknowledgedGuards === guards ? guards : null,
          acknowledgedCache: acknowledgedCache === true
        };
      }
    } else {
      game.expedition = null;
    }
    if (game.battle == null) return game;

    const { health, intent, crossing, from, roadGuards, swordStrikes = 0 } = game.battle;
    if (game.view !== "region" || !Object.hasOwn(ENEMY_INTENTS, intent) ||
        !Number.isInteger(health) || health < 1 || health > ENEMY_HEALTH ||
        !Number.isSafeInteger(swordStrikes) || swordStrikes < 0) return null;
    let battle;
    if (roadGuards === true) {
      if (crossing || !game.expedition.returnChecked) return null;
      battle = { name: ROAD_GUARDS, health, intent, swordStrikes, roadGuards: true };
    } else if (crossing) {
      if (map !== regions.forest || game.point !== "resource" || crossing !== map.exit ||
          (game.crateLocation !== "carried" && game.cargo <= 0)) return null;
      battle = { name: BRIDGE_PATROL_NAME, health, intent, crossing, swordStrikes };
    } else {
      const enemy = eventAt(game, game.point)?.enemy;
      if (!enemy || !Object.hasOwn(map.points, from)) return null;
      battle = { name: enemy, health, intent, from, swordStrikes };
    }
    setBattleState(game, battle, snapshot.battle);
    return game;
  }

  function restoreSaveSlot(serialized) {
    const save = JSON.parse(serialized);
    const game = restoreGame(save.current);
    if (!game) throw new Error("Invalid save");
    const checkpoint = restoreGame(save.checkpoint?.game);
    return {
      current: snapshotGame(game),
      checkpoint: checkpoint && {
        label: typeof save.checkpoint.label === "string" ? save.checkpoint.label : "Последняя точка",
        game: snapshotGame(checkpoint)
      }
    };
  }

  module.exports = { snapshotGame, restoreGame, restoreSaveSlot };
});
