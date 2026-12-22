"use strict";

const UPGRADE_COST = 2;
const BRIDGE_COST = 4;
const AMULET_SKILL = "В каждом бою второй удар мечом наносит двойной урон. Вспышка и отдых в счёт не идут.";
const EQUIPMENT = {
  hook: { name: "Крюк", detail: "Короткий спуск из штольни за 1 свет" },
  oil: { name: "Маслёнка", detail: "+2 света один раз за вылазку" }
};

const gameSession = createGameSession();
const uiState = createUIState();

function currentHub(region = gameSession.run.region) {
  return hubForRegion(region);
}

function hubSpots() {
  return elements[currentHub().id + "-spots"];
}

function hubSpotSection(section = gameSession.run.campSection) {
  return currentHub().id === "village" && section === "storage" ? "workshop" : section;
}

function log(message) {
  gameSession.run.lastResult = message;
}

function hasLens() {
  return gameSession.run.maxLight === UPGRADED_LIGHT;
}

function isLightLow() {
  return gameSession.run.light <= 2;
}

function needsLightRefill() {
  return gameSession.run.light < gameSession.run.maxLight;
}

function needsStaminaRest() {
  return gameSession.run.stamina / MAX_STAMINA < 0.8;
}

function isStaminaCritical() {
  return gameSession.run.stamina / MAX_STAMINA < 0.25;
}

function needsHubRest() {
  return gameSession.run.health < MAX_HEALTH || needsLightRefill() || gameSession.run.stamina < MAX_STAMINA;
}

function restAtHub() {
  const { run: state } = gameSession;
  if (state.view !== "camp" || state.campSection !== "fire" || !needsHubRest()) return;
  state.health = MAX_HEALTH;
  state.light = state.maxLight;
  state.stamina = MAX_STAMINA;
  log(`${currentHub().restPlace} восстановлены здоровье, свет и запас сил.`);
}

function applyUpgrade() {
  const { run: state } = gameSession;
  if (state.view !== "camp" || state.campSection !== currentHub().lensSection ||
      !state.recovered || hasLens() || state.metal < UPGRADE_COST) return;
  state.metal -= UPGRADE_COST;
  state.maxLight = UPGRADED_LIGHT;
  log(`Линза установлена. Ёмкость фонаря выросла с 5 до 7. ${currentHub().restPlace} можно пополнить свет.`);
}

function restoreBridge() {
  const { run: state } = gameSession;
  if (state.view !== "camp" || state.campSection !== currentHub().bridgeSection || state.bridgeRestored || state.metal < BRIDGE_COST) return;
  state.metal -= BRIDGE_COST;
  state.bridgeRestored = true;
  log("Мост в Сумеречном лесу восстановлен. Между Опушкой и Просекой открыт прямой переход.");
}

function craftHook() {
  const { run: state } = gameSession;
  if (state.view !== "camp" || state.campSection !== "workshop" || !state.storedRope || state.hookCrafted) return;
  state.storedRope = false;
  state.hookCrafted = true;
  log("Крюк собран.");
}

function equip(item) {
  const { run: state } = gameSession;
  if (state.view !== "camp" || !state.hookCrafted || !Object.hasOwn(EQUIPMENT, item)) return;
  state.equipment = item;
}

function equipAmulet() {
  const { run: state } = gameSession;
  if (state.view !== "camp" || state.amulet !== "stored") return;
  state.amulet = "equipped";
  log(`Экипирован ${AMULET_NAME.toLowerCase()}.`);
}

function isRegionalDestination(id) {
  return Object.hasOwn(regions, id) || Object.hasOwn(SETTLEMENTS, id);
}

function select(value) {
  const { run: state } = gameSession;
  if (state.battle || expeditionDecisionRequired(state)) return;
  const points = currentMap(state)?.points;
  if (state.view === "location-map" ? isRegionalDestination(value) : points && Object.hasOwn(points, value)) {
    state.selected = value;
  }
}

