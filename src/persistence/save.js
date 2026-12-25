(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { setBattleState } = require("../combat/battle.js");
  const { ENEMY_INTENTS, ENEMY_HEALTH } = require("../combat/rules.js");
  const { MAX_HEALTH, BASE_LIGHT, UPGRADED_LIGHT, MAX_STAMINA, createGameState } = require("../core/state.js");
  const { EXPEDITION_EVENTS, ROAD_GUARDS, eventAt } = require("../expedition/events.js");
  const { migrateSlot, SAVE_VERSION } = require("./migrations.js");
  const { restoreEncounters, encounterKey, copyEncounter, validEncounter } = require("../expedition/encounters.js");
  const { BRIDGE_PATROL_NAME } = require("../expedition/movement.js");
  const { regions, prologue } = require("../map/data.js");
  const { isRegionalDestination, SETTLEMENTS } = require("../settlements/model.js");
  const { EQUIPMENT } = require("../settlements/services.js");

  const PROGRESS_FLAGS = [
    "recovered", "carriedRope", "storedRope", "hookCrafted", "oilUsed", "bridgeRestored", "crateDelivered"
  ];

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function hasId(records, id) {
    return typeof id === "string" && Object.hasOwn(records, id);
  }

  function snapshotGame(source) {
    return {
      ...source,
      explored: [...source.explored],
      resolved: [...source.resolved],
      lastEncounter: copyEncounter(source.lastEncounter),
      expedition: source.expedition && {
        ...source.expedition,
        events: { ...source.expedition.events },
        encounters: Object.fromEntries(Object.entries(source.expedition.encounters).map(([key, value]) => [key, copyEncounter(value)])),
        visited: [...source.expedition.visited]
      },
      battle: source.battle && { ...source.battle }
    };
  }

  function hasPatrolCargo(game) {
    return game.crateLocation === "carried" || game.cargo > 0;
  }

  function restoreGame(snapshot) {
    if (!isRecord(snapshot) || !hasId(regions, snapshot.region)) return null;
    if (PROGRESS_FLAGS.some(key => Object.hasOwn(snapshot, key) && typeof snapshot[key] !== "boolean")) return null;
    if (["point", "selected", "previousPoint"].some(key => snapshot[key] != null && typeof snapshot[key] !== "string")) return null;

    const view = snapshot.view === "world" ? "location-map" : snapshot.view;
    const map = view === "region" ? regions[snapshot.region] : view === "prologue" ? prologue : null;
    if (map) {
      if (!hasId(map.points, snapshot.point) || !hasId(map.points, snapshot.selected) ||
          (snapshot.previousPoint != null && !hasId(map.points, snapshot.previousPoint))) return null;
    } else if (view === "location-map") {
      if (typeof snapshot.selected !== "string" || !isRegionalDestination(snapshot.selected)) return null;
    } else if (view === "settlement") {
      if (!hasId(SETTLEMENTS, snapshot.selected)) return null;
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
    if (snapshot.equipment != null && !hasId(EQUIPMENT, snapshot.equipment)) return null;
    if (snapshot.amulet != null && !["carried", "stored", "equipped"].includes(snapshot.amulet)) return null;
    if (snapshot.amulet === "carried" && map !== regions.quarry) return null;
    if (snapshot.crateLocation != null && (map !== regions.forest ||
        (snapshot.crateLocation !== "carried" && !hasId(map.points, snapshot.crateLocation)))) return null;

    const game = createGameState();
    for (const key of Object.keys(game)) {
      if (Object.hasOwn(snapshot, key)) game[key] = snapshot[key];
    }
    game.view = view;
    game.campSection = null;
    game.resolved = new Set(snapshot.resolved.filter(point => typeof point === "string"));
    const hasVisitedPoints = Array.isArray(snapshot.explored);
    const explored = hasVisitedPoints ? snapshot.explored : snapshot.resolved;
    game.explored = new Set(map ? explored.filter(point => hasId(map.points, point)) : []);
    if (!hasVisitedPoints && map && !game.battle) game.selected = game.point;
    const savedResult = snapshot.lastResult ?? (Array.isArray(snapshot.journal) ? snapshot.journal[0] : "");
    game.lastResult = typeof savedResult === "string" ? savedResult : "";

    if (game.lastEncounter != null && (!validEncounter(game.lastEncounter, game.lastEncounter.type) ||
        game.lastEncounter.outcome === null)) return null;
    game.lastEncounter = copyEncounter(game.lastEncounter);
    if (game.view === "region") {
      if (!isRecord(game.expedition)) return null;
      const { events, visited, seenEvent, returnChecked, guards, acknowledgedGuards, acknowledgedCache } = game.expedition;
      if (!isRecord(events) ||
          !Object.entries(events).every(([point, id]) => hasId(map.points, point) && hasId(EXPEDITION_EVENTS, id)) ||
          !Array.isArray(visited) || !visited.includes(game.point) || !visited.every(point => hasId(map.points, point)) ||
          typeof seenEvent !== "boolean" || typeof returnChecked !== "boolean" ||
          ![null, "approaching", "noticed"].includes(guards) || (guards && (!returnChecked || game.battle))) return null;
      const encounters = restoreEncounters(game.expedition, game.resolved);
      if (!encounters) return null;
      game.expedition = {
        id: game.expedition.id, encounters, events: { ...events }, visited: [...new Set(visited)], seenEvent, returnChecked, guards,
        acknowledgedGuards: acknowledgedGuards === guards ? guards : null,
        acknowledgedCache: acknowledgedCache === true
      };
    } else {
      game.expedition = null;
    }
    if (game.battle == null) return game;

    if (game.view !== "region" || !isRecord(game.battle)) return null;
    const { health, intent, crossing, from, roadGuards, swordStrikes = 0 } = game.battle;
    if (!hasId(ENEMY_INTENTS, intent) ||
        !Number.isInteger(health) || health < 1 || health > ENEMY_HEALTH ||
        !Number.isSafeInteger(swordStrikes) || swordStrikes < 0 ||
        (roadGuards != null && typeof roadGuards !== "boolean") ||
        (crossing != null && typeof crossing !== "string")) return null;
    let battle;
    if (roadGuards === true) {
      if (crossing || !game.expedition.returnChecked) return null;
      battle = { name: ROAD_GUARDS, health, intent, swordStrikes, roadGuards: true };
    } else if (crossing) {
      if (map !== regions.forest || game.point !== "resource" || crossing !== map.exit ||
          !hasPatrolCargo(game)) return null;
      battle = { name: BRIDGE_PATROL_NAME, health, intent, crossing, swordStrikes };
    } else {
      const enemy = eventAt(game, game.point)?.enemy;
      if (!enemy || !hasId(map.points, from) || !game.explored.has(game.point)) return null;
      battle = { name: enemy, health, intent, from, swordStrikes };
    }
    const encounter = game.expedition.encounters[encounterKey(game, game.battle)];
    if (!encounter || encounter.outcome !== null || game.battle.encounterId !== encounter.encounterId ||
        encounter.enemy !== battle.name || game.battle.name !== battle.name) return null;
    battle.encounterId = encounter.encounterId;
    setBattleState(game, battle, snapshot.battle);
    return game;
  }

  function restoreSaveSlot(serialized) {
    const unreadable = { slot: null, recovery: "save-unreadable" };
    let save;
    try {
      save = JSON.parse(serialized);
    } catch {
      return unreadable;
    }
    if (!isRecord(save)) return unreadable;

    const migration = migrateSlot(save, { raw: serialized });
    if (migration.error) return { slot: null, recovery: migration.error, blocked: true };
    save = migration.slot;
    const game = restoreGame(save.current);
    const checkpointGame = isRecord(save.checkpoint) ? restoreGame(save.checkpoint.game) : null;
    if (!game && !checkpointGame) return unreadable;

    const checkpoint = checkpointGame && {
      label: typeof save.checkpoint.label === "string" ? save.checkpoint.label : "Последняя точка",
      game: snapshotGame(checkpointGame)
    };
    let recovery = null;
    if (!game) recovery = "checkpoint-recovered";
    else if (save.checkpoint != null && !checkpoint) recovery = "checkpoint-unreadable";

    return {
      slot: { saveVersion: SAVE_VERSION, current: snapshotGame(game ?? checkpointGame), checkpoint },
      recovery,
      migrated: migration.migrated
    };
  }

  function validateDeveloperResources(game, values) {
    const candidate = { ...game, ...values };
    if (candidate.battle?.crossing && !hasPatrolCargo(candidate)) return { ok: false, reason: "patrol-cargo-required" };
    if (!restoreGame(snapshotGame(candidate))) return { ok: false, reason: "invalid-developer-values" };
    return { ok: true };
  }

  module.exports = { snapshotGame, restoreGame, restoreSaveSlot, validateDeveloperResources };
});
