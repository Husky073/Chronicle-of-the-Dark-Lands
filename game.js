ChronicleModules.start(require => {
  "use strict";

  const { isQuarryBattle } = require("./src/combat/rules.js");
  const {
    renderQuarryCombat, describeBattle, renderCombatEncounter, combatAnnouncement,
    playQuarryStrike
  } = require("./src/combat/view.js");
  const { executeCommand } = require("./src/core/commands.js");
  const { createGameSession, MAX_STAMINA } = require("./src/core/state.js");
  const {
    eventAt, ropeQuestActive, cacheActionStatus, EXPEDITION_NOTICES, bribeActionStatus,
    canDetourGuards, GUARD_DETOUR_LIGHT, ROAD_GUARDS, pendingExpeditionEvent, guardsBlocking,
    cacheAwaitingChoice, expeditionMarker, expeditionDecisionRequired
  } = require("./src/expedition/events.js");
  const { canDepart, canReturnToHub, retreatRoute } = require("./src/expedition/expedition.js");
  const {
    CRATE_METAL, CRATE_TRAVEL_LIGHT, expeditionLoot, CRATE_PICKUP_LIGHT, crateQuestActive,
    carryingCrate, carriedMetal, collectActionStatus
  } = require("./src/expedition/loot.js");
  const {
    links, routeBlocked, routeToExit, hookEquipped, isLoadedBridgeReturn, bridgePatrolWaiting,
    OIL_LIGHT, canUseOil, routeSurcharge
  } = require("./src/expedition/movement.js");
  const { currentMap, regions, blackwood, prologue } = require("./src/map/data.js");
  const { describeMapPaths } = require("./src/map/routes.js");
  const {
    resourceCost, drawMapRoutes, renderWorldPins, renderLocationMapPins, renderMapPins,
    renderMapLegend
  } = require("./src/map/view.js");
  const { DEVELOPER_CHECKPOINTS } = require("./src/persistence/checkpoints.js");
  const { createProgressSession } = require("./src/persistence/progress.js");
  const { validateDeveloperResources } = require("./src/persistence/save.js");
  const { createProgressStorage } = require("./src/persistence/storage.js");
  const { describeQuests, describeObjective } = require("./src/quests/model.js");
  const { hubForRegion, SETTLEMENTS, HUBS, hubSpotSection } = require("./src/settlements/model.js");
  const { needsHubRest, hasLens, EQUIPMENT } = require("./src/settlements/services.js");
  const {
    describeHubSection, describeSettlementPreview, renderSettlementDetails, renderHubPrompt,
    addHubBridgeDetails, renderSettlementScene, renderHubSpots, renderSettlementSpots
  } = require("./src/settlements/view.js");
  const {
    lightAmount, button, statusRow, showActionPanel, renderActionPanel
  } = require("./src/ui/components.js");
  const {
    renderProgressButton, renderExpeditionDialog, renderProgressDialog, updateSaveStatus,
    bindExpeditionDialog, bindDepartureDialog, renderDepartureWarning, bindProgressControls,
    bindSaveNotice, renderSaveNotice
  } = require("./src/ui/dialogs.js");
  const {
    renderEquipmentOptions, renderHeroDetails, renderHero, bindHeroControls
  } = require("./src/ui/hero.js");
  const {
    findTrackedQuest, renderQuestList, renderQuestMarkers, renderObjective, bindQuestJournal
  } = require("./src/ui/journal.js");
  const {
    elements, renderNavigation, renderHud, bindActionControls, bindFullscreenControl
  } = require("./src/ui/shell.js");
  const { createUIState, updateUIForRun } = require("./src/ui/state.js");

  const gameSession = createGameSession();
  const uiState = createUIState();
  const progress = createProgressSession(createProgressStorage());
  let pendingReveal = false;

  function currentHub(region = gameSession.run.region) {
    return hubForRegion(region);
  }

  function hubSpots() {
    return elements[currentHub().id + "-spots"];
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
      const { allowed, cost } = collectActionStatus(state);
      buttons.push(button(rope ? "Взять трос" : "Собрать металл", "collect", {
        detail: cost ? resourceCost("light", lightAmount(cost)) : "Металл +1", primary: !crate, disabled: !allowed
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
      needsRest: needsHubRest(gameSession.run),
      suppliesQuest: () => describeQuests(gameSession.run).find(quest => quest.id === "supplies"),
      equipmentOptions: () => renderEquipmentOptions(gameSession.run, hub),
      lensInstalled: hasLens(gameSession.run)
    });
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
    const { run: state } = gameSession;
    const { light: back } = routeToExit(state);
    const { allowed, cost, enoughLight } = cacheActionStatus(state, true);
    const note = !enoughLight ? "После обыска фонарь погаснет"
      : state.light - cost < back ? "Света может не хватить на обратный путь" : "";
    return {
      label: "Находка", title: EXPEDITION_NOTICES.cache.title, notice: "cache",
      rows: [["До выхода", lightAmount(back)]],
      buttons: [
        button("Обыскать тайник", "searchCache", {
          detail: resourceCost("light", lightAmount(cost)), primary: true, disabled: !allowed, note
        }),
        button("Пройти мимо", "skipCache", { disabled: !cacheActionStatus(state, false).allowed })
      ]
    };
  }

  function describeGuards() {
    const { run: state } = gameSession;
    const noticed = state.expedition.guards === "noticed";
    const buttons = [button("Вступить в бой", "fightGuards")];
    if (noticed) {
      const { allowed, cost, canAfford } = bribeActionStatus(state);
      buttons.unshift(button("Откупиться", "bribeGuards", {
        detail: resourceCost("metal", `${cost} металла`), primary: true, disabled: !allowed,
        note: canAfford ? "" : "Недостаточно металла"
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
    const { run } = gameSession;
    const { edge, reason } = run.battle.roadGuards || run.battle.crossing ? {} : retreatRoute(run);
    return {
      retreat: edge, retreatReason: reason,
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
    return { hub, lensInstalled: hasLens(gameSession.run), selectedSlot: uiState.selectedHeroSlot, regionName: blackwood.name };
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
      show(renderHubPrompt(hub, needsHubRest(state), result, campMap));
      return;
    }

    let details;
    if (state.battle) details = describeBattle(state, routeToExit(state), battleViewOptions());
    else if (guardsBlocking(state)) details = describeGuards();
    else if (cacheAwaitingChoice(state)) details = describeCache();
    else if (inCamp) details = describeCamp(hub);
    else if (state.view === "location-map") details = describeLocationMap();
    else details = describeMap();
    if (inCamp) addHubBridgeDetails(details, state, hub, hasLens(state));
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
    return findTrackedQuest(describeQuests(gameSession.run), uiState.questJournal);
  }

  function renderQuestJournal() {
    renderQuestHints(renderQuestList(elements, uiState.questJournal, describeQuests(gameSession.run)));
  }

  function renderQuestHints(target = trackedQuest()?.target) {
    renderQuestMarkers(elements, gameSession.run, target, { spots: hubSpots(), showVillageExit: !uiState.heroOpen });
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
    renderHubSpots(hubSpots(), hubSpotSection(gameSession.run), {
      upgraded: hasLens(gameSession.run),
      needsLight: needsLightRefill(),
      lightLow: isLightLow(),
      needsStamina: needsStaminaRest(),
      staminaCritical: isStaminaCritical()
    });
  }

  function renderClosedHubSection() {
    const { run: state } = gameSession;
    if (state.view === "settlement") renderSettlementSpots(elements["settlement-spots"], state);
    else renderCurrentHubSpots();
    renderDetails();
    renderQuestHints();
    elements["details-body"].scrollTop = 0;
  }

  function render(options) {
    const { run: state } = gameSession;
    document.querySelector("main").hidden = progress.blocked;
    document.querySelector(".game-nav").hidden = progress.blocked;
    elements.hud.hidden = progress.blocked;
    renderProgressButton(progress.mode);
    renderSaveNotice(progress);
    if (progress.blocked || pendingReveal) return;
    updateUIForRun(uiState, state, options);
    renderNavigation(elements, state, currentHub(), uiState, canReturnToHub(state));
    renderHud(elements.hud, state, { lightLow: isLightLow(), carried: carriedMetal(state) });
    renderScene();
    renderCombatHud();
    renderDetails();
    renderObjective(elements.objective, describeObjective(state));
    renderQuestJournal();
    const latest = pendingExpeditionEvent(state) ? "" : [state.lastResult, combatAnnouncement(state)].filter(Boolean).join(" ");
    if (elements.announcement.textContent !== latest) elements.announcement.textContent = latest;
    renderExpeditionEvent();
  }

  elements.scene.addEventListener("click", async event => {
    const { scene } = elements.scene.dataset;
    if (!["camp", "settlement"].includes(scene) || uiState.heroOpen || event.target.closest("#village-region-exit")) return;
    const target = event.target.closest(".camp-hotspot")?.querySelector(".camp-spot");
    if (await performAction("hubSpot", target?.dataset.campSection)) elements["details-body"].scrollTop = 0;
  });

  elements.details.addEventListener("click", async event => {
    if (!event.target.closest("[data-close-camp]") || !["camp", "settlement"].includes(gameSession.run.view)) return;
    const layer = gameSession.run.view === "settlement" ? elements["settlement-spots"] : hubSpots();
    const currentSpot = layer.querySelector('[aria-pressed="true"]');
    if (!await performAction("hubSpot")) return;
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

  async function performAction(type, value) {
    const { run: state } = gameSession;
    if (uiState.quarryAnimationPlaying || progress.blocked || pendingReveal) return false;
    if (type === "worldMap") {
      if (state.view === "prologue" || isQuarryBattle(state) || pendingExpeditionEvent(state)) return false;
      render({ showWorldMap: true });
      return true;
    }

    if (type === "locationMap" && uiState.worldMapOpen && (state.view === "region" || state.view === "location-map")) {
      if (pendingExpeditionEvent(state)) return false;
      render();
      return true;
    }

    const result = executeCommand(state, { type, value });
    if (!result.ok) return false;
    if (result.nextRun) gameSession.replaceRun(result.nextRun);
    const written = progress.save(gameSession.run, result.captureCamp ?? true);
    if (!written) {
      renderSaveNotice(progress);
      // Keep the last visible scene until a newly determined result is safely stored.
      pendingReveal = ["enter", "searchCache", "hideFromGuards"].includes(type) ||
        Boolean(pendingExpeditionEvent(gameSession.run));
      if (pendingReveal) return false;
    }
    if (result.quarryStrike) await playQuarryStrike(elements, uiState, result.parry);
    if (result.closedHubSection) {
      renderClosedHubSection();
      renderSaveNotice(progress);
    } else {
      const changingEquipment = type === "equip" || type === "equipAmulet";
      render(changingEquipment ? { showHero: uiState.heroOpen, showWorldMap: uiState.worldMapOpen } : undefined);
    }
    return true;
  }

  function renderExpeditionEvent() {
    const stage = pendingReveal ? null : pendingExpeditionEvent(gameSession.run);
    renderExpeditionDialog(elements, stage, EXPEDITION_NOTICES[stage]);
  }

  function confirmExpeditionEvent() {
    if (!executeCommand(gameSession.run, { type: "acknowledgeEvent" }).ok) return;
    elements["expedition-event-dialog"].close();
    progress.save(gameSession.run);
    renderSaveNotice(progress);
    renderDetails();
    renderQuestHints();
    const body = elements["details-body"];
    const next = body.querySelector(".action.primary:enabled") ?? body.querySelector(".action:enabled");
    next?.focus({ preventScroll: true });
  }

  function openProgressMenu() {
    const game = gameSession.run;
    renderProgressDialog({
      mode: progress.mode, checkpointLabel: progress.checkpointLabel, checkpoints: DEVELOPER_CHECKPOINTS,
      game, healthMin: currentMap(game) ? 1 : 0, warning: progress.warning, blocked: progress.blocked
    });
  }

  function showProgressRun(game) {
    if (!game) return false;
    pendingReveal = false;
    gameSession.replaceRun(game);
    render();
    return true;
  }

  function applyDeveloperValues(values) {
    if (progress.blocked || pendingReveal) return;
    const game = gameSession.run;
    const result = validateDeveloperResources(game, values);
    if (!result.ok) {
      updateSaveStatus(result.reason);
      return;
    }
    Object.assign(game, values);
    gameSession.run.lastResult = "Ресурсы обновлены в режиме разработчика.";
    progress.save(gameSession.run);
    render();
    updateSaveStatus(progress.warning, "Значения сохранены для режима разработчика.");
  }

  bindHeroControls(elements, {
    isOpen: () => uiState.heroOpen, setOpen: setHeroOpen, refreshDetails: renderDetails,
    toggleSlot: slot => {
      uiState.selectedHeroSlot = slot === uiState.selectedHeroSlot ? null : slot;
      return uiState.selectedHeroSlot;
    }
  });
  bindQuestJournal(elements, { readJournal: () => uiState.questJournal, readQuests: () => describeQuests(gameSession.run), refreshJournal: renderQuestJournal });
  bindExpeditionDialog(elements, { refreshDialog: renderExpeditionEvent, confirmEvent: confirmExpeditionEvent });
  bindDepartureDialog(elements, { performAction, canChooseDeparture: () => gameSession.run.view === "location-map" });
  bindActionControls(elements, {
    performAction, readGame: () => gameSession.run, pendingEvent: () => pendingExpeditionEvent(gameSession.run),
    warnBeforeDeparture: () => renderDepartureWarning(elements, gameSession.run, currentHub(), {
      lightLow: needsLightRefill(), staminaLow: needsStaminaRest()
    })
  });
  bindFullscreenControl(elements);

  bindSaveNotice(() => {
    if (!showProgressRun(progress.reloadActive())) renderSaveNotice(progress);
  }, () => {
    if (progress.retrySave()) {
      pendingReveal = false;
      render();
    } else renderSaveNotice(progress);
  });
  bindProgressControls({
    openMenu: openProgressMenu,
    readMode: () => progress.mode,
    switchMode: mode => {
      const reason = progress.blockedWarning(mode);
      if (reason) updateSaveStatus(reason);
      else if (showProgressRun(progress.switchMode(mode, gameSession.run))) openProgressMenu();
    },
    loadCheckpoint: key => !pendingReveal && showProgressRun(progress.loadCheckpoint(key)),
    applyValues: applyDeveloperValues,
    restart: () => showProgressRun(progress.restart())
  });

  const savedRun = progress.restoreRun();
  if (savedRun) gameSession.replaceRun(savedRun);
  new ResizeObserver(drawCurrentMapRoutes).observe(elements["map-plot"]);
  render();
});
