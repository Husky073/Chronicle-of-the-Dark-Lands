(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { isQuarryBattle } = require("../combat/rules.js");
  const {
    expeditionDecisionRequired, explorePoint, resolveCache, startFight, hideFromGuards,
    fightGuards, bribeGuards, detourGuards, acknowledgeExpeditionEvent,
    pendingExpeditionEvent
  } = require("../expedition/events.js");
  const { finishExpedition, fightTurn, withdraw, startExpedition } = require("../expedition/expedition.js");
  const { collect, takeAmulet, takeCrate, leaveCrate } = require("../expedition/loot.js");
  const { moveTo, clearRubble, useOil } = require("../expedition/movement.js");
  const { currentMap } = require("../map/data.js");
  const { isRegionalDestination, visitSettlement, openHubSection } = require("../settlements/model.js");
  const {
    hasLens, toggleHubSpot, restAtHub, applyUpgrade, restoreBridge, craftHook, equip,
    equipAmulet
  } = require("../settlements/services.js");

  function selectDestination(game, id) {
    if (game.battle || expeditionDecisionRequired(game)) return false;
    const map = currentMap(game);
    const valid = game.view === "location-map" ? isRegionalDestination(id) : map && Object.hasOwn(map.points, id);
    if (!valid) return false;
    game.selected = id;
  }

  function openLocationMap(game) {
    if (game.view === "settlement") {
      game.view = "location-map";
      game.campSection = null;
      return;
    }
    if (game.view !== "camp") return false;
    game.view = "location-map";
    game.selected = hasLens(game) && !game.hookCrafted ? "quarry" : game.region;
  }

  function returnToCamp(game) {
    if (game.view === "region") return finishExpedition(game);
    if (!["location-map", "camp", "settlement"].includes(game.view)) return false;
    game.view = "camp";
    game.campSection = null;
  }

  const GAME_COMMANDS = {
    select: selectDestination,
    move: moveTo,
    explore: explorePoint,
    searchCache: game => resolveCache(game, true),
    skipCache: game => resolveCache(game, false),
    clear: clearRubble,
    collect,
    takeAmulet,
    takeCrate,
    leaveCrate,
    fight: startFight,
    hideFromGuards: game => hideFromGuards(game),
    fightGuards,
    bribeGuards,
    detourGuards,
    quarryStep: (game, cell) => fightTurn(game, "step", cell),
    quarrySkip: game => fightTurn(game, "skip"),
    strike: game => fightTurn(game, "strike"),
    flare: game => fightTurn(game, "flare"),
    recoverStamina: game => fightTurn(game, "rest"),
    withdraw: game => withdraw(game),
    locationMap: openLocationMap,
    visitSettlement,
    enter: game => startExpedition(game),
    return: finishExpedition,
    camp: returnToCamp,
    hubSection: openHubSection,
    hubSpot: toggleHubSpot,
    rest: restAtHub,
    upgrade: applyUpgrade,
    bridge: restoreBridge,
    craft: craftHook,
    equip,
    equipAmulet,
    oil: useOil,
    acknowledgeEvent: acknowledgeExpeditionEvent
  };

  const COMMANDS_WITH_TARGET = new Set(["select", "move", "quarryStep", "visitSettlement", "hubSection", "equip"]);

  function executeCommand(game, command) {
    if (!command || typeof command !== "object" || Array.isArray(command) ||
        !Object.hasOwn(command, "type") || typeof command.type !== "string" || !command.type) {
      return { ok: false, reason: "invalid-command" };
    }
    const { type, value } = command;
    if (!Object.hasOwn(GAME_COMMANDS, type)) return { ok: false, reason: "unknown-command" };
    if (value !== undefined && typeof value !== "string") return { ok: false, reason: "invalid-value" };
    if (COMMANDS_WITH_TARGET.has(type) ? !value : value && type !== "hubSpot") {
      return { ok: false, reason: "invalid-value" };
    }
    if (type !== "acknowledgeEvent" && pendingExpeditionEvent(game)) return { ok: false, reason: "pending-event" };

    const strike = type === "strike" && isQuarryBattle(game) ? game.battle : null;
    const strikes = strike?.swordStrikes;
    const parry = strike?.intent === "guard";
    const result = GAME_COMMANDS[type](game, value);
    if (result === false) return { ok: false, reason: "action-unavailable" };
    return { ok: true, ...result, quarryStrike: Boolean(strike && strike.swordStrikes > strikes), parry };
  }

  module.exports = { executeCommand };
});
