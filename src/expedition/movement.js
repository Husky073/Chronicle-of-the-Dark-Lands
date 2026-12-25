(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { ensureSpecial, BRIDGE_PATROL, BRIDGE_PATROL_NAME } = require("./encounters.js");
  const { beginBattle } = require("../combat/battle.js");
  const { expeditionDecisionRequired, checkReturnEncounter } = require("./events.js");
  const { carriedMetal, CRATE_TRAVEL_LIGHT, carryingCrate } = require("./loot.js");
  const { enterHub, failTrip } = require("./outcome.js");
  const { currentMap } = require("../map/data.js");
  const { mapLinks, findMapRoute } = require("../map/routes.js");

  const OIL_LIGHT = 2;

  function hookEquipped(game) {
    return game.equipment === "hook";
  }

  function bridgePatrolWaiting(game) {
    return game.bridgeRestored && game.crateDelivered && !game.resolved.has(BRIDGE_PATROL);
  }

  function isLoadedBridgeReturn(game, edge) {
    return edge.kind === "bridge" && game.point === "resource" && edge.to === "entry" && carriedMetal(game) > 0;
  }

  function routeSurcharge(loaded) {
    return loaded ? CRATE_TRAVEL_LIGHT : 0;
  }

  function links(game, point, map = currentMap(game), loaded = carryingCrate(game)) {
    return mapLinks(map, point, routeSurcharge(loaded));
  }

  function routeBlocked(game, kind) {
    if (kind === "descent") return !hookEquipped(game);
    if (kind === "bridge") return !game.bridgeRestored;
    return kind === "rubble" && !game.resolved.has("rubble");
  }

  function routeToExit(game, map = currentMap(game), options) {
    return routeToPoints(game, map, [map.exit], options);
  }

  function routeToPoints(game, map, goals, { from = game.point, loaded = carryingCrate(game) } = {}) {
    return findMapRoute(map, from, goals, { surcharge: routeSurcharge(loaded), isBlocked: kind => routeBlocked(game, kind) });
  }

  function moveTo(game, to, previousResult = "", random = Math.random) {
    const map = currentMap(game);
    if (!map || game.battle || expeditionDecisionRequired(game)) return false;
    const edge = links(game, game.point, map).find(path => path.to === to);
    if (!edge || game.light < edge.light || routeBlocked(game, edge.kind)) return false;
    if (isLoadedBridgeReturn(game, edge) && bridgePatrolWaiting(game)) {
      const patrol = ensureSpecial(game.expedition, BRIDGE_PATROL);
      if (![null, "withdrawn"].includes(patrol.outcome)) return false;
      patrol.outcome = null;
      beginBattle(game, { name: patrol.enemy, encounterId: patrol.encounterId, intent: "guard", crossing: to });
      game.expedition.seenEvent = true;
      game.lastResult = "Патруль преградил обратный путь с добычей. Свет за переход спишется после боя.";
      return;
    }

    game.light -= edge.light;
    game.previousPoint = game.point;
    game.point = to;
    game.selected = to;
    if (game.view === "prologue" && to === map.exit) {
      game.metal += game.cargo;
      enterHub(game, "Вы добрались до деревни. Отдохните в таверне, чтобы восстановить здоровье, свет и силы.");
      return;
    }
    if (!game.light && to !== map.exit) {
      return failTrip(game, "Фонарь погас вдали от выхода.");
    }
    if (checkReturnEncounter(game, to, map, random)) return;
    let arrival = `Вы прибыли в точку «${map.points[to].name}».`;
    if (edge.kind === "descent") arrival = "Вы спустились с крюком к выходу.";
    if (edge.kind === "bridge") arrival = `Вы перешли мост к точке «${map.points[to].name}».`;
    game.lastResult = `${previousResult}${arrival} Свет −${edge.light}.`;
  }

  function clearRubble(game) {
    if (game.view !== "prologue" || game.point !== "rubble" || !game.explored.has("rubble") ||
        game.resolved.has("rubble") || game.light < 1) return false;
    game.light -= 1;
    if (!game.light) {
      return failTrip(game, "Фонарь погас у завала.");
    }
    game.resolved.add("rubble");
    game.lastResult = "Завал разобран. Открылась короткая тропа в деревню.";
  }

  function canUseOil(game) {
    return game.view === "region" && game.equipment === "oil" && !game.oilUsed && game.light < game.maxLight;
  }

  function useOil(game) {
    if (!canUseOil(game)) return false;
    const restored = Math.min(OIL_LIGHT, game.maxLight - game.light);
    game.light += restored;
    game.oilUsed = true;
    game.lastResult = `Вы долили масло в фонарь. Свет +${restored}.`;
  }

  module.exports = {
    BRIDGE_PATROL,
    BRIDGE_PATROL_NAME,
    OIL_LIGHT,
    hookEquipped,
    bridgePatrolWaiting,
    isLoadedBridgeReturn,
    routeSurcharge,
    links,
    routeBlocked,
    routeToExit,
    routeToPoints,
    moveTo,
    clearRubble,
    canUseOil,
    useOil
  };
});