const actions = {
  select,
  move: to => moveTo(gameSession.run, to),
  explore: () => explorePoint(gameSession.run),
  searchCache: () => resolveCache(gameSession.run, true),
  skipCache: () => resolveCache(gameSession.run, false),
  clear: () => clearRubble(gameSession.run),
  collect: () => collect(gameSession.run),
  takeAmulet: () => takeAmulet(gameSession.run),
  takeCrate: () => takeCrate(gameSession.run),
  leaveCrate: () => leaveCrate(gameSession.run),
  fight: () => startFight(gameSession.run),
  hideFromGuards: () => hideFromGuards(gameSession.run),
  fightGuards: () => fightGuards(gameSession.run),
  bribeGuards: () => bribeGuards(gameSession.run),
  detourGuards: () => detourGuards(gameSession.run),
  quarryStep: cell => fightTurn(gameSession.run, "step", cell),
  quarrySkip: () => fightTurn(gameSession.run, "skip"),
  strike: () => fightTurn(gameSession.run, "strike"),
  flare: () => fightTurn(gameSession.run, "flare"),
  recoverStamina: () => fightTurn(gameSession.run, "rest"),
  withdraw: () => withdraw(gameSession.run),
  locationMap: () => {
    if (gameSession.run.view === "settlement") {
      gameSession.run.view = "location-map";
      gameSession.run.campSection = null;
      return;
    }
    if (gameSession.run.view !== "camp") return;
    gameSession.run.view = "location-map";
    gameSession.run.selected = hasLens() && !gameSession.run.hookCrafted ? "quarry" : gameSession.run.region;
  },
  visitSettlement: id => visitSettlement(gameSession.run, id),
  enter: () => startExpedition(gameSession.run),
  return: () => finishExpedition(gameSession.run),
  camp: () => {
    if (gameSession.run.view === "region") finishExpedition(gameSession.run);
    else if (["location-map", "camp", "settlement"].includes(gameSession.run.view)) {
      gameSession.run.view = "camp";
      gameSession.run.campSection = null;
    }
  },
  hubSection: section => {
    if (gameSession.run.view === "camp" && Object.hasOwn(currentHub().sections, section)) gameSession.run.campSection = section;
  },
  rest: restAtHub,
  upgrade: applyUpgrade,
  bridge: restoreBridge,
  craft: craftHook,
  equip,
  equipAmulet,
  oil: () => useOil(gameSession.run)
};

function describeMap() {
  const { run: state } = gameSession;
  const map = currentMap(state);
  const point = map.points[state.selected];
  const current = state.point === state.selected;
  const edge = links(state, state.point, map).find(path => path.to === state.selected);
  const blocked = edge && routeBlocked(state, edge.kind);
  const resolved = state.resolved.has(state.selected);
  const explored = state.explored.has(state.selected);
  const buttons = [];
  const rows = [];
  const event = explored ? eventAt(state, state.selected) : undefined;
  const rope = event?.rope && !resolved;
  const amulet = event?.amulet && resolved && !state.amulet;
  const crate = explored && state.crateLocation === state.selected;
  let text = !resolved && event?.text && state.lastResult !== event.text ? event.text : point.text;
  if (crate) text = `В ящике ${CRATE_METAL} металла. Пока вы его несёте, каждый переход стоит на ${CRATE_TRAVEL_LIGHT} свет больше.`;

  if (state.view === "region") {
    const back = routeToExit(state, map);
    rows.push(["До выхода", back.light ? lightAmount(back.light) : "Вы у выхода", back.light > state.light ? "danger" : ""]);
    const loot = expeditionLoot(state);
    rows.push(["Добыча на руках", loot || "Пусто", loot ? "good" : ""]);
    if (crate) {
      const loadedBack = routeToExit(state, map, { from: state.selected, loaded: true }).light;
      rows.push(["До выхода с ящиком", lightAmount(loadedBack)]);
      if (current) {
        const total = CRATE_PICKUP_LIGHT + loadedBack;
        rows.push(["Подъём и путь назад", lightAmount(total), total > state.light ? "danger" : ""]);
      }
    }
    if (state.region === "quarry" && state.selected === "shaft") {
      rows.push(hookEquipped(state) ? ["Короткий спуск к выходу", "1 свет", "good"] : ["Короткий спуск к выходу", "Нужен крюк"]);
      if (current && rope) {
        const total = 1 + back.light;
        rows.push(["Сбор и путь к выходу", lightAmount(total), total > state.light ? "danger" : ""]);
      }
    }
  } else {
    rows.push(["Вы находитесь", map.points[state.point].name]);
    if (state.cargo) rows.push(["Добыча на руках", `${state.cargo} металла`, "good"]);
  }

  if (current && !explored) {
    text = state.view === "region"
      ? "Что ждёт в этой точке, станет известно после исследования."
      : "Исследуйте локацию, чтобы открыть местные действия, или выберите следующий переход.";
    buttons.push(button("Исследовать локацию", "explore", { primary: true }));
  }
  if (current && explored && crate) {
    buttons.push(button("Поднять ящик", "takeCrate", {
      detail: resourceCost("light", lightAmount(CRATE_PICKUP_LIGHT)), primary: true, disabled: state.light < CRATE_PICKUP_LIGHT
    }));
  }
  if (current && !resolved && (event?.metal || rope)) {
    const cost = state.view === "region" ? 1 : 0;
    buttons.push(button(rope ? "Взять трос" : "Собрать металл", "collect", {
      detail: cost ? resourceCost("light", lightAmount(cost)) : "Металл +1", primary: !crate, disabled: state.light < cost
    }));
  }
  if (current && amulet) {
    text = `В тайнике стража лежит амулет. Его можно экипировать ${currentHub().at}.`;
    buttons.push(button("Забрать амулет", "takeAmulet", { primary: true }));
  }
  if (current && event?.enemy && !resolved) {
    buttons.push(button("Начать бой", "fight", { detail: "Металл +3", primary: !crate }));
  }
  if (current && explored && state.view === "prologue" && state.point === "rubble" && !resolved) {
    buttons.push(button("Разобрать завал", "clear", { detail: "Свет −1", primary: true, disabled: state.light < 1 }));
  }
  if (edge) {
    const willGoDark = state.light === edge.light && state.selected !== map.exit;
    if (willGoDark) rows.push(["Риск", "Фонарь погаснет", "danger"]);
    let label = blocked ? "Путь закрыт завалом" : "Идти к точке";
    if (edge.kind === "descent") label = blocked ? "Для спуска нужен крюк" : "Спуститься с крюком";
    if (edge.kind === "bridge") {
      label = blocked ? "Мост разрушен" : "Перейти по мосту";
      if (!blocked && isLoadedBridgeReturn(state, edge)) {
        if (bridgePatrolWaiting(state)) {
          label = "Вступить в бой с патрулём";
          rows.push(["Обратный переход", "Бой с патрулём", "danger"]);
        } else if (!state.crateDelivered) {
          rows.push(["Патруль на мосту", "Появится после сдачи первого ящика"]);
        } else {
          rows.push(["Патруль на мосту", "Побеждён в этой вылазке", "good"]);
        }
      }
    }
    const detail = state.view === "region" ? resourceCost("light", lightAmount(edge.light)) : `Свет −${edge.light}`;
    buttons.push(button(label, "move", {
      detail, value: state.selected, primary: true, disabled: blocked || state.light < edge.light
    }));
  }

  const canLeave = state.view === "region" && state.point === map.exit;
  if (canLeave) buttons.push(button(`Вернуться ${currentHub().to}`, "return", { primary: current && explored && !crate, detail: expeditionLoot(state) }));

  if (current && explored && resolved && !crate && !amulet) text = "Здесь всё собрано. Выберите следующий переход.";
  else if (state.view === "region" && explored && !event && !crate) text = "Здесь ничего не обнаружено.";
  if (!current) {
    if (!edge) text += " Сначала подойдите к соседней точке.";

    buttons.push(button("К текущей точке", "select", { value: state.point }));
  }

  const directions = current ? links(state, state.point, map).map(edge => {
    let detail = `${edge.light}`;
    if (routeBlocked(state, edge.kind)) detail = "Закрыто";
    else if (state.view === "region") detail = resourceCost("light", lightAmount(edge.light));
    return button(map.points[edge.to].name, "select", { value: edge.to, detail });
  }) : [];
  return { label: current ? "Вы здесь" : "Точка маршрута", title: point.name, text, rows, buttons, directions };
}

