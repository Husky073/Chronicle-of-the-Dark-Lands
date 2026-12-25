(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { EXPEDITION_EVENTS, ROAD_GUARDS, ensureSpecial, finishEncounter } = require("./encounters.js");
  const { beginBattle, endBattle } = require("../combat/battle.js");
  const { UPGRADED_LIGHT } = require("../core/state.js");
  const { failTrip } = require("./outcome.js");
  const { prologue, currentMap } = require("../map/data.js");

  const RETURN_ENCOUNTER_CHANCE = 0.5;
  const GUARD_BRIBE = 2;
  const GUARD_DETOUR_LIGHT = 1;
  const CACHE_CHANCE = 0.5;
  const CACHE_LIGHT_COST = 1;
  const EXPEDITION_NOTICES = {
    approaching: {
      title: ROAD_GUARDS,
      description: "На обратном пути показались стражники. Они идут вам навстречу и пока вас не заметили."
    },
    noticed: {
      title: "Вас заметили",
      description: "Стражники преградили дорогу к выходу и требуют остановиться."
    },
    cache: {
      title: "Тайник",
      description: "Среди камней виден спрятанный свёрток. Чтобы обыскать нишу, придётся потратить свет. В тайнике может быть ловушка."
    }
  };

  function ropeQuestActive(game) {
    return game.maxLight === UPGRADED_LIGHT && !game.hookCrafted && !game.storedRope && !game.carriedRope;
  }

  function eventAt(game, point) {
    if (game.view === "prologue") return prologue.points[point];
    const event = game.expedition?.events[point];
    return Object.hasOwn(EXPEDITION_EVENTS, event) ? EXPEDITION_EVENTS[event] : undefined;
  }

  function expeditionMarker(game, point) {
    if (!game.explored.has(point)) return "unknown";
    if (game.crateLocation === point) return "crate";
    const event = eventAt(game, point);
    if (game.resolved.has(point)) return event?.amulet && !game.amulet ? "amulet" : "empty";
    if (event?.rope) return "rope";
    if (event?.enemy) return "enemy";
    if (event?.cache) return "cache";
    return event?.metal ? "metal" : "empty";
  }

  function guardsBlocking(game) {
    return Boolean(game.expedition?.guards);
  }

  function cacheAwaitingChoice(game) {
    return !game.battle && game.explored.has(game.point) && !game.resolved.has(game.point) &&
      eventAt(game, game.point)?.cache === true;
  }

  function expeditionDecisionRequired(game) {
    return guardsBlocking(game) || cacheAwaitingChoice(game);
  }

  function pendingExpeditionEvent(game) {
    const trip = game.expedition;
    if (!trip) return null;
    if (trip.guards && trip.guards !== trip.acknowledgedGuards) return trip.guards;
    return !trip.acknowledgedCache && cacheAwaitingChoice(game) ? "cache" : null;
  }

  function checkReturnEncounter(game, point, map, random = Math.random) {
    const trip = game.expedition;
    if (!trip) return false;
    if (!trip.visited.includes(point)) {
      trip.visited.push(point);
      return false;
    }
    if (trip.seenEvent || trip.returnChecked) return false;
    const skipped = trip.visited.filter(id => id !== map.start && !game.explored.has(id)).length;
    if (skipped < 2) return false;
    trip.returnChecked = true;
    if (random() >= RETURN_ENCOUNTER_CHANCE) return false;
    ensureSpecial(trip, "roadGuards");
    trip.guards = "approaching";
    game.lastResult = "На обратном пути вы замечаете стражников. Они идут в вашу сторону.";
    return true;
  }

  function explorePoint(game) {
    const map = currentMap(game);
    if (!map || game.battle || guardsBlocking(game) || game.selected !== game.point || game.explored.has(game.point)) return false;
    game.explored.add(game.point);
    if (game.expedition) {
      const event = eventAt(game, game.point);
      const crate = game.crateLocation === game.point;
      if (event || crate) game.expedition.seenEvent = true;
      game.lastResult = crate ? "Вы нашли квестовый ящик." : event?.text ?? "Вы осмотрели точку. Здесь ничего не произошло.";
    } else {
      game.lastResult = `Вы осмотрели точку «${map.points[game.point].name}».`;
    }
  }

  function cacheActionStatus(game, search) {
    const cost = search ? CACHE_LIGHT_COST : 0;
    const enoughLight = !search || game.light > cost;
    const allowed = cacheAwaitingChoice(game) && !pendingExpeditionEvent(game) && enoughLight;
    return { allowed, cost, enoughLight };
  }

  function resolveCache(game, search) {
    const { allowed, cost } = cacheActionStatus(game, search);
    if (!allowed) return false;
    const encounter = game.expedition.encounters[game.point];
    if (!finishEncounter(game, encounter, search ? "searched" : "skipped")) return false;
    game.resolved.add(game.point);
    if (!search) {
      game.lastResult = "Вы прошли мимо тайника.";
      return;
    }

    game.light -= cost;
    const spentLight = `Свет −${cost}.`;
    const { metal, trap } = encounter.loot;
    if (metal) {
      game.lastResult = `В тайнике найдено ${metal} металла. ${spentLight}`;
      return;
    }
    if (trap) {
      const damage = Math.min(game.health, trap);
      game.health -= damage;
      const result = `Сработала ловушка. Здоровье −${damage}. ${spentLight}`;
      if (game.health === 0) return failTrip(game, `${result} Вы потеряли сознание.`);
      game.lastResult = result;
      return;
    }
    game.lastResult = `Тайник оказался пуст. ${spentLight}`;
  }

  function startFight(game) {
    const event = eventAt(game, game.point);
    if (!event?.enemy || game.battle || guardsBlocking(game) || !game.explored.has(game.point) || game.resolved.has(game.point)) return false;
    const encounter = game.expedition.encounters[game.point];
    if (!encounter || ![null, "withdrawn"].includes(encounter.outcome)) return false;
    encounter.outcome = null;
    beginBattle(game, {
      name: encounter.enemy,
      encounterId: encounter.encounterId,
      from: game.previousPoint,
      intent: game.region === "quarry" ? "attack" : event.openingIntent
    });
    game.lastResult = `${event.enemy} вступает в бой.`;
  }

  function hideFromGuards(game, random = Math.random) {
    if (game.expedition?.guards !== "approaching") return false;
    const roll = random();
    if (roll < 0.65) finishEncounter(game, ensureSpecial(game.expedition, "roadGuards"), "bypassed");
    if (roll < 0.5) {
      game.expedition.guards = null;
      game.lastResult = "Вы спрятались. Стражники прошли мимо.";
    } else if (roll < 0.65) {
      game.expedition.guards = null;
      game.lastResult = "Стражники заметили вас, но пропустили дальше.";
    } else {
      game.expedition.guards = "noticed";
      game.lastResult = "Стражники заметили вас и преградили дорогу.";
    }
  }

  function fightGuards(game) {
    if (!guardsBlocking(game)) return false;
    const encounter = ensureSpecial(game.expedition, "roadGuards");
    if (encounter.outcome !== null) return false;
    const started = beginBattle(game, {
      encounterId: encounter.encounterId, name: encounter.enemy, intent: game.region === "quarry" ? "attack" : "guard", roadGuards: true
    });
    if (!started) return false;
    game.expedition.guards = null;
    game.lastResult = "Вы вступили в бой с дорожными стражниками.";
  }

  function bribeActionStatus(game) {
    const cost = GUARD_BRIBE;
    const canAfford = game.cargo + game.metal >= cost;
    const allowed = game.expedition?.guards === "noticed" && !pendingExpeditionEvent(game) && canAfford;
    return { allowed, cost, canAfford };
  }

  function bribeGuards(game) {
    const { allowed, cost } = bribeActionStatus(game);
    if (!allowed) return false;
    if (!finishEncounter(game, ensureSpecial(game.expedition, "roadGuards"), "bypassed")) return false;
    const carried = Math.min(game.cargo, cost);
    game.cargo -= carried;
    game.metal -= cost - carried;
    game.expedition.guards = null;
    game.lastResult = `Стражники пропустили вас за ${cost} металла.`;
  }

  function canDetourGuards(game) {
    return game.light > GUARD_DETOUR_LIGHT || (game.light === GUARD_DETOUR_LIGHT && game.point === currentMap(game)?.exit);
  }

  function detourGuards(game) {
    if ((!guardsBlocking(game) && !game.battle?.roadGuards) || !canDetourGuards(game)) return false;
    const encounter = ensureSpecial(game.expedition, "roadGuards");
    if (!finishEncounter(game, encounter, "bypassed")) return false;
    game.light -= GUARD_DETOUR_LIGHT;
    game.expedition.guards = null;
    endBattle(game);
    game.lastResult = `Вы обошли стражников. Свет −${GUARD_DETOUR_LIGHT}.`;
  }

  function acknowledgeExpeditionEvent(game) {
    const stage = pendingExpeditionEvent(game);
    if (!stage) return false;
    if (stage === "cache") game.expedition.acknowledgedCache = true;
    else game.expedition.acknowledgedGuards = stage;
    return true;
  }

  module.exports = {
    GUARD_DETOUR_LIGHT,
    ROAD_GUARDS,
    CACHE_CHANCE,
    EXPEDITION_NOTICES,
    EXPEDITION_EVENTS,
    ropeQuestActive,
    eventAt,
    expeditionMarker,
    guardsBlocking,
    cacheAwaitingChoice,
    expeditionDecisionRequired,
    pendingExpeditionEvent,
    checkReturnEncounter,
    explorePoint,
    cacheActionStatus,
    resolveCache,
    startFight,
    hideFromGuards,
    fightGuards,
    bribeActionStatus,
    bribeGuards,
    canDetourGuards,
    detourGuards,
    acknowledgeExpeditionEvent
  };
});
