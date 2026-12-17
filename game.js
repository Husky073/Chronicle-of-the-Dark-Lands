"use strict";

const BASE_LIGHT = 5;
const MAX_HEALTH = 8;
const ENEMY_DAMAGE = 4;
const UPGRADE_COST = 2;
const UPGRADED_LIGHT = 7;

const prologue = {
  title: "Северный тракт",
  start: "trail",
  exit: "camp",
  points: {
    trail: { name: "Тракт", x: 12, y: 70, icon: "◇", text: "Две дороги сходятся на развилке. До лагеря хватит одного полного фонаря." },
    fork: { name: "Развилка", x: 31, y: 53, icon: "◇", text: "Верхняя тропа короче, но её перекрывает завал. Нижняя ведёт к припасам на старом посту." },
    rubble: { name: "Завал", x: 54, y: 31, icon: "✕", text: "За камнями видны огни лагеря. Разобрать завал можно за одну единицу света." },
    hollow: { name: "Лощина", x: 49, y: 75, icon: "◇", text: "Обходная тропа ведёт к старому посту." },
    post: { name: "Старый пост", x: 70, y: 63, icon: "◆", text: "В тайнике осталась одна деталь для фонаря. Отсюда до лагеря два света.", metal: 1 },
    camp: { name: "Лагерь", x: 85, y: 37, icon: "⌂", text: "У огня можно пополнить фонарь и открыть глобальную карту." }
  },
  paths: [
    ["trail", "fork", 1], ["fork", "rubble", 1], ["fork", "hollow", 1],
    ["hollow", "post", 1], ["post", "camp", 2], ["rubble", "camp", 1]
  ]
};