function describeCamp(hub) {
  return describeHubSection(gameSession.run, hub, {
    needsRest: needsHubRest(),
    suppliesQuest: () => describeQuests().find(quest => quest.id === "supplies"),
    equipmentOptions: () => renderEquipmentOptions(gameSession.run, hub),
    lensInstalled: hasLens()
  });
}

function describeQuests() {
  const { run: state } = gameSession;
  const hub = currentHub();
  const village = hub.id === "village";
  const onTrail = state.view === "prologue";
  const trail = {
    id: "trail",
    title: "Северный тракт",
    done: !onTrail,
    status: onTrail ? "В пути" : "Выполнено",
    text: onTrail ? "Доберитесь до деревни по Северному тракту." : "Вы добрались до деревни.",
    target: { sites: { prologue: [prologue.exit] } }
  };
  if (!trail.done) return [trail];

  const metal = carriedMetal(state);
  const lensReady = state.recovered && state.metal >= UPGRADE_COST;
  const lensDelivery = metal > 0 && state.metal + metal >= UPGRADE_COST;
  const lensTarget = lensReady || lensDelivery ? { campSection: hub.lensSection, action: "upgrade" } : { explore: true };
  const bridgeReady = state.metal >= BRIDGE_COST;
  const bridgeDelivery = metal > 0 && state.metal + metal >= BRIDGE_COST;
  const bridgeTarget = bridgeReady || bridgeDelivery ? { campSection: hub.bridgeSection, action: "bridge" } : { explore: true };
  const crateTarget = { sites: { forest: [state.crateLocation ?? "warehouse"] } };
  const droppedCrate = state.crateLocation !== "warehouse" && regions.forest.points[state.crateLocation];

  return [
    trail,
    {
      id: "lens", title: "Линза фонаря", done: hasLens(),
      status: hasLens() ? "Выполнено" : lensReady ? "К установке" : lensDelivery ? "Доставка металла" : "Сбор металла",
      text: hasLens() ? `Ёмкость фонаря выросла до ${UPGRADED_LIGHT} единиц света.`
        : lensReady ? `Установите линзу ${village ? "у алхимика" : "в мастерской"}.`
          : lensDelivery ? `Донесите собранный металл до ${hub.genitive}.`
            : `Принесите ${hub.to} ${UPGRADE_COST} металла для линзы.`,
      target: lensTarget
    },
    {
      id: "rope", title: "Трос из штольни", done: state.hookCrafted,
      status: state.hookCrafted ? "Выполнено" : state.storedRope ? "К сборке"
        : state.carriedRope ? "Доставка троса" : hasLens() ? "В работе" : "После линзы",
      text: state.hookCrafted ? "Крюк собран. Возьмите его в вылазку для короткого спуска из штольни."
        : state.storedRope ? `Трос в кладовой. Соберите крюк ${village ? "у ремесленника" : "в мастерской"}.`
          : state.carriedRope ? `Донесите трос до ${hub.genitive}.`
            : hasLens() ? `Возьмите трос в нижней штольне Седого карьера и вернитесь ${hub.to}.`
              : "Сначала установите линзу для вылазки в нижнюю штольню.",
      target: state.storedRope || state.carriedRope ? { campSection: "workshop", action: "craft" }
        : hasLens() ? { sites: { quarry: ["shaft"] } } : lensTarget
    },
    {
      id: "supplies", title: "Дорога снабжения", done: state.crateDelivered,
      status: state.crateDelivered ? "Выполнено" : carryingCrate(state) ? "Доставка ящика"
        : droppedCrate || state.bridgeRestored ? "Поиск ящика" : "Подготовка",
      text: state.crateDelivered ? `Первый ящик доставлен ${hub.to}. Теперь мост охраняет патруль.`
        : carryingCrate(state) ? `Донесите ящик до выхода и вернитесь ${hub.to}.`
          : droppedCrate ? `Заберите оставленный ящик в точке «${droppedCrate.name}».`
            : state.bridgeRestored ? `Доставьте ящик с Дальнего склада ${hub.to}.`
              : `Восстановите мост к Просеке ${village ? "у кузнеца " : ""}за ${BRIDGE_COST} металла, затем доставьте ящик с Дальнего склада.`,
      target: carryingCrate(state) ? { campSection: "storage" } : droppedCrate || state.bridgeRestored ? crateTarget : bridgeTarget
    }
  ];
}

