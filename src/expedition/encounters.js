(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const ROAD_GUARDS = "Дорожные стражники";
  const BRIDGE_PATROL = "bridgePatrol";
  const BRIDGE_PATROL_NAME = "Патруль у моста";
  const CACHE_METAL_CHANCE = 0.6;
  const CACHE_TRAP_CHANCE = 0.25;

  const EXPEDITION_EVENTS = {
    cache: { cache: true, text: "Вы обнаружили тайник." },
    metal: { metal: 2, text: "Среди обломков лежат две детали. Сбор стоит 1 свет." },
    forestEnemy: {
      enemy: "Лесной зверь",
      openingIntent: "attack",
      text: "Лесной зверь преграждает путь. Его можно обойти или вступить в бой."
    },
    quarryEnemy: {
      enemy: "Бродячий страж",
      openingIntent: "guard",
      text: "Бродячий страж заметил вас. Можно вступить в бой или продолжить путь."
    },
    rope: { rope: true, text: "В штольне найден трос. Возьмите его за 1 свет и донесите до выхода." },
    amulet: {
      enemy: "Бродячий страж",
      openingIntent: "guard",
      amulet: true,
      text: "Бродячий страж охраняет тайник с амулетом."
    }
  };

  const enemies = {
    ...EXPEDITION_EVENTS,
    roadGuards: { enemy: ROAD_GUARDS },
    bridgePatrol: { enemy: BRIDGE_PATROL_NAME }
  };

  function encounterKey(game, battle) {
    if (battle.roadGuards) return "roadGuards";
    return battle.crossing ? BRIDGE_PATROL : game.point;
  }

  function cacheLoot(roll) {
    if (roll < CACHE_METAL_CHANCE) return { metal: 3 };
    return roll < CACHE_METAL_CHANCE + CACHE_TRAP_CHANCE ? { metal: 0, trap: 2 } : { metal: 0 };
  }

  function createEncounter(trip, key, type, loot, encounterId) {
    const encounter = {
      encounterId: encounterId ?? trip.id + ":" + key,
      type,
      enemy: enemies[type]?.enemy ?? null,
      loot,
      outcome: null,
      awarded: false
    };
    trip.encounters[key] = encounter;
    return encounter;
  }

  function prepareEncounters(trip, roll, resolved = new Set(), battle = null, battlePoint = null) {
    for (const [point, type] of Object.entries(trip.events)) {
      if (typeof type !== "string" || !Object.hasOwn(EXPEDITION_EVENTS, type) || Object.hasOwn(trip.encounters, point))
        continue;
      const event = EXPEDITION_EVENTS[type];
      if (!event.enemy && !event.cache) continue;
      const done = resolved.has(point);
      const loot = event.cache ? cacheLoot(done ? 1 : roll(point)) : { metal: 3 };
      const encounter = createEncounter(
        trip,
        point,
        type,
        loot,
        point === battlePoint ? battle?.encounterId : undefined
      );
      if (done) {
        encounter.outcome = event.cache ? "resolved" : "victory";
        encounter.awarded = Boolean(event.enemy);
      }
    }
    if (trip.guards || battle?.roadGuards) ensureSpecial(trip, "roadGuards", battle?.encounterId);
    if (battle?.crossing || resolved.has(BRIDGE_PATROL)) {
      const patrol = ensureSpecial(trip, BRIDGE_PATROL, battle?.encounterId);
      if (resolved.has(BRIDGE_PATROL)) patrol.outcome = "victory";
    }
  }

  function ensureSpecial(trip, key, encounterId) {
    return (
      trip.encounters[key] ?? createEncounter(trip, key, key, { metal: key === BRIDGE_PATROL ? 0 : 3 }, encounterId)
    );
  }

  function copyEncounter(encounter) {
    return encounter && { ...encounter, loot: { ...encounter.loot } };
  }

  function finishEncounter(game, encounter, outcome) {
    if (!encounter || encounter.outcome !== null) return false;
    encounter.outcome = outcome;
    encounter.awarded = ["victory", "searched"].includes(outcome) && encounter.loot.metal > 0;
    if (encounter.awarded) game.cargo += encounter.loot.metal;
    game.lastEncounter = copyEncounter(encounter);
    return true;
  }

  function validEncounter(value, type) {
    if (!value || typeof value !== "object" || typeof type !== "string" || !Object.hasOwn(enemies, type)) return false;
    const { encounterId, enemy, loot, outcome, awarded } = value;
    if (
      typeof encounterId !== "string" ||
      !encounterId ||
      type !== value.type ||
      enemy !== (enemies[type].enemy ?? null)
    )
      return false;
    if (!loot || typeof loot !== "object" || Array.isArray(loot)) return false;
    if (type === "cache") {
      if (![null, "searched", "skipped", "resolved"].includes(outcome)) return false;
      if (![0, 3].includes(loot.metal) || (loot.trap !== undefined && (loot.trap !== 2 || loot.metal !== 0)))
        return false;
    } else {
      if (!enemy || ![null, "victory", "defeat", "withdrawn", "bypassed"].includes(outcome)) return false;
      if (loot.metal !== (type === BRIDGE_PATROL ? 0 : 3) || loot.trap !== undefined) return false;
    }
    return awarded === (["victory", "searched"].includes(outcome) && loot.metal > 0);
  }

  function restoreEncounters(trip, resolved) {
    if (
      typeof trip.id !== "string" ||
      !trip.id ||
      !trip.encounters ||
      typeof trip.encounters !== "object" ||
      Array.isArray(trip.encounters)
    )
      return null;
    const encounters = {};
    const ids = new Set();
    for (const [key, value] of Object.entries(trip.encounters)) {
      const special = key === BRIDGE_PATROL || key === "roadGuards";
      const type = special ? key : trip.events[key];
      if (!validEncounter(value, type) || ids.has(value.encounterId)) return null;
      if (
        key !== "roadGuards" &&
        resolved.has(key) !== ["victory", "searched", "skipped", "resolved"].includes(value.outcome)
      )
        return null;
      ids.add(value.encounterId);
      encounters[key] = copyEncounter(value);
    }
    for (const [point, type] of Object.entries(trip.events)) {
      const event = EXPEDITION_EVENTS[type];
      if ((event.enemy || event.cache) && !Object.hasOwn(encounters, point)) return null;
    }
    if (trip.guards && encounters.roadGuards?.outcome !== null) return null;
    return encounters;
  }

  module.exports = {
    EXPEDITION_EVENTS,
    BRIDGE_PATROL,
    BRIDGE_PATROL_NAME,
    ROAD_GUARDS,
    encounterKey,
    prepareEncounters,
    ensureSpecial,
    finishEncounter,
    copyEncounter,
    validEncounter,
    restoreEncounters
  };
});
