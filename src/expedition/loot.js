(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { BRIDGE_PATROL, finishEncounter } = require("./encounters.js");
  const { endBattle } = require("../combat/battle.js");
  const { eventAt, guardsBlocking } = require("./events.js");
  const { failTrip } = require("./outcome.js");
  const { currentMap } = require("../map/data.js");
  const { hubForRegion } = require("../settlements/model.js");

  const CRATE_METAL = 4;
  const CRATE_PICKUP_LIGHT = 1;
  const CRATE_TRAVEL_LIGHT = 1;
  const AMULET_NAME = "Амулет второго удара";

  function crateQuestActive(game) {
    return game.bridgeRestored && !game.crateDelivered;
  }

  function carryingCrate(game) {
    return game.crateLocation === "carried";
  }

  function carriedMetal(game) {
    return game.cargo + (carryingCrate(game) ? CRATE_METAL : 0);
  }

  function expeditionLoot(game) {
    const loot = [];
    if (game.cargo) loot.push(`${game.cargo} металла`);
    if (game.carriedRope) loot.push("трос");
    if (game.amulet === "carried") loot.push(AMULET_NAME);
    if (carryingCrate(game)) loot.push(`ящик (${CRATE_METAL} металла)`);
    return loot.join(" и ");
  }

  function collectActionStatus(game) {
    const event = eventAt(game, game.point);
    const cost = game.view === "region" ? 1 : 0;
    const allowed = Boolean(event?.metal || event?.rope) && game.explored.has(game.point) &&
      !game.resolved.has(game.point) && !game.battle && !guardsBlocking(game) && game.light >= cost;
    return { allowed, cost, event };
  }

  function collect(game) {
    const { allowed, cost, event } = collectActionStatus(game);
    if (!allowed) return false;

    game.light -= cost;
    if (!game.light) {
      return failTrip(game, "Фонарь погас во время сбора.");
    }
    if (event.rope) {
      game.carriedRope = true;
      game.lastResult = `Трос собран. Донесите его до ${hubForRegion(game.region).genitive}, чтобы сделать крюк.`;
    } else {
      game.cargo += event.metal;
      game.lastResult = `Найден металл +${event.metal}. Добычу нужно донести до ${hubForRegion(game.region).genitive}.`;
    }
    game.resolved.add(game.point);
  }

  function takeAmulet(game) {
    if (!eventAt(game, game.point)?.amulet || !game.resolved.has(game.point) || game.amulet || game.battle || guardsBlocking(game)) return false;
    game.amulet = "carried";
    game.lastResult = `Найден ${AMULET_NAME.toLowerCase()}. Донесите его до ${hubForRegion(game.region).genitive}.`;
  }

  function takeCrate(game) {
    if (game.view !== "region" || game.battle || guardsBlocking(game) || !game.explored.has(game.point) ||
        game.crateLocation !== game.point || game.light < CRATE_PICKUP_LIGHT) return false;
    game.light -= CRATE_PICKUP_LIGHT;
    if (!game.light && game.point !== currentMap(game).exit) {
      return failTrip(game, "Фонарь погас при подъёме ящика.");
    }
    game.crateLocation = "carried";
    game.lastResult = `Вы подняли ящик. Свет −${CRATE_PICKUP_LIGHT}. Теперь каждый переход дороже на ${CRATE_TRAVEL_LIGHT} свет.`;
  }

  function leaveCrate(game) {
    if (game.view !== "region" || !carryingCrate(game)) return false;
    game.crateLocation = game.point;
    const patrol = game.battle?.crossing;
    if (patrol && !game.cargo) {
      finishEncounter(game, game.expedition.encounters[BRIDGE_PATROL], "withdrawn");
      endBattle(game);
    }
    const message = `Ящик оставлен в точке «${currentMap(game).points[game.point].name}».`;
    game.lastResult = patrol && !game.battle ? `${message} Патруль прекратил бой.` : message;
    if (!game.battle) game.selected = game.point;
  }

  module.exports = {
    CRATE_METAL,
    CRATE_PICKUP_LIGHT,
    CRATE_TRAVEL_LIGHT,
    AMULET_NAME,
    crateQuestActive,
    carryingCrate,
    carriedMetal,
    expeditionLoot,
    collectActionStatus,
    collect,
    takeAmulet,
    takeCrate,
    leaveCrate
  };
});