function describeLocationMap() {
  const { run: state } = gameSession;
  const hub = currentHub();
  if (Object.hasOwn(SETTLEMENTS, state.selected)) return describeSettlementPreview(state.selected, hub);
  const region = regions[state.selected];
  const rows = [["Сбор", "+2 металла"], ["Бой", "+3 металла"]];
  if (state.selected === "quarry") {
    if (!state.amulet) rows.push(["Артефакт", "Нижний склад"]);
    if (hookEquipped(state)) rows.push(["Спуск из штольни", "Открыт", "good"]);
    else if (state.hookCrafted) rows.push(["Спуск из штольни", "Нужен крюк"]);
    else if (ropeQuestActive(state)) rows.push(["Нижняя штольня", "Трос · маршрут на 7 ед. света"]);
  } else {
    rows.push(["Мост к Просеке", state.bridgeRestored ? "Восстановлен" : "Разрушен", state.bridgeRestored ? "good" : ""]);
    if (crateQuestActive(state)) rows.push(["Дальний склад", `Квестовый ящик · ${CRATE_METAL} металла`]);
    if (bridgePatrolWaiting(state)) rows.push(["Патруль на мосту", "Перехватывает добычу на обратном пути", "danger"]);
  }
  return {
    preview: state.selected,
    title: region.title,
    text: canDepart(state) ? region.text : `Для вылазки нужно восстановить свет и здоровье ${hub.restPlace.toLowerCase()}.`,
    rows,
    buttons: [
      button("Войти в локацию", "enter", { primary: true, disabled: !canDepart(state) }),
      button(`Назад ${hub.to}`, "camp")
    ]
  };
}

function describeCache() {
  const { light: back } = routeToExit(gameSession.run);
  const canSearch = gameSession.run.light > CACHE_LIGHT_COST;
  const note = !canSearch ? "После обыска фонарь погаснет"
    : gameSession.run.light - CACHE_LIGHT_COST < back ? "Света может не хватить на обратный путь" : "";
  return {
    label: "Находка", title: EXPEDITION_NOTICES.cache.title, notice: "cache",
    rows: [["До выхода", lightAmount(back)]],
    buttons: [
      button("Обыскать тайник", "searchCache", {
        detail: resourceCost("light", lightAmount(CACHE_LIGHT_COST)), primary: true, disabled: !canSearch, note
      }),
      button("Пройти мимо", "skipCache")
    ]
  };
}

function describeGuards() {
  const { run: state } = gameSession;
  const noticed = state.expedition.guards === "noticed";
  const buttons = [button("Вступить в бой", "fightGuards")];
  if (noticed) {
    const canBribe = state.cargo + state.metal >= GUARD_BRIBE;
    buttons.unshift(button("Откупиться", "bribeGuards", {
      detail: resourceCost("metal", `${GUARD_BRIBE} металла`), primary: true, disabled: !canBribe,
      note: canBribe ? "" : "Недостаточно металла"
    }));
  } else {
    buttons.unshift(button("Спрятаться", "hideFromGuards", { primary: true }));
  }
  const canDetour = canDetourGuards(state);
  const detourNote = state.light < GUARD_DETOUR_LIGHT ? "Недостаточно света" : "Не хватит света на путь к выходу";
  buttons.push(button("Обойти стражу", "detourGuards", {
    detail: resourceCost("light", lightAmount(GUARD_DETOUR_LIGHT)), disabled: !canDetour, note: canDetour ? "" : detourNote
  }));
  return { label: "Обратный путь", title: ROAD_GUARDS, notice: state.expedition.guards, rows: [], buttons };
}

