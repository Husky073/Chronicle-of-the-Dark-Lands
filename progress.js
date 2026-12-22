"use strict";

const PROGRESS_KEY = "chronicle-of-the-dark-lands.v1";
const PLAY_MODES = ["player", "developer"];
const EDITABLE_RESOURCES = ["metal", "cargo", "health", "light", "stamina"];
const DEVELOPER_CHECKPOINTS = {
  camp: "Деревня после пролога",
  lens: "Линза установлена",
  equipped: "Крюк и мост готовы",
  warehouse: "Дальний склад перед подъёмом ящика",
  patrol: "Возвращение с добычей перед патрулём",
  quarryFight: "Седой карьер перед боем"
};

const progressUI = Object.fromEntries([
  "progress-button", "progress-dialog", "progress-close", "mode-player", "mode-developer",
  "save-status", "checkpoint-form", "checkpoint-select", "checkpoint-load", "developer-form",
  "progress-reset"
].map(id => [id, document.getElementById(id)]));

const progressSlots = { player: null, developer: null };
const lastWrittenSave = { player: null, developer: null };
let progressMode = "player";
let storageWarning = "";

function snapshotGame(source) {
  return {
    ...source,
    explored: [...source.explored],
    resolved: [...source.resolved],
    expedition: source.expedition && {
      ...source.expedition,
      events: { ...source.expedition.events },
      visited: [...source.expedition.visited]
    },
    battle: source.battle && { ...source.battle }
  };
}