const regions = {
  forest: {
    title: "Сумеречный лес", x: 37, y: 35, icon: "✧",
    text: "На просеке можно собрать металл. У сторожки добычи больше, но её охраняет лесной зверь.",
    start: "entry", exit: "entry",
    points: {
      entry: { name: "Опушка", x: 15, y: 67, icon: "⌂", text: "Здесь можно покинуть регион и донести находки до лагеря." },
      fork: { name: "Перекрёсток", x: 39, y: 49, icon: "◇", text: "Северная тропа ведёт к сторожке, южная — к обломкам на просеке." },
      resource: { name: "Просека", x: 76, y: 71, icon: "◆", text: "Среди обломков есть две пригодные детали. Чтобы их собрать, нужен один свет.", metal: 2 },
      fight: { name: "Сторожка", x: 73, y: 29, icon: "⚔", text: "Лесной зверь перекрыл вход. За ним можно найти три детали.", enemy: "Лесной зверь" }
    },
    paths: [["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1], ["resource", "fight", 1]]
  },
  quarry: {
    title: "Седой карьер", x: 67, y: 55, icon: "◆",
    text: "На отвале лежат обломки инструментов. Бродячий страж охраняет склад под обрывом.",
    start: "entry", exit: "entry",
    points: {
      entry: { name: "Спуск", x: 15, y: 32, icon: "⌂", text: "Подъём отсюда ведёт обратно в лагерь." },
      fork: { name: "Каменный мост", x: 43, y: 53, icon: "◇", text: "За мостом тропы расходятся к отвалу и нижнему складу." },
      resource: { name: "Отвал", x: 75, y: 32, icon: "◆", text: "Из старых инструментов можно извлечь две детали за один свет.", metal: 2 },
      fight: { name: "Нижний склад", x: 73, y: 74, icon: "⚔", text: "Бродячий страж преграждает путь к трём деталям.", enemy: "Бродячий страж" }
    },
    paths: [["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1], ["resource", "fight", 1]]
  }
};

const elements = Object.fromEntries([
  "hud", "scene-title", "chapters", "objective", "scene", "routes", "pins",
  "scene-tag", "legend", "details", "journal", "announcement", "encounter"
].map(id => [id, document.getElementById(id)]));

let state = freshRun();

function freshRun(message = "Фонарь полон. Доберитесь до лагеря по северному тракту.") {
  return {
    view: "prologue",
    point: "trail",
    selected: "fork",
    region: "forest",
    light: BASE_LIGHT,
    maxLight: BASE_LIGHT,
    health: MAX_HEALTH,
    metal: 0,
    cargo: 0,
    recovered: false,
    complete: false,
    resolved: new Set(),
    battle: null,
    previousPoint: null,
    journal: [message]
  };
}

function log(message) {
  state.journal.unshift(message);
  state.journal = state.journal.slice(0, 3);
}

function currentMap() {
  if (state.view === "prologue") return prologue;
  if (state.view === "region") return regions[state.region];
  return null;
}

function links(point, map = currentMap()) {
  return map.paths.flatMap(([from, to, light]) => {
    if (from === point) return [{ to, light }];
    if (to === point) return [{ to: from, light }];
    return [];
  });
}

function routeBlocked(from, to) {
  return state.view === "prologue" && from === "rubble" && to === "camp" && !state.resolved.has("rubble");
}

function routeToExit(map = currentMap()) {
  const queue = [{ point: state.point, light: 0, first: null }];
  const visited = new Set();
  while (queue.length) {
    queue.sort((a, b) => a.light - b.light);
    const step = queue.shift();
    if (step.point === map.exit) return step;
    if (visited.has(step.point)) continue;
    visited.add(step.point);
    for (const edge of links(step.point, map)) {
      if (routeBlocked(step.point, edge.to)) continue;
      queue.push({ point: edge.to, light: step.light + edge.light, first: step.first ?? edge.to });
    }
  }
  return null;
}

function enterCamp(message) {
  state.view = "camp";
  state.point = null;
  state.battle = null;
  state.light = state.maxLight;
  state.health = MAX_HEALTH;
  state.cargo = 0;
  state.resolved.clear();
  log(message);
}

function finishExpedition() {
  if (state.view !== "region" || state.point !== currentMap().exit || state.battle) return;
  state.metal += state.cargo;
  if (state.cargo > 0) state.recovered = true;
  enterCamp(state.cargo
    ? `Добыча доставлена в лагерь. На складе теперь ${state.metal} металла.`
    : "Вы вернулись в лагерь. Фонарь пополнен.");
}

function failTrip(reason) {
  if (state.view === "prologue") {
    state = freshRun(`${reason} Вы снова на тракте с полным фонарём.`);
  } else {
    enterCamp(`${reason} Добыча вылазки потеряна. В лагере можно начать новую.`);
  }
}

function chooseNextPoint() {
  if (state.view === "prologue") {
    const next = {
      trail: "fork",
      fork: "rubble",
      rubble: state.resolved.has("rubble") ? "camp" : "rubble",
      hollow: "post",
      post: state.resolved.has("post") ? "camp" : "post"
    };
    state.selected = next[state.point];
  } else if (state.cargo) {
    state.selected = routeToExit().first ?? state.point;
  } else {
    state.selected = { entry: "fork", fork: "resource", resource: "resource", fight: "fight" }[state.point];
  }
}

function moveTo(to) {
  const map = currentMap();
  if (!map || state.battle) return;
  const edge = links(state.point, map).find(path => path.to === to);
  if (!edge || state.light < edge.light || routeBlocked(state.point, to)) return;

  state.light -= edge.light;
  state.previousPoint = state.point;
  state.point = to;
  if (state.view === "prologue" && to === map.exit) {
    state.metal += state.cargo;
    enterCamp("Лагерь найден. Фонарь пополнен. Теперь можно выбрать регион.");
    return;
  }
  if (!state.light && to !== map.exit) {
    failTrip("Фонарь погас вдали от выхода.");
    return;
  }
  chooseNextPoint();
  log(`Вы прибыли в точку «${map.points[to].name}». Свет −${edge.light}.`);
}

function collect() {
  const map = currentMap();
  const point = map?.points[state.point];
  if (!point?.metal || state.resolved.has(state.point) || state.battle) return;
  const cost = state.view === "region" ? 1 : 0;
  if (state.light < cost) return;

  state.light -= cost;
  if (!state.light) {
    failTrip("Фонарь погас во время сбора.");
    return;
  }
  state.cargo += point.metal;
  state.resolved.add(state.point);
  log(`Найден металл +${point.metal}. Добычу нужно донести до лагеря.`);
  chooseNextPoint();
}

function clearRubble() {
  if (state.view !== "prologue" || state.point !== "rubble" || state.resolved.has("rubble") || state.light < 1) return;
  state.light -= 1;
  if (!state.light) {
    failTrip("Фонарь погас у завала.");
    return;
  }
  state.resolved.add("rubble");
  chooseNextPoint();
  log("Завал разобран. Открылась короткая тропа в лагерь.");
}

function startExpedition() {
  if (state.view !== "world") return;
  state.region = state.selected;
  state.view = "region";
  state.point = currentMap().start;
  state.previousPoint = null;
  chooseNextPoint();
  log(`Началась вылазка в регион «${currentMap().title}».`);
}

function startFight() {
  const point = currentMap()?.points[state.point];
  if (!point?.enemy || state.battle || state.resolved.has(state.point)) return;
  state.battle = { name: point.enemy, health: 8, from: state.previousPoint };
  log(`${point.enemy} готовится к удару.`);
}

function fightTurn(action) {
  if (!state.battle) return;
  const battle = state.battle;
  const flare = action === "flare";
  if (flare) {
    if (state.light <= 1) return;
    state.light -= 1;
  }
  battle.health = Math.max(0, battle.health - (flare ? 4 : 3));
  if (battle.health === 0) {
    state.battle = null;
    state.cargo += 3;
    state.resolved.add(state.point);
    chooseNextPoint();
    log("Бой выигран. Получено 3 металла.");
    return;
  }
  if (flare) {
    log("Вспышка нанесла 4 урона. Противник пропустил ход.");
  } else {
    state.health = Math.max(0, state.health - ENEMY_DAMAGE);
    if (!state.health) {
      failTrip("Вы потеряли сознание в бою.");
      return;
    }
    log("Ваш удар нанёс 3 урона. Ответный удар противника отнял 4 здоровья.");
  }
}

function withdraw() {
  if (!state.battle) return;
  const back = state.battle.from;
  const edge = links(state.point).find(path => path.to === back);
  if (!edge || state.light < edge.light) return;
  state.battle = null;
  moveTo(back);
}

function applyUpgrade() {
  if (state.view !== "camp" || !state.recovered || state.complete || state.metal < UPGRADE_COST) return;
  state.metal -= UPGRADE_COST;
  state.maxLight = UPGRADED_LIGHT;
  state.light = state.maxLight;
  state.complete = true;
  log("Линза установлена. Ёмкость фонаря выросла с 5 до 7.");
}

function select(value) {
  if (state.battle) return;
  const options = state.view === "world" ? regions : currentMap()?.points;
  if (options && Object.hasOwn(options, value)) state.selected = value;
}

const actions = {
  select,
  move: moveTo,
  clear: clearRubble,
  collect,
  fight: startFight,
  strike: () => fightTurn("strike"),
  flare: () => fightTurn("flare"),
  withdraw,
  world: () => {
    if (state.view !== "camp" || state.complete) return;
    state.view = "world";
    state.selected = state.region;
  },
  enter: startExpedition,
  return: finishExpedition,
  camp: () => {
    if (state.view === "world") enterCamp("Вы вернулись к костру.");
  },
  upgrade: applyUpgrade,
  reset: () => {
    if (state.complete || window.confirm("Начать заново? Прогресс текущего прохождения сбросится.")) {
      state = freshRun();
    }
  }
};

function button(label, action, { detail = "", value = "", primary = false, disabled = false } = {}) {
  return `<button type="button" class="action${primary ? " primary" : ""}" data-action="${action}" data-value="${value}"${disabled ? " disabled" : ""}>
    <span>${label}</span>${detail ? `<small>${detail}</small>` : ""}
  </button>`;
}

function statusRow([label, value, tone = ""]) {
  return `<li><span>${label}</span><strong class="${tone}">${value}</strong></li>`;
}

function describeMap() {
  const map = currentMap();
  const point = map.points[state.selected];
  const current = state.point === state.selected;
  const edge = links(state.point, map).find(path => path.to === state.selected);
  const blocked = edge && routeBlocked(state.point, state.selected);
  const resolved = state.resolved.has(state.selected);
  const buttons = [];
  const rows = [];
  let text = point.text;

  if (state.view === "region") {
    const back = routeToExit(map);
    rows.push(["До выхода", back.light ? `${back.light} света` : "Вы у выхода", back.light > state.light ? "danger" : ""]);
    rows.push(["Добыча на руках", `${state.cargo} металла`, state.cargo ? "good" : ""]);
  } else {
    rows.push(["Вы находитесь", map.points[state.point].name]);
    if (state.cargo) rows.push(["Добыча на руках", `${state.cargo} металла`, "good"]);
  }

  if (current && point.metal && !resolved) {
    const cost = state.view === "region" ? 1 : 0;
    buttons.push(button("Собрать металл", "collect", {
      detail: cost ? "Свет −1" : "Металл +1", primary: true, disabled: state.light < cost
    }));
  }
  if (current && point.enemy && !resolved) {
    buttons.push(button("Начать бой", "fight", { detail: "Металл +3", primary: true }));
  }
  if (current && state.view === "prologue" && state.point === "rubble" && !resolved) {
    buttons.push(button("Разобрать завал", "clear", { detail: "Свет −1", primary: true, disabled: state.light < 1 }));
  }
  if (edge) {
    const willGoDark = state.light === edge.light && state.selected !== map.exit;
    if (willGoDark) rows.push(["Риск", "Фонарь погаснет", "danger"]);
    buttons.push(button(blocked ? "Путь закрыт завалом" : "Идти к точке", "move", {
      detail: `Свет −${edge.light}`, value: state.selected, primary: true, disabled: blocked || state.light < edge.light
    }));
  }

  const canLeave = state.view === "region" && state.point === map.exit;
  if (canLeave) buttons.push(button("Вернуться в лагерь", "return", { primary: current, detail: state.cargo ? `Металл +${state.cargo}` : "" }));

  if (current && resolved) text = "Точка осмотрена. Выберите следующий переход на карте.";
  if (!edge && !current) text += " Сначала подойдите к соседней точке.";
  if (!buttons.length && current && state.view === "prologue" && state.point === "fork") {
    text += " На карте доступны верхняя и нижняя тропы.";
  }

  return { label: current ? "Вы здесь" : "Точка маршрута", title: point.name, text, rows, buttons };
}

function describeCamp() {
  if (state.complete) {
    return {
      label: "Улучшение установлено",
      title: "Усиленный фонарь",
      text: "Начните заново, чтобы проверить другой маршрут.",
      rows: [["Ёмкость фонаря", "5 → 7", "good"], ["Металл на складе", state.metal]],
      buttons: [button("Сыграть заново", "reset", { primary: true })]
    };
  }
  if (state.recovered) {
    return {
      label: "Мастерская",
      title: "Линза фонаря",
      text: "Установите линзу, чтобы взять больше света в следующую вылазку.",
      rows: [["Металл на складе", state.metal], ["Стоимость", "2 металла"], ["Ёмкость фонаря", "5 → 7"]],
      buttons: [button("Установить линзу", "upgrade", { primary: true, disabled: state.metal < UPGRADE_COST })]
    };
  }
  return {
    label: "Место отдыха",
    title: "У костра",
    text: "Здоровье и свет восстановлены. Выберите регион на глобальной карте и принесите металл для линзы.",
    rows: [["Металл на складе", state.metal], ["Линза фонаря", "2 металла"]],
    buttons: [button("Открыть глобальную карту", "world", { primary: true })]
  };
}

function describeWorld() {
  const region = regions[state.selected];
  return {
    label: "Регион",
    title: region.title,
    text: region.text,
    rows: [["Сбор", "+2 металла"], ["Бой", "+3 металла"]],
    buttons: [
      button("Войти в регион", "enter", { primary: true }),
      button("Назад в лагерь", "camp")
    ]
  };
}

function describeBattle() {
  const route = routeToExit();
  const retreat = links(state.point).find(edge => edge.to === state.battle.from);
  return {
    label: "Пошаговый бой",
    title: "Ваш ход",
    text: "После обычного удара ответный удар отнимет 4 здоровья. Вспышка фонаря лишает его хода.",
    rows: [["До выхода", `${route.light} света`, state.light < route.light ? "danger" : ""]],
    buttons: [
      button("Ударить", "strike", { detail: "3 урона", primary: true }),
      button("Ослепить фонарём", "flare", { detail: "4 урона · 1 свет", disabled: state.light <= 1 }),
      button("Отступить", "withdraw", { detail: retreat ? `Свет −${retreat.light}` : "", disabled: !retreat || state.light < retreat.light })
    ]
  };
}

function renderLight() {
  return `<div class="light-card">
    <div class="light-caption"><span>Запас фонаря</span><strong>${state.light} / ${state.maxLight}</strong></div>
    <div class="light-track" aria-hidden="true">${Array.from({ length: state.maxLight }, (_, i) =>
      `<span class="${i < state.light ? "lit" : ""}${i >= BASE_LIGHT ? " extra" : ""}"></span>`
    ).join("")}</div>
  </div>`;
}

function renderDetails() {
  let details;
  if (state.battle) details = describeBattle();
  else if (state.view === "camp") details = describeCamp();
  else if (state.view === "world") details = describeWorld();
  else details = describeMap();
  elements.details.innerHTML = `<div class="kicker">${details.label}</div>
    <h2>${details.title}</h2><p class="description">${details.text}</p>
    <ul class="status-list">${details.rows.map(statusRow).join("")}</ul>
    <div class="actions">${details.buttons.join("")}</div>
    <div class="details-spacer"></div>${renderLight()}`;
}

function renderHeader() {
  const stage = state.view === "prologue" ? 0 : state.recovered ? 2 : 1;
  elements.chapters.innerHTML = ["Пролог", "Вылазка", "Улучшение"].map((label, i) => {
    const active = i === stage && !state.complete;
    const passed = i < stage || state.complete;
    return `<li class="${active ? "active" : passed ? "passed" : ""}"${active ? ' aria-current="step"' : ""}>${label}</li>`;
  }).join("");

  const carried = state.cargo ? ` <span aria-label="${state.cargo} на руках">(+${state.cargo})</span>` : "";
  elements.hud.innerHTML = `<div class="stat${state.complete ? " stat-upgraded" : ""}">
      <span class="glyph" aria-hidden="true">✷</span><span class="stat-label">Свет</span><span class="stat-value">${state.light} / ${state.maxLight}</span>
    </div><div class="stat stat-health">
      <span class="glyph" aria-hidden="true">♥</span><span class="stat-label">Здоровье</span><span class="stat-value">${state.health} / ${MAX_HEALTH}</span>
    </div><div class="stat stat-metal">
      <span class="glyph" aria-hidden="true">◆</span><span class="stat-label">Металл</span><span class="stat-value">${state.metal}${carried}</span>
    </div>`;

  const objectives = {
    prologue: ["Цель", "Доберитесь до лагеря"],
    camp: state.complete ? ["Вылазка завершена", "Ёмкость фонаря увеличена на 2"]
      : state.recovered ? ["Цель", "Установите линзу в лагере"] : ["Цель", "Откройте глобальную карту"],
    world: ["Цель", "Выберите регион для вылазки"],
    region: ["Цель", state.cargo ? "Донесите добычу до лагеря" : "Соберите металл или победите в бою"]
  };
  const [label, text] = objectives[state.view];
  elements.objective.innerHTML = `<small>${label}</small>${text}`;
}

function renderPins(map) {
  const world = state.view === "world";
  const points = world ? regions : map.points;
  const neighbors = world ? [] : links(state.point, map);
  const pins = Object.entries(points).map(([id, point]) => {
    const current = !world && id === state.point;
    const available = neighbors.some(edge => edge.to === id) && !routeBlocked(state.point, id);
    const classes = ["pin"];
    if (world) classes.push("world-pin");
    if (current) classes.push("current");
    if (available) classes.push("available");
    if (state.resolved.has(id) && !world) classes.push("resolved");
    const selected = id === state.selected;
    const name = world ? point.title : point.name;
    return `<button type="button" class="${classes.join(" ")}" style="left:${point.x}%;top:${point.y}%"
      data-action="select" data-value="${id}" aria-label="${name}${current ? ", вы здесь" : ""}" aria-pressed="${selected}">
      <span class="glyph" aria-hidden="true">${current && !world ? "●" : point.icon}</span>
      <span class="pin-name">${name}</span>
    </button>`;
  });

  if (!world) {
    for (const [a, b, light] of map.paths) {
      const from = map.points[a];
      const to = map.points[b];
      pins.push(`<span class="route-cost" aria-hidden="true" style="left:${(from.x + to.x) / 2}%;top:${(from.y + to.y) / 2}%">${light}</span>`);
    }
  }
  return pins.join("");
}

function drawRoutes() {
  const canvas = elements.routes;
  const bounds = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(bounds.width * dpr);
  canvas.height = Math.round(bounds.height * dpr);
  const context = canvas.getContext("2d");
  context.scale(dpr, dpr);
  const map = currentMap();
  if (!map || state.battle) return;

  for (const [from, to] of map.paths) {
    const a = map.points[from];
    const b = map.points[to];
    const connected = from === state.point || to === state.point;
    const selected = connected && (from === state.selected || to === state.selected) && state.selected !== state.point;
    const blocked = routeBlocked(from, to) || routeBlocked(to, from);
    context.beginPath();
    context.moveTo(a.x * bounds.width / 100, a.y * bounds.height / 100);
    context.lineTo(b.x * bounds.width / 100, b.y * bounds.height / 100);
    context.setLineDash([]);
    context.lineWidth = 5;
    context.strokeStyle = "#161910c7";
    context.stroke();
    context.setLineDash(connected && !blocked ? [] : [4, 5]);
    context.lineWidth = selected ? 2.5 : 1.5;
    context.strokeStyle = selected ? "#f0cb80" : connected && !blocked ? "#c9b68e" : "#b3a686b3";
    context.stroke();
  }
}

function renderScene() {
  const map = currentMap();
  const scene = state.battle ? "combat" : state.view;
  elements.scene.dataset.scene = scene;
  elements.scene.dataset.region = state.region;
  elements["scene-title"].textContent = state.battle ? map.points[state.point].name : map?.title ?? (scene === "camp" ? "Лагерь" : "Глобальная карта");
  const tags = { prologue: "Карта тракта", camp: "У костра", world: "Тёмные земли", region: "Карта локации", combat: "Встреча" };
  elements["scene-tag"].textContent = tags[scene];
  elements.pins.innerHTML = (map || scene === "world") && !state.battle ? renderPins(map) : "";
  elements.pins.hidden = scene === "camp" || scene === "combat";
  elements.legend.innerHTML = map && !state.battle
    ? '<span><i class="legend-dot"></i>Вы здесь</span><span><b class="legend-cost">1</b>Расход света за переход</span>'
    : "";
  elements.encounter.hidden = !state.battle;
  elements.encounter.innerHTML = state.battle ? `<span class="enemy-glyph" aria-hidden="true">⚔</span>
    <strong>${state.battle.name}</strong>
    <div class="health-track" aria-hidden="true"><span style="width:${state.battle.health / 8 * 100}%"></span></div>
    <small>Здоровье противника ${state.battle.health} / 8</small>` : "";
  drawRoutes();
}

function render() {
  renderHeader();
  renderScene();
  renderDetails();
  elements.journal.innerHTML = state.journal.map(message => `<li>${message}</li>`).join("");
  const latest = state.journal[0];
  if (elements.announcement.textContent !== latest) elements.announcement.textContent = latest;
}

document.addEventListener("click", event => {
  const target = event.target.closest("button[data-action]");
  if (!target || target.disabled) return;
  const { action, value } = target.dataset;
  const wasFocused = document.activeElement === target;
  actions[action]?.(value);
  render();
  if (wasFocused && !target.isConnected) {
    const buttons = [...document.querySelectorAll("button[data-action]:enabled")];
    const equivalent = buttons.find(button => button.dataset.action === action && button.dataset.value === value);
    const nextControl = equivalent ?? elements.details.querySelector(".action.primary:enabled, .action:enabled")
      ?? buttons.find(button => button.dataset.action === "select" && button.dataset.value === state.selected);
    nextControl?.focus({ preventScroll: true });
  }
});

new ResizeObserver(drawRoutes).observe(elements.scene);
render();