function battleViewOptions() {
  return {
    retreat: links(gameSession.run, gameSession.run.point).find(edge => edge.to === gameSession.run.battle.from),
    guardDetour: { light: GUARD_DETOUR_LIGHT, allowed: canDetourGuards(gameSession.run) }
  };
}

function renderCombatHud() {
  const screen = elements["quarry-combat"];
  screen.hidden = !isQuarryBattle(gameSession.run);
  if (!screen.hidden) renderQuarryCombat(elements, gameSession.run, { ...battleViewOptions(), oilAction: renderOilAction() });
}

function renderOilAction() {
  const { run: state } = gameSession;
  if (state.view !== "region" || state.equipment !== "oil") return "";
  const restored = Math.min(OIL_LIGHT, state.maxLight - state.light);
  const detail = state.oilUsed ? "Пусто" : restored ? `Свет +${restored}` : "Фонарь полон";
  return button("Долить масло", "oil", { detail, disabled: !canUseOil(state) });
}

function heroViewOptions(hub = currentHub()) {
  return { hub, lensInstalled: hasLens(), selectedSlot: uiState.selectedHeroSlot, regionName: blackwood.name };
}

function renderDetails() {
  const { run: state } = gameSession;
  const body = elements["details-body"];
  if (pendingExpeditionEvent(state)) {
    const map = currentMap(state);
    const { light } = routeToExit(state, map);
    body.innerHTML = `<header class="details-heading">
      <div class="kicker">Вы здесь</div>
      <div class="details-title"><h3>${map.points[state.point].name}</h3></div>
    </header>
    <ul class="status-list">${statusRow(["До выхода", light ? lightAmount(light) : "Вы у выхода", light > state.light ? "danger" : ""])}</ul>`;
    return;
  }
  if (uiState.heroOpen) {
    body.innerHTML = renderHeroDetails(state, heroViewOptions());
    return;
  }
  const hub = currentHub();
  const result = state.lastResult ? '<p class="action-result"></p>' : "";
  const show = markup => showActionPanel(body, markup, state.lastResult);
  if (uiState.worldMapOpen) {
    show(`<section class="world-summary" aria-labelledby="world-region-title">
      <div class="world-region-preview" aria-hidden="true"></div>
      <h3 id="world-region-title">${blackwood.name}</h3>
      <p class="description">${HUBS[blackwood.hub].title}, Сумеречный лес и Седой карьер.</p>
      ${result}
      ${button("Открыть", "locationMap", { primary: true })}
    </section>`);
    return;
  }

  if (state.view === "settlement") {
    show(renderSettlementDetails(state, blackwood.name));
    return;
  }

  const inCamp = state.view === "camp";
  const campMap = inCamp && hub.id === "camp" ? button("На карту", "worldMap", { primary: true }) : "";
  if (inCamp && state.campSection === null) {
    show(renderHubPrompt(hub, needsHubRest(), result, campMap));
    return;
  }

  let details;
  if (state.battle) details = describeBattle(state, routeToExit(state), battleViewOptions());
  else if (guardsBlocking(state)) details = describeGuards();
  else if (cacheAwaitingChoice(state)) details = describeCache();
  else if (inCamp) details = describeCamp(hub);
  else if (state.view === "location-map") details = describeLocationMap();
  else details = describeMap();
  if (inCamp) addHubBridgeDetails(details, state, hub, hasLens());
  if (state.equipment && (state.view === "location-map" || state.view === "region")) {
    details.rows.unshift(["Снаряжение", EQUIPMENT[state.equipment].name]);
  }
  if (carryingCrate(state) && !cacheAwaitingChoice(state)) {
    details.rows.push(["Ящик", `Переходы +${CRATE_TRAVEL_LIGHT} свет`]);
    details.buttons.push(button("Оставить ящик", "leaveCrate"));
  }
  const feedback = details.notice ? `<div class="expedition-notice" data-stage="${details.notice}">
      <span class="expedition-event-icon" aria-hidden="true"></span><p>${EXPEDITION_NOTICES[details.notice].description}</p>
    </div>` : result;
  show(renderActionPanel(details, { inCamp, campMap, feedback, oilAction: renderOilAction() }));
}

function trackedQuest() {
  return findTrackedQuest(describeQuests(), uiState.questJournal);
}

function renderQuestJournal() {
  renderQuestHints(renderQuestList(elements, uiState.questJournal, describeQuests()));
}