function restoreGame(snapshot) {
  if (!snapshot || !Object.hasOwn(regions, snapshot.region)) return null;

  const view = snapshot.view === "world" ? "location-map" : snapshot.view;
  const map = view === "region" ? regions[snapshot.region] : view === "prologue" ? prologue : null;
  if (map) {
    if (!Object.hasOwn(map.points, snapshot.point) || !Object.hasOwn(map.points, snapshot.selected)) return null;
  } else if (view === "location-map") {
    if (!isRegionalDestination(snapshot.selected)) return null;
  } else if (view === "settlement") {
    if (!Object.hasOwn(SETTLEMENTS, snapshot.selected)) return null;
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
  if (snapshot.equipment != null && !Object.hasOwn(EQUIPMENT, snapshot.equipment)) return null;
  if (snapshot.amulet != null && !["carried", "stored", "equipped"].includes(snapshot.amulet)) return null;
  if (snapshot.amulet === "carried" && map !== regions.quarry) return null;
  if (snapshot.crateLocation != null && (map !== regions.forest ||
      (snapshot.crateLocation !== "carried" && !Object.hasOwn(map.points, snapshot.crateLocation)))) return null;

  const game = freshRun();
  for (const key of Object.keys(game)) {
    if (Object.hasOwn(snapshot, key)) game[key] = snapshot[key];
  }
  game.view = view;
  game.campSection = null;
  game.resolved = new Set(snapshot.resolved.filter(point => typeof point === "string"));
  const hasVisitedPoints = Array.isArray(snapshot.explored);
  const explored = hasVisitedPoints ? snapshot.explored : snapshot.resolved;
  game.explored = new Set(map ? explored.filter(point => typeof point === "string" && Object.hasOwn(map.points, point)) : []);
  if (!hasVisitedPoints && map && !game.battle) game.selected = game.point;
  const savedResult = snapshot.lastResult ?? (Array.isArray(snapshot.journal) ? snapshot.journal[0] : "");
  game.lastResult = typeof savedResult === "string" ? savedResult : "";

  if (game.view === "region") {
    if (game.expedition == null) {
      if (game.crateLocation === "warehouse" && !crateQuestActive(game)) game.crateLocation = null;
      game.expedition = createExpedition(game, true);
    } else {
      const { events, visited, seenEvent, returnChecked, guards, acknowledgedGuards, acknowledgedCache } = game.expedition;
      if (!events || typeof events !== "object" || Array.isArray(events) ||
          !Object.entries(events).every(([point, id]) => Object.hasOwn(map.points, point) && Object.hasOwn(EXPEDITION_EVENTS, id)) ||
          !Array.isArray(visited) || !visited.includes(game.point) || !visited.every(point => Object.hasOwn(map.points, point)) ||
          typeof seenEvent !== "boolean" || typeof returnChecked !== "boolean" ||
          ![null, "approaching", "noticed"].includes(guards) || (guards && (!returnChecked || game.battle))) return null;
      game.expedition = {
        events: { ...events }, visited: [...new Set(visited)], seenEvent, returnChecked, guards,
        acknowledgedGuards: acknowledgedGuards === guards ? guards : null,
        acknowledgedCache: acknowledgedCache === true
      };
    }
  } else {
    game.expedition = null;
  }
  if (game.battle == null) return game;

  const { health, intent, crossing, from, roadGuards, swordStrikes = 0 } = game.battle;
  if (game.view !== "region" || !Object.hasOwn(ENEMY_INTENTS, intent) ||
      !Number.isInteger(health) || health < 1 || health > ENEMY_HEALTH ||
      !Number.isSafeInteger(swordStrikes) || swordStrikes < 0) return null;
  if (roadGuards === true) {
    if (crossing || !game.expedition.returnChecked) return null;
    game.battle = { name: ROAD_GUARDS, health, intent, swordStrikes, roadGuards: true };
  } else if (crossing) {
    if (map !== regions.forest || game.point !== "resource" || crossing !== map.exit ||
        (game.crateLocation !== "carried" && game.cargo <= 0)) return null;
    game.battle = { name: "Патруль у моста", health, intent, crossing, swordStrikes };
  } else {
    const enemy = eventAt(game, game.point)?.enemy;
    if (!enemy || !Object.hasOwn(map.points, from)) return null;
    game.battle = { name: enemy, health, intent, from, swordStrikes };
  }
  if (isQuarryBattle(game)) restoreQuarryPositions(game.battle, snapshot.battle);
  return game;
}

function readSlot(mode) {
  let raw;
  try {
    raw = localStorage.getItem(PROGRESS_KEY + "." + mode);
    lastWrittenSave[mode] = raw;
  } catch {
    storageWarning = "Браузер заблокировал сохранения. Прогресс доступен в этой вкладке.";
    return null;
  }
  if (!raw) return null;

  try {
    const save = JSON.parse(raw);
    const game = restoreGame(save.current);
    if (!game) throw new Error("Invalid save");
    const checkpoint = restoreGame(save.checkpoint?.game);
    return {
      current: snapshotGame(game),
      checkpoint: checkpoint && {
        label: typeof save.checkpoint.label === "string" ? save.checkpoint.label : "Последняя точка",
        game: snapshotGame(checkpoint)
      }
    };
  } catch {
    storageWarning = "Сохранение не удалось прочитать. Для этого режима начато новое прохождение.";
    return null;
  }
}

function saveProgress(captureCamp = false) {
  const slot = progressSlots[progressMode];
  const current = snapshotGame(state);
  slot.current = current;
  if (captureCamp && state.view === "camp") slot.checkpoint = { label: currentHub().title, game: current };

  try {
    const key = PROGRESS_KEY + "." + progressMode;
    if (localStorage.getItem(key) !== lastWrittenSave[progressMode]) {
      storageWarning = "Сохранение обновилось в другой вкладке. Перезагрузите страницу, чтобы продолжить с него.";
      return;
    }
    const serialized = JSON.stringify(slot);
    localStorage.setItem(key, serialized);
    lastWrittenSave[progressMode] = serialized;
    localStorage.setItem(PROGRESS_KEY + ".mode", progressMode);
    storageWarning = "";
  } catch {
    storageWarning = "Автосохранение недоступно. Изменения останутся в этой вкладке.";
  }
}

function makeDeveloperCheckpoint(key) {
  const camp = { ...freshRun(), view: "camp", point: null, selected: null };
  const lens = { ...camp, recovered: true, light: UPGRADED_LIGHT, maxLight: UPGRADED_LIGHT };
  const equipped = { ...lens, hookCrafted: true, equipment: "hook", bridgeRestored: true, metal: 4 };
  const warehouse = {
    ...equipped, view: "region", point: "warehouse", selected: "warehouse",
    previousPoint: "resource", crateLocation: "warehouse", light: UPGRADED_LIGHT - 2
  };
  const patrol = {
    ...equipped, view: "region", point: "resource", selected: "resource",
    previousPoint: "warehouse", cargo: 4, crateDelivered: true, light: 2
  };

  warehouse.expedition = createExpedition(warehouse, true);
  patrol.expedition = createExpedition(patrol, true);
  const quarryFight = {
    ...lens, view: "region", region: "quarry", point: "fight", selected: "fight", previousPoint: "fork",
    explored: new Set(["fight"]), light: UPGRADED_LIGHT - 2, stamina: MAX_STAMINA - 1
  };
  quarryFight.expedition = createExpedition(quarryFight, true);
  const checkpoints = { camp, lens, equipped, warehouse, patrol, quarryFight };
  return checkpoints[key];
}

function renderProgressButton() {
  const developer = progressMode === "developer";
  const button = progressUI["progress-button"];
  button.textContent = developer ? "DEV" : "↺";
  button.classList.toggle("developer", developer);
  button.setAttribute("aria-label", "Прогресс и контрольные точки. Режим " + (developer ? "разработчика" : "игрока"));
}

function updateSaveStatus(message = "") {
  const status = progressUI["save-status"];
  status.dataset.warning = Boolean(storageWarning);
  status.textContent = storageWarning || message || "Автосохранение включено. У каждого режима своё прохождение.";
}

function renderProgressMenu(message) {
  const developer = progressMode === "developer";
  progressUI["mode-player"].setAttribute("aria-pressed", !developer);
  progressUI["mode-developer"].setAttribute("aria-pressed", developer);

  const select = progressUI["checkpoint-select"];
  const checkpoint = progressSlots[progressMode].checkpoint;
  const options = [];
  if (checkpoint) {
    const label = checkpoint.label === "Последний лагерь" ? currentHub(checkpoint.game.region).title : checkpoint.label;
    options.push(new Option(label, "latest"));
  }
  if (developer) {
    for (const [key, label] of Object.entries(DEVELOPER_CHECKPOINTS)) options.push(new Option(label, key));
  }
  select.replaceChildren(...(options.length ? options : [new Option("Появится после завершения пролога", "")]));
  select.disabled = !options.length;
  progressUI["checkpoint-load"].disabled = !options.length;

  const resources = progressUI["developer-form"];
  resources.hidden = !developer;
  if (developer) {
    for (const field of EDITABLE_RESOURCES) resources.elements.namedItem(field).value = state[field];
    resources.elements.namedItem("light").max = state.maxLight;
    resources.elements.namedItem("health").min = currentMap() ? 1 : 0;
    resources.elements.namedItem("stamina").max = MAX_STAMINA;
    resources.elements.namedItem("metal").max = Math.max(9999, state.metal);
    resources.elements.namedItem("cargo").max = Math.max(9999, state.cargo);
  }
  updateSaveStatus(message);
}

function switchProgressMode(mode) {
  if (mode === progressMode) return;
  saveProgress();

  if (!progressSlots[mode]) {
    const player = progressSlots.player;
    progressSlots[mode] = { current: player.current, checkpoint: player.checkpoint };
  }
  progressMode = mode;
  state = restoreGame(progressSlots[mode].current);
  saveProgress();
  render();
  renderProgressMenu();
}

function loadCheckpoint(event) {
  event.preventDefault();
  const key = progressUI["checkpoint-select"].value;
  const slot = progressSlots[progressMode];
  if (key === "latest") {
    if (!slot.checkpoint) return;
    if (progressMode === "player" && !window.confirm("Вернуться к последней контрольной точке? Прогресс после неё будет сброшен.")) return;
    state = restoreGame(slot.checkpoint.game);
  } else {
    if (progressMode !== "developer" || !Object.hasOwn(DEVELOPER_CHECKPOINTS, key)) return;
    state = makeDeveloperCheckpoint(key);
    const label = DEVELOPER_CHECKPOINTS[key];
    log("Загружена контрольная точка — " + label + ".");
    slot.checkpoint = { label, game: snapshotGame(state) };
  }
  saveProgress();
  render();
  progressUI["progress-dialog"].close();
}

function applyDeveloperValues(event) {
  event.preventDefault();
  if (progressMode !== "developer" || !event.currentTarget.checkValidity()) return;
  const fields = event.currentTarget.elements;
  for (const key of EDITABLE_RESOURCES) state[key] = fields.namedItem(key).valueAsNumber;
  log("Ресурсы обновлены в режиме разработчика.");
  saveProgress();
  render();
  updateSaveStatus("Значения сохранены для режима разработчика.");
}

function restartProgress() {
  if (!window.confirm("Начать заново в текущем режиме? Его прогресс и последняя контрольная точка будут сброшены.")) return;
  state = freshRun();
  progressSlots[progressMode].checkpoint = null;
  saveProgress();
  render();
  progressUI["progress-dialog"].close();
}

function initializeProgress() {
  progressSlots.player = readSlot("player") ?? { current: snapshotGame(freshRun()), checkpoint: null };
  progressSlots.developer = readSlot("developer");
  try {
    const mode = localStorage.getItem(PROGRESS_KEY + ".mode");
    if (PLAY_MODES.includes(mode) && progressSlots[mode]) progressMode = mode;
  } catch {
    storageWarning = "Браузер заблокировал сохранения. Прогресс доступен в этой вкладке.";
  }
  state = restoreGame(progressSlots[progressMode].current);

  const dialog = progressUI["progress-dialog"];
  progressUI["progress-button"].addEventListener("click", () => {
    renderProgressMenu();
    dialog.showModal();
  });
  progressUI["progress-close"].addEventListener("click", () => dialog.close());
  progressUI["mode-player"].addEventListener("click", () => switchProgressMode("player"));
  progressUI["mode-developer"].addEventListener("click", () => switchProgressMode("developer"));
  progressUI["checkpoint-form"].addEventListener("submit", loadCheckpoint);
  progressUI["developer-form"].addEventListener("submit", applyDeveloperValues);
  progressUI["progress-reset"].addEventListener("click", restartProgress);
}
