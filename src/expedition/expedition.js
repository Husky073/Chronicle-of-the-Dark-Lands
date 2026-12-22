"use strict";

function createExpedition(game, legacy = false, random = Math.random) {
  const map = regions[game.region];
  const enemy = game.region === "forest" ? "forestEnemy" : "quarryEnemy";
  const events = {};
  if (game.region === "quarry") {
    if (ropeQuestActive(game)) events.shaft = "rope";
    if (!game.amulet) events.fight = "amulet";
  }
  if (legacy) {
    events.resource = "metal";
    events.fight ??= enemy;
    if (game.region === "quarry" && !events.shaft && game.explored.has("shaft") && !game.resolved.has("shaft")) {
      events.shaft = "metal";
    }
  } else {
    const available = Object.keys(map.points).filter(point =>
      point !== map.exit && point !== game.crateLocation && !Object.hasOwn(events, point)
    );
    const resourceEvent = random() < CACHE_CHANCE ? "cache" : "metal";
    for (const event of [resourceEvent, enemy]) {
      const [point] = available.splice(Math.floor(random() * available.length), 1);
      if (point) events[point] = event;
    }
  }
  const visited = [...new Set([map.start, ...game.explored, game.previousPoint, game.point])]
    .filter(point => Object.hasOwn(map.points, point));
  const seenEvent = legacy && (Boolean(game.battle) || game.cargo > 0 || game.carriedRope ||
    game.amulet === "carried" || game.crateLocation === "carried" ||
    [...game.explored].some(point => Object.hasOwn(events, point) || point === game.crateLocation));
  return { events, visited, seenEvent, returnChecked: false, guards: null, acknowledgedGuards: null, acknowledgedCache: false };
}

function canDepart(game) {
  return game.health > 0 && game.light > 0;
}

function startExpedition(game, random = Math.random) {
  if (game.view !== "location-map" || !Object.hasOwn(regions, game.selected) || !canDepart(game)) return;
  game.region = game.selected;
  const map = regions[game.region];
  game.view = "region";
  game.oilUsed = false;
  game.crateLocation = game.region === "forest" && crateQuestActive(game) ? "warehouse" : null;
  game.point = map.start;
  game.selected = game.point;
  game.previousPoint = null;
  game.expedition = createExpedition(game, false, random);
  game.lastResult = `Началась вылазка в регион «${map.title}».`;
}

function enterHub(game, message) {
  // Keep the saved view shared by villages and camps.
  game.view = "camp";
  game.campSection = null;
  game.point = null;
  game.battle = null;
  game.cargo = 0;
  game.crateLocation = null;
  game.carriedRope = false;
  game.expedition = null;
  if (game.amulet === "carried") game.amulet = null;
  game.explored.clear();
  game.resolved.clear();
  game.lastResult = message;
}

function canReturnToHub(game) {
  return game.view === "region" && game.point === currentMap(game).exit && !game.battle && !expeditionDecisionRequired(game);
}

function finishExpedition(game) {
  if (!canReturnToHub(game)) return;
  const loot = expeditionLoot(game);
  const metal = carriedMetal(game);
  const deliveredCrate = carryingCrate(game);
  const deliveredAmulet = game.amulet === "carried";
  const firstCrate = deliveredCrate && !game.crateDelivered;
  game.metal += metal;
  if (metal > 0) game.recovered = true;
  if (game.carriedRope) game.storedRope = true;
  if (deliveredAmulet) game.amulet = "stored";
  if (firstCrate) game.crateDelivered = true;
  const hub = hubForRegion(game.region);
  let message = loot
    ? `Добыча доставлена ${hub.to} — ${loot}.`
    : `Вы вернулись ${hub.to}.`;
  if (deliveredCrate) {
    const amount = metal === CRATE_METAL ? `${metal} металла` : `${metal} ед. металла`;
    message = `Ящик доставлен. На склад добавлено ${amount}.`;
  }
  if (firstCrate) message += " На карте Сумеречного леса отмечен патруль у моста.";
  if (deliveredAmulet) message += " Экипируйте находку в слоте «Амулет» на вкладке «Герой».";
  enterHub(game, message);
}

function failTrip(game, reason) {
  if (game.view === "prologue") {
    return { nextRun: createGameState(`${reason} Вы снова на тракте с полным фонарём.`) };
  }
  enterHub(game, `${reason} Добыча вылазки потеряна. Подготовьтесь к новой вылазке.`);
}

function fightTurn(game, action, destination, random = Math.random) {
  const battle = game.battle;
  const turn = resolveCombatTurn(game, action, destination);
  if (!turn) return;
  if (turn.outcome === "defeat") {
    return failTrip(game, "Вы потеряли сознание в бою.");
  }
  if (turn.outcome === "continue") {
    game.lastResult = turn.message;
    return;
  }

  const { amuletResult } = turn;
  game.battle = null;
  if (battle.crossing) {
    game.resolved.add(BRIDGE_PATROL);
    game.selected = battle.crossing;
    const crossingResult = `${amuletResult}Патруль побеждён. Переход через мост свободен.`;
    game.lastResult = crossingResult;
    moveTo(game, battle.crossing, crossingResult + " ", random);
    if (game.point !== battle.crossing) game.selected = game.point;
    return;
  }
  game.cargo += 3;
  if (!battle.roadGuards) game.resolved.add(game.point);
  game.selected = game.point;
  game.lastResult = `${amuletResult}Бой выигран. Получено 3 металла.`;
}

function withdraw(game, random = Math.random) {
  if (!game.battle) return;
  if (game.battle.roadGuards) {
    detourGuards(game);
    return;
  }
  if (game.battle.crossing) {
    game.battle = null;
    game.selected = game.point;
    game.lastResult = "Вы отошли от моста на Просеку. Патруль остался на месте.";
    return;
  }
  const back = game.battle.from;
  const edge = links(game, game.point).find(path => path.to === back);
  if (!edge || game.light < edge.light) return;
  game.battle = null;
  return moveTo(game, back, "", random);
}