function questHintPoints(target) {
  const { run: state } = gameSession;
  if (!target) return [];
  const scene = elements.scene.dataset.scene;
  if (scene === "world-map") return ["locationMap"];
  if (scene === "camp") {
    if (target.campSection) return [hubSpotSection(target.campSection), target.campSection];
    if (!canDepart(state)) return ["fire"];
    return [currentHub().id === "village" ? "locationMap" : "worldMap"];
  }
  if (scene === "location-map") {
    if (target.campSection) return ["camp"];
    if (target.explore) return Object.keys(regions);
    return Object.entries(target.sites).filter(([, points]) => points.length).map(([region]) => region);
  }
  if (scene === "prologue") return target.sites?.prologue ?? [];
  if (scene === "region") {
    if (expeditionDecisionRequired(state)) return [];
    if (target.explore) {
      return [...state.explored].filter(id => {
        const event = eventAt(state, id);
        return !state.resolved.has(id) && (event?.metal || event?.enemy);
      });
    }
    const points = target.sites?.[state.region];
    if (points?.length) return points;
    const exit = currentMap(state).exit;
    return state.point === exit ? [exit, "return"] : [exit];
  }
  return [];
}

function renderQuestHints(target = trackedQuest()?.target) {
  const points = questHintPoints(target);
  const pins = [...elements.pins.querySelectorAll("button")];
  const spots = [...hubSpots().querySelectorAll("[data-camp-section]")];
  const villageExit = elements["village-region-exit"];
  const actions = [...elements["details-body"].querySelectorAll("button[data-action]")].filter(control => !control.disabled);
  if (!uiState.heroOpen && !elements["village-spots"].hidden) actions.push(villageExit);
  const workshopAction = elements.scene.dataset.scene === "camp" && target?.action && target.campSection === gameSession.run.campSection
    ? actions.find(control => control.dataset.action === target.action) : null;
  const next = nextStepControl(points, actions, pins, spots, workshopAction);
  const buttons = [...pins, ...spots, ...actions];
  for (const control of buttons) {
    const { action, value, campSection } = control.dataset;
    const point = campSection ?? (action === "hubSection" || (action === "select" && pins.includes(control)) ? value : action);
    const marked = !control.disabled && (control === workshopAction || points.includes(point));
    const marker = control === villageExit ? villageExit.lastElementChild : control;
    marker.toggleAttribute("data-quest-target", marked);
    marker.toggleAttribute("data-next-step", control === next);
    if (marked) control.setAttribute("aria-describedby", "quest-marker-label");
    else control.removeAttribute("aria-describedby");
  }
}

function nextStepControl(points, actions, pins, spots, workshopAction) {
  const { run: state } = gameSession;
  if (expeditionDecisionRequired(state)) return null;
  if (workshopAction) return workshopAction;
  const scene = elements.scene.dataset.scene;
  if (scene === "settlement") return null;
  const findAction = (action, value) => actions.find(control =>
    control.dataset.action === action && (value === undefined || control.dataset.value === value)
  );
  const primary = actions.find(control => control.classList.contains("primary"));

  if (scene === "camp") {
    const spot = spots.find(control => points.includes(control.dataset.campSection))
      ?? (!canDepart(state) ? spots.find(control => control.dataset.campSection === "fire") : null);
    if (spot && spot.dataset.campSection !== state.campSection) return spot;
    return actions.find(control => control.dataset.action === "hubSection" && points.includes(control.dataset.value))
      ?? (points.includes("locationMap") ? findAction("locationMap") : null)
      ?? primary ?? findAction("worldMap") ?? findAction("locationMap");
  }
  if (scene === "location-map" && points.length && !points.includes(state.selected)) {
    if (points.includes("camp")) return findAction("camp");
    const pin = pins.find(control => points.includes(control.dataset.value));
    if (pin) return pin;
  }
  if (scene !== "prologue" && scene !== "region") return primary ?? actions[0];

  const map = currentMap(state);
  const goals = points.filter(point => Object.hasOwn(map.points, point));
  const canTravel = edge => !routeBlocked(state, edge.kind)
    && (edge.light < state.light || (edge.light === state.light && edge.to === map.exit));
  const linksFromHere = links(state, state.point, map).filter(canTravel);
  const selectPoint = point => findAction("select", point) ?? pins.find(control => control.dataset.value === point);

  if (points.includes("return")) return findAction("return");
  const clear = findAction("clear");
  if (clear) return clear;
  if (goals.includes(state.point) && state.selected !== state.point) {
    return selectPoint(state.point);
  }
  if (goals.length && !goals.includes(state.point)) {
    const route = routeToPoints(state, map, goals);
    const edge = linksFromHere.find(link => link.to === route?.next);
    const canReachGoal = route && (route.light < state.light || (route.light === state.light && route.point === map.exit));
    if (edge && canReachGoal) return findAction("move", edge.to) ?? selectPoint(edge.to);
    const oil = findAction("oil");
    if (!canReachGoal && oil) return oil;
  }
  if (primary && (primary.dataset.action !== "move" || linksFromHere.some(edge => edge.to === primary.dataset.value))) {
    return primary;
  }
  if (linksFromHere.length === 1) return selectPoint(linksFromHere[0].to);
  if (linksFromHere.length > 1) return;
  return findAction("oil") ?? findAction("return") ?? findAction("leaveCrate");
}

