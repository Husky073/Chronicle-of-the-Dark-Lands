(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { createExpedition } = require("../../expedition/expedition.js");
  const { prepareEncounters, encounterKey } = require("../../expedition/encounters.js");
  const { crateQuestActive } = require("../../expedition/loot.js");
  const { regions } = require("../../map/data.js");

  // The same original text must produce the same expedition and cache before the first write.
  function hash(text) {
    let value = 2166136261;
    for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    return value >>> 0;
  }

  function migrateGame(game, id) {
    if (game?.view !== "region" || typeof game.region !== "string" || !Object.hasOwn(regions, game.region)) return;
    if (game.expedition == null) {
      if (!Array.isArray(game.resolved)) return;
      const legacy = {
        ...game,
        resolved: new Set(game.resolved),
        explored: new Set(Array.isArray(game.explored) ? game.explored : game.resolved)
      };
      if (game.crateLocation === "warehouse" && !crateQuestActive(game)) {
        game.crateLocation = null;
        legacy.crateLocation = null;
      }
      game.expedition = createExpedition(legacy, true, undefined, id);
    }
    const trip = game.expedition;
    if (!trip?.events || typeof trip.events !== "object" || Array.isArray(trip.events)) return;
    trip.id ??= id;
    trip.encounters ??= {};
    if (typeof trip.id !== "string" || typeof trip.encounters !== "object" || Array.isArray(trip.encounters)) return;
    const resolved = new Set(Array.isArray(game.resolved) ? game.resolved : []);
    const battlePoint = game.battle ? encounterKey(game, game.battle) : null;
    prepareEncounters(trip, point => hash(trip.id + ":" + point) / 2 ** 32, resolved, game.battle, battlePoint);
    if (game.battle && typeof game.battle === "object") {
      const encounter = trip.encounters[battlePoint];
      if (encounter) {
        game.battle.encounterId ??= encounter.encounterId;
        game.battle.name ??= encounter.enemy;
      }
    }
  }

  function migrateV0(slot, raw) {
    const id = "legacy-" + hash(raw).toString(16);
    migrateGame(slot.current, id);
    migrateGame(slot.checkpoint?.game, id);
    return slot;
  }

  module.exports = { migrateV0 };
});