function currentMapPaths(map) {
  const { run: state } = gameSession;
  return describeMapPaths(map, state, { surcharge: routeSurcharge(carryingCrate(state)), isBlocked: kind => routeBlocked(state, kind) });
}

function drawCurrentMapRoutes() {
  const map = uiState.worldMapOpen || gameSession.run.battle ? null : currentMap(gameSession.run);
  drawMapRoutes(elements.routes, map, map ? currentMapPaths(map) : []);
}

function renderCurrentMap(scene, map, hub) {
  const { run: state } = gameSession;
  let pins = "";
  let legend = "";
  if (scene === "world-map") {
    pins = renderWorldPins();
  } else if (scene === "location-map") {
    pins = renderLocationMapPins(state.selected, hub, SETTLEMENTS, bridgePatrolWaiting(state));
  } else if (map) {
    const expedition = map !== prologue;
    const markers = expedition ? Object.fromEntries(Object.keys(map.points).map(id => [id, expeditionMarker(state, id)])) : {};
    const guards = expedition && guardsBlocking(state);
    const patrol = bridgePatrolWaiting(state);
    pins = renderMapPins(map, state, {
      paths: currentMapPaths(map),
      markers,
      selectionLocked: expeditionDecisionRequired(state),
      patrol,
      guardRoute: guards ? routeToExit(state, map) : null,
      guardStage: state.expedition?.guards
    });
    legend = renderMapLegend(map, {
      markers,
      guardLabel: guards ? ROAD_GUARDS : "",
      canDescend: hookEquipped(state),
      bridgeRestored: state.bridgeRestored,
      hub,
      patrol
    });
  }
  elements.pins.innerHTML = pins;
  elements.legend.innerHTML = legend;
}

function renderScene() {
  const { run: state } = gameSession;
  const map = uiState.worldMapOpen ? null : currentMap(state);
  const battle = uiState.worldMapOpen ? null : state.battle;
  const scene = uiState.worldMapOpen ? "world-map" : battle ? "combat" : state.view;
  const changedScreen = elements.scene.dataset.scene !== scene || elements["hero-panel"].hidden === uiState.heroOpen;
  elements.scene.dataset.scene = scene;
  elements.scene.dataset.region = state.region;
  elements.scene.dataset.settlement = scene === "settlement" ? state.selected : "";
  const location = battle?.crossing ? "Мост к Просеке" : map?.points[state.point]?.name;
  const hub = currentHub();
  const titles = {
    camp: hub.title, settlement: SETTLEMENTS[state.selected]?.title,
    "world-map": "Карта мира", "location-map": blackwood.name
  };
  const sceneTitle = battle ? location : map?.title ?? titles[scene];
  elements["scene-title"].textContent = uiState.heroOpen ? "Герой" : sceneTitle;
  elements["scene-content"].inert = uiState.heroOpen;
  elements["hero-panel"].hidden = !uiState.heroOpen;
  elements["hero-panel"].innerHTML = uiState.heroOpen ? renderHero(state, heroViewOptions(hub)) : "";
  const mapType = { prologue: "карта тракта", "location-map": "карта региона", region: "карта вылазки" }[scene];
  const standaloneTags = { "world-map": sceneTitle, settlement: sceneTitle, combat: "Бой" };
  elements["scene-tag"].innerHTML = mapType
    ? `${sceneTitle}<span class="scene-tag-detail"> · ${mapType}</span>`
    : standaloneTags[scene] ?? "";
  renderCurrentMap(scene, battle ? null : map, hub);
  elements["map-plot"].hidden = ["camp", "combat", "settlement"].includes(scene);
  elements["regional-world-map"].hidden = scene !== "location-map";
  renderSettlementScene(elements, scene, hub, state, blackwood.name);
  if (scene === "camp") renderCurrentHubSpots();
  renderCombatEncounter(elements.encounter, battle);
  drawCurrentMapRoutes();
  if (changedScreen) window.scrollTo(0, 0);
}

function renderCurrentHubSpots() {
  renderHubSpots(hubSpots(), hubSpotSection(), {
    upgraded: hasLens(),
    needsLight: needsLightRefill(),
    lightLow: isLightLow(),
    needsStamina: needsStaminaRest(),
    staminaCritical: isStaminaCritical()
  });
}

function closeCampSection() {
  const { run: state } = gameSession;
  if (state.campSection === null) return;
  state.campSection = null;
  saveProgress();
  if (state.view === "settlement") renderSettlementSpots(elements["settlement-spots"], state);
  else renderCurrentHubSpots();
  renderDetails();
  renderQuestHints();
  elements["details-body"].scrollTop = 0;
}

function render(options) {
  const { run: state } = gameSession;
  updateUIForRun(uiState, state, options);
  renderNavigation(elements, state, currentHub(), uiState, canReturnToHub(state));
  renderHud(elements.hud, state, { lightLow: isLightLow(), carried: carriedMetal(state) });
  renderScene();
  renderCombatHud();
  renderDetails();
  renderObjective(elements.objective, state, currentHub(), { lookingForRope: ropeQuestActive(state), carryingCrate: carryingCrate(state) });
  renderQuestJournal();
  renderProgressButton(progressMode);
  const latest = pendingExpeditionEvent(state) ? "" : [state.lastResult, combatAnnouncement(state)].filter(Boolean).join(" ");
  if (elements.announcement.textContent !== latest) elements.announcement.textContent = latest;
  renderExpeditionEvent();
}

elements.scene.addEventListener("click", event => {
  const { scene } = elements.scene.dataset;
  if (!["camp", "settlement"].includes(scene) || uiState.heroOpen || event.target.closest("#village-region-exit")) return;
  const target = event.target.closest(".camp-hotspot")?.querySelector(".camp-spot");
  if (!target || gameSession.run.campSection === target.dataset.campSection) {
    closeCampSection();
    return;
  }
  gameSession.run.campSection = target.dataset.campSection;
  const atFire = scene === "camp" && gameSession.run.campSection === "fire" && currentHub().id === "camp";
  if (atFire) restAtHub();
  saveProgress(atFire);
  render();
  elements["details-body"].scrollTop = 0;
});

elements.details.addEventListener("click", event => {
  if (!event.target.closest("[data-close-camp]") || !["camp", "settlement"].includes(gameSession.run.view)) return;
  const layer = gameSession.run.view === "settlement" ? elements["settlement-spots"] : hubSpots();
  const currentSpot = layer.querySelector('[aria-pressed="true"]');
  closeCampSection();
  const target = uiState.heroOpen ? elements["hero-panel"] : currentSpot;
  target?.focus({ preventScroll: true });
});

function setHeroOpen(open) {
  if (pendingExpeditionEvent(gameSession.run)) return;
  uiState.heroOpen = open;
  uiState.selectedHeroSlot = null;
  renderNavigation(elements, gameSession.run, currentHub(), uiState, canReturnToHub(gameSession.run));
  renderScene();
  renderDetails();
  renderQuestHints();
  const target = open ? elements["hero-panel"] : elements["nav-hero"];
  target.focus({ preventScroll: true });
}

async function performAction(action, value) {
  if (uiState.quarryAnimationPlaying || pendingExpeditionEvent(gameSession.run) || (isQuarryBattle(gameSession.run) && action === "worldMap")) return false;
  if (action === "worldMap" && gameSession.run.view !== "prologue") {
    render({ showWorldMap: true });
  } else if (Object.hasOwn(actions, action)) {
    const strikeBattle = action === "strike" && isQuarryBattle(gameSession.run) ? gameSession.run.battle : null;
    const strikes = strikeBattle?.swordStrikes;
    const parry = strikeBattle?.intent === "guard";
    const result = actions[action](value);
    if (result?.nextRun) gameSession.replaceRun(result.nextRun);
    saveProgress(true);
    if (strikeBattle && strikeBattle.swordStrikes > strikes) await playQuarryStrike(elements, uiState, parry);
    const changingEquipment = action === "equip" || action === "equipAmulet";
    render(changingEquipment ? { showHero: uiState.heroOpen, showWorldMap: uiState.worldMapOpen } : undefined);
  } else return false;
  return true;
}

function renderExpeditionEvent() {
  const stage = pendingExpeditionEvent(gameSession.run);
  renderExpeditionDialog(elements, stage, EXPEDITION_NOTICES[stage]);
}

function confirmExpeditionEvent() {
  if (!acknowledgeExpeditionEvent(gameSession.run)) return;
  elements["expedition-event-dialog"].close();
  saveProgress();
  renderDetails();
  renderQuestHints();
  const body = elements["details-body"];
  const next = body.querySelector(".action.primary:enabled") ?? body.querySelector(".action:enabled");
  next?.focus({ preventScroll: true });
}

bindHeroControls(elements, {
  isOpen: () => uiState.heroOpen, setOpen: setHeroOpen, refreshDetails: renderDetails,
  toggleSlot: slot => {
    uiState.selectedHeroSlot = slot === uiState.selectedHeroSlot ? null : slot;
    return uiState.selectedHeroSlot;
  }
});
bindQuestJournal(elements, { readJournal: () => uiState.questJournal, readQuests: describeQuests, refreshJournal: renderQuestJournal });
bindExpeditionDialog(elements, { refreshDialog: renderExpeditionEvent, confirmEvent: confirmExpeditionEvent });
bindDepartureDialog(elements, { performAction, canChooseDeparture: () => gameSession.run.view === "location-map" });
bindActionControls(elements, {
  performAction, readGame: () => gameSession.run, pendingEvent: () => pendingExpeditionEvent(gameSession.run),
  warnBeforeDeparture: () => renderDepartureWarning(elements, gameSession.run, currentHub(), {
    lightLow: needsLightRefill(), staminaLow: needsStaminaRest()
  })
});
bindFullscreenControl(elements);

initializeProgress();
new ResizeObserver(drawCurrentMapRoutes).observe(elements["map-plot"]);
render();
