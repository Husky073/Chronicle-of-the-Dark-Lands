"use strict";

const BASE_LIGHT = 5;
const MAX_HEALTH = 8;
const MAX_STAMINA = 6;
const STRIKE_STAMINA = 1;
const FLARE_STAMINA = 2;
const REST_STAMINA = 2;
const ENEMY_HEALTH = 8;
const ENEMY_DAMAGE = 4;
const STRIKE_DAMAGE = 3;
const FLARE_DAMAGE = 4;
const GUARD_REDUCTION = 2;
const ENEMY_INTENTS = {
  attack: { title: "Готовит удар", detail: `Нанесёт ${ENEMY_DAMAGE} урона` },
  guard: { title: "Защищается", detail: `Получит на ${GUARD_REDUCTION} урона меньше` }
};
const QUARRY_ATTACK_RANGE = 3;
const QUARRY_ART_WIDTH = 1672;
const QUARRY_ART_HEIGHT = 941;
const QUARRY_START = { heroHex: "floor:4,6", enemyHex: "floor:6,4" };
const QUARRY_LEVEL_NAMES = { floor: "Нижняя площадка", terrace: "Верхняя площадка", ramp: "Пандус" };

// In the approved artwork each column has a different set of horizontal edges.
// Each edge is [left x, right x, y, optional right y] in source pixels.
// Rows list the walkable cells. The other edges align adjoining polygons.
const QUARRY_FLOOR_COLUMNS = [
  { rows: [2, 3, 4], edges: [[55, 138, 213], [55, 138, 278], [58, 138, 344], [54, 134, 416],
    [55, 134, 491], [52, 132, 569], [52, 130, 650], [52, 130, 734], [52, 130, 815]] },
  { rows: [1, 2, 3, 4, 5, 6, 7], edges: [[174, 250, 182], [172, 249, 245], [173, 247, 309],
    [171, 246, 380], [169, 246, 452], [168, 245, 529], [168, 244, 613], [166, 245, 694], [166, 244, 773], [166, 244, 852]] },
  { rows: [0, 1, 2, 3, 4, 5, 6, 7], edges: [[284, 356, 213], [282, 355, 278], [282, 353, 344, 347],
    [279, 351, 416], [279, 350, 491], [277, 349, 569], [277, 349, 653], [277, 350, 733], [277, 351, 814]] },
  { rows: [0, 1, 2, 5, 6, 7, 8], edges: [[389, 463, 182], [387, 464, 248, 250], [390, 462, 315, 318],
    [387, 461, 383, 389], [385, 461, 454], [386, 464, 530], [386, 464, 615], [387, 465, 693], [388, 465, 773], [389, 467, 852]] },
  { rows: [0, 1, 4, 5, 6, 7, 8], edges: [[499, 576, 216, 218], [500, 575, 286], [499, 575, 358],
    [497, 576, 434], [499, 576, 505], [501, 576, 581], [502, 576, 654], [501, 578, 733], [502, 577, 814], [504, 579, 892]] },
  { rows: [0, 1, 2, 3, 4, 5, 6, 7, 8], edges: [[610, 684, 184], [607, 685, 251], [608, 686, 322],
    [608, 686, 395], [609, 686, 471], [608, 686, 545], [608, 686, 618], [609, 687, 694], [610, 686, 774], [610, 689, 852]] },
  { rows: [0, 1, 2, 3, 4, 5, 6, 7, 8], edges: [[717, 794, 216, 218], [718, 795, 286], [720, 796, 358],
    [721, 797, 433], [721, 798, 508], [722, 798, 581], [722, 800, 654], [723, 800, 733], [723, 800, 814], [724, 800, 891]] },
  { rows: [0, 1, 6, 7, 8], edges: [[828, 901, 183], [825, 902, 250], [827, 903, 322],
    [828, 904, 396], [830, 905, 473], [831, 909, 546], [832, 913, 617], [835, 917, 694], [837, 918, 773], [838, 919, 853]] },
  { rows: [6, 7], edges: [[932, 1008, 217], [935, 1011, 285], [939, 1016, 358],
    [942, 1019, 432], [945, 1024, 507], [948, 1027, 581], [951, 1032, 653], [952, 1032, 733], [953, 1035, 813], [955, 1036, 893]] },
  { rows: [7, 8], edges: [null, null, null, null, null, [1064, 1142, 544],
    [1065, 1145, 617], [1067, 1150, 694], [1070, 1151, 773], [1072, 1151, 852]] },
  { rows: [7], edges: [null, null, null, null, null, null,
    [1183, 1264, 653], [1185, 1266, 733], [1188, 1268, 812], [1190, 1270, 892]] },
  { rows: [7], edges: [null, null, null, null, null, null, null,
    [1300, 1384, 693], [1303, 1384, 773], [1305, 1385, 851]] },
  { rows: [], edges: [null, null, null, null, null, null, null, [1420, 1500, 732], [1421, 1502, 811]] }
];
const QUARRY_TERRACE_COLUMNS = [
  { rows: [], edges: [[927, 1007, 216], [932, 1008, 282], [936, 1009, 349], [936, 1011, 419]] },
  { rows: [2, 3], edges: [[1036, 1105, 181], [1029, 1100, 247], [1028, 1098, 315],
    [1029, 1100, 383], [1037, 1106, 450]] },
  { rows: [0, 1, 2, 3], edges: [[1135, 1201, 215], [1130, 1199, 281], [1132, 1200, 348],
    [1135, 1207, 417], [1137, 1207, 489]] },
  { rows: [0, 1, 2, 3], edges: [[1233, 1300, 182], [1232, 1301, 248], [1234, 1308, 315],
    [1238, 1310, 386], [1246, 1316, 460]] },
  { rows: [0, 1, 2, 3], edges: [[1329, 1403, 216], [1334, 1418, 285, 286], [1341, 1424, 353, 355],
    [1349, 1435, 426, 430], [1355, 1446, 500]] },
  { rows: [1, 2, 3, 4], edges: [[1441, 1510, 183], [1446, 1525, 251], [1454, 1538, 321],
    [1463, 1548, 397], [1479, 1560, 472], [1491, 1566, 552]] },
  { rows: [2], edges: [[1553, 1621, 216], [1559, 1639, 286], [1566, 1648, 370],
    [1579, 1650, 445], [1586, 1662, 506]] },
  { rows: [], edges: [null, null, null, [1670, 1672, 408]] }
];

function makeQuarryHex(level, col, row, points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const x = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const y = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  return { id: `${level}:${col},${row}`, level, col, row, q: col, r: row - Math.ceil(col / 2),
    x, y, left, top, width, height, points };
}

function traceQuarryColumns(level, columns) {
  return columns.flatMap(({ rows, edges }, col) => rows.map(row => {
    const [left, right, y, rightY = y] = edges[row];
    const [bottomLeft, bottomRight, bottomY, bottomRightY = bottomY] = edges[row + 1];
    const neighborRow = row + 1 - col % 2;
    const leftEdge = columns[col - 1]?.edges[neighborRow];
    const rightEdge = columns[col + 1]?.edges[neighborRow];
    const leftTip = leftEdge ? [leftEdge[1], leftEdge[3] ?? leftEdge[2]] : [left - (right - left) / 2, (y + bottomY) / 2];
    const rightTip = rightEdge ? [rightEdge[0], rightEdge[2]] : [right + (right - left) / 2, (rightY + bottomRightY) / 2];
    return makeQuarryHex(level, col, row, [
      [left, y], [right, rightY], rightTip, [bottomRight, bottomRightY], [bottomLeft, bottomY], leftTip
    ]);
  }));
}

const QUARRY_RAMP = ["floor:7,6", "ramp:0,0", "ramp:0,1", "terrace:2,3"];
const QUARRY_HEXES = [
  ...traceQuarryColumns("floor", QUARRY_FLOOR_COLUMNS),
  ...traceQuarryColumns("terrace", QUARRY_TERRACE_COLUMNS),
  makeQuarryHex("ramp", 0, 0, [[928, 571], [982, 563], [1017, 588], [989, 634], [951, 653], [913, 617]]),
  makeQuarryHex("ramp", 0, 1, [[1033, 486], [1104, 476], [1115, 501], [1076, 548], [1017, 588], [982, 563]])
];
const QUARRY_HEX_BY_ID = new Map(QUARRY_HEXES.map(hex => [hex.id, hex]));

function isQuarryBattle(game = state) {
  return game.view === "region" && game.region === "quarry" && Boolean(game.battle);
}

function savedQuarryHex(id) {
  // Older battles stored numeric positions on a five-by-five board.
  if (!Number.isInteger(id) || id < 0 || id >= 25 || id === 0 || id === 5) return id;
  // Move cells that would now land on a cliff or rubble to nearby clear ground.
  const moved = { 4: "floor:6,3", 9: "floor:8,6" };
  return moved[id] ?? `floor:${3 + id % 5},${4 + Math.floor(id / 5)}`;
}

function restoreQuarryPositions(battle, { heroHex, enemyHex }) {
  const hero = savedQuarryHex(heroHex);
  const enemy = savedQuarryHex(enemyHex);
  const valid = QUARRY_HEX_BY_ID.has(hero) && QUARRY_HEX_BY_ID.has(enemy) && hero !== enemy;
  battle.heroHex = valid ? hero : QUARRY_START.heroHex;
  battle.enemyHex = valid ? enemy : QUARRY_START.enemyHex;
}

function quarryDistance(a, b) {
  const q = a.q - b.q;
  const r = a.r - b.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

function quarryAdjacent(a, b) {
  if (a.level === b.level && a.level !== "ramp") return quarryDistance(a, b) === 1;
  const first = QUARRY_RAMP.indexOf(a.id);
  const second = QUARRY_RAMP.indexOf(b.id);
  return first !== -1 && second !== -1 && Math.abs(first - second) === 1;
}

function quarryNeighbors(id) {
  const from = QUARRY_HEX_BY_ID.get(id);
  return QUARRY_HEXES.filter(hex => quarryAdjacent(from, hex)).map(hex => hex.id);
}

function quarryLine(from, to, range) {
  const a = QUARRY_HEX_BY_ID.get(from);
  const b = QUARRY_HEX_BY_ID.get(to);
  if (a.level !== b.level || a.level === "ramp") {
    const start = QUARRY_RAMP.indexOf(from);
    const end = QUARRY_RAMP.indexOf(to);
    if (start === -1 || end === -1) return [];
    const direction = Math.sign(end - start);
    return Array.from({ length: Math.min(Math.abs(end - start), range) },
      (_, i) => QUARRY_RAMP[start + (i + 1) * direction]);
  }
  const distance = quarryDistance(a, b);
  const line = [];
  for (let step = 1; step <= Math.min(distance, range); step += 1) {
    // Interpolate in cube coordinates and round back to a hex on the plane.
    const q = a.q + (b.q - a.q) * step / distance + 0.000001;
    const r = a.r + (b.r - a.r) * step / distance + 0.000001;
    const s = -q - r;
    let roundedQ = Math.round(q);
    let roundedR = Math.round(r);
    const qError = Math.abs(roundedQ - q);
    const rError = Math.abs(roundedR - r);
    const sError = Math.abs(Math.round(s) - s);
    if (qError > rError && qError > sError) roundedQ = -roundedR - Math.round(s);
    else if (rError > sError) roundedR = -roundedQ - Math.round(s);
    const hex = QUARRY_HEXES.find(cell => cell.level === a.level && cell.q === roundedQ && cell.r === roundedR);
    if (!hex) break;
    line.push(hex.id);
  }
  return line;
}

function quarryThreat(battle) {
  return battle.intent === "attack" ? quarryLine(battle.enemyHex, battle.heroHex, QUARRY_ATTACK_RANGE) : [];
}

function quarryEnemyStep(battle) {
  const { heroHex, enemyHex } = battle;
  const hero = QUARRY_HEX_BY_ID.get(heroHex);
  const queue = [{ id: enemyHex, first: enemyHex }];
  const visited = new Set([enemyHex]);
  for (const { id, first } of queue) {
    if (quarryAdjacent(QUARRY_HEX_BY_ID.get(id), hero)) return first;
    for (const next of quarryNeighbors(id)) {
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push({ id: next, first: id === enemyHex ? next : first });
    }
  }
  return enemyHex;
}

const UPGRADE_COST = 2;
const BRIDGE_COST = 4;
const BRIDGE_PATROL = "bridgePatrol";
const RETURN_ENCOUNTER_CHANCE = 0.5;
const GUARD_BRIBE = 2;
const GUARD_DETOUR_LIGHT = 1;
const ROAD_GUARDS = "Дорожные стражники";
const CACHE_CHANCE = 0.5;
const CACHE_LIGHT_COST = 1;
const CACHE_METAL = 3;
const CACHE_METAL_CHANCE = 0.6;
const CACHE_TRAP_CHANCE = 0.25;
const CACHE_TRAP_DAMAGE = 2;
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
const MAP_MARKER_LABELS = {
  metal: "Металл", enemy: "Противник", empty: "Пусто", rope: "Трос", crate: "Ящик", amulet: "Амулет", cache: "Тайник"
};
const CRATE_METAL = 4;
const CRATE_PICKUP_LIGHT = 1;
const CRATE_TRAVEL_LIGHT = 1;
const UPGRADED_LIGHT = 7;
const OIL_LIGHT = 2;
const AMULET_NAME = "Амулет второго удара";
const AMULET_SKILL = "В каждом бою второй удар мечом наносит двойной урон. Вспышка и отдых в счёт не идут.";
const EQUIPMENT = {
  hook: { name: "Крюк", detail: "Короткий спуск из штольни за 1 свет" },
  oil: { name: "Маслёнка", detail: "+2 света один раз за вылазку" }
};

const HUBS = {
  camp: {
    id: "camp", title: "Лагерь", to: "в лагерь", at: "в лагере", genitive: "лагеря", restPlace: "У костра",
    sections: { fire: "Костёр", storage: "Кладовая", workshop: "Мастерская" },
    lensSection: "workshop", bridgeSection: "workshop"
  },
  village: {
    id: "village", title: "Деревня", to: "в деревню", at: "в деревне", genitive: "деревни", restPlace: "В таверне",
    sections: { fire: "Таверна", storage: "Кладовая", workshop: "Ремесленник", forge: "Кузнец", alchemist: "Алхимик" },
    lensSection: "alchemist", bridgeSection: "forge"
  }
};
const blackwood = { name: "Чернолесье", x: 54, y: 46, available: true, hub: "village" };


const SETTLEMENTS = {
  city: {
    title: "Город у слияния рек", x: 73, y: 82, icon: "village",
    text: "Рыночная площадь у пристани ведёт к княжескому двору.",
    spots: {
      tavern: { title: "Таверна", x: 18.6, y: 48, area: "0% 7%, 15% 5%, 22% 15%, 33% 47%, 32% 73%, 8% 88%, 0% 86%" },
      market: { title: "Рынок", x: 53.4, y: 62, area: "31% 45%, 36% 40%, 47% 39%, 62% 48%, 63% 60%, 51% 65%, 36% 62%" },
      court: { title: "Двор князя", x: 68.2, y: 36, area: "59% 15%, 65% 2%, 70% 4%, 81% 8%, 84% 18%, 82% 31%, 72% 37%, 69% 46%, 61% 42%" },
      docks: { title: "Пристань", x: 67, y: 81, area: "51% 70%, 58% 65%, 69% 66%, 78% 69%, 100% 76%, 100% 91%, 84% 94%, 61% 91%" }
    }
  },
  "bandit-camp": {
    title: "Лагерь разбойников", x: 59, y: 31, icon: "camp",
    text: "За частоколом в лесной ложбине стоят шатры и дозорная вышка.",
    spots: {
      fire: { title: "Костёр", x: 33, y: 71, area: "24% 62%, 31% 54%, 36% 54%, 40% 62%, 42% 68%, 37% 72%, 27% 71%" },
      tent: { title: "Шатёр атамана", x: 58.8, y: 56, area: "42% 46%, 54% 31%, 58% 16%, 63% 24%, 76% 41%, 72% 56%, 63% 61%, 45% 60%" },
      store: { title: "Склад", x: 81, y: 76, area: "71% 48%, 99% 34%, 100% 69%, 94% 78%, 76% 76%, 73% 68%" },
      lookout: { title: "Дозор", x: 80, y: 23, area: "72% 11%, 75% 1%, 84% 5%, 88% 11%, 88% 22%, 91% 31%, 83% 31%, 73% 23%" }
    }
  },
  watchtower: {
    title: "Сторожевая башня", x: 25, y: 27, icon: "tower",
    text: "Каменная застава стоит на уступе над речной долиной.",
    spots: {
      tower: { title: "Башня", x: 53.6, y: 44, area: "42% 15%, 49% 4%, 58% 0%, 64% 11%, 66% 19%, 62% 32%, 61% 43%, 56% 50%, 45% 48%" },
      guardroom: { title: "Караульная", x: 36.4, y: 81, area: "5% 56%, 30% 30%, 36% 32%, 45% 57%, 45% 77%, 34% 83%, 16% 85%, 10% 75%" },
      armory: { title: "Оружейная", x: 70.5, y: 84, area: "58% 61%, 67% 40%, 80% 47%, 88% 61%, 87% 74%, 82% 83%, 66% 86%, 61% 80%" },
      gate: { title: "Ворота", x: 88.3, y: 47, area: "79% 26%, 86% 16%, 93% 20%, 97% 28%, 96% 46%, 91% 51%, 80% 47%" }
    }
  },
  "forest-hut": {
    title: "Хижина в лесу", x: 16, y: 63, icon: "village",
    text: "За ручьём стоят хижина, колодец и навес для трав.",
    spots: {
      cabin: { title: "Хижина", x: 42.3, y: 61, area: "6% 33%, 19% 16%, 40% 1%, 47% 12%, 56% 36%, 54% 58%, 49% 64%, 28% 62%, 25% 49%, 11% 43%" },
      well: { title: "Колодец", x: 18.6, y: 86, area: "3% 53%, 12% 39%, 23% 44%, 27% 56%, 27% 82%, 21% 93%, 8% 91%, 4% 74%" },
      herbs: { title: "Сушилка трав", x: 86.6, y: 60, area: "74% 33%, 91% 24%, 100% 30%, 100% 62%, 88% 68%, 76% 64%" }
    }
  }
};

const prologue = {
  title: "Северный тракт",
  start: "trail",
  exit: "camp",
  points: {
    trail: { name: "Тракт", x: 12, y: 70, icon: "◇", text: "Две дороги сходятся на развилке. До деревни хватит одного полного фонаря." },
    fork: { name: "Развилка", x: 31, y: 53, icon: "◇", text: "Верхняя тропа короче, но её перекрывает завал. Нижняя ведёт к припасам на старом посту." },
    rubble: { name: "Завал", x: 54, y: 31, icon: "✕", text: "За камнями видны огни деревни. Разобрать завал можно за одну единицу света." },
    hollow: { name: "Лощина", x: 49, y: 75, icon: "◇", text: "Обходная тропа ведёт к старому посту." },
    post: { name: "Старый пост", x: 70, y: 63, icon: "◆", text: "В тайнике осталась одна деталь для фонаря. Отсюда до деревни два света.", metal: 1 },
    camp: { name: "Деревня", x: 85, y: 37, icon: "⌂", text: "В таверне можно отдохнуть перед вылазкой." }
  },
  paths: [
    ["trail", "fork", 1], ["fork", "rubble", 1], ["fork", "hollow", 1],
    ["hollow", "post", 1], ["post", "camp", 2], ["rubble", "camp", 1, "rubble"]
  ]
};

const regions = {
  forest: {
    hub: blackwood.hub,
    title: "Сумеречный лес", x: 30, y: 46, icon: "forest",
    text: "В лесу можно найти металл или наткнуться на зверя. Исследуйте точки, чтобы узнать, что там ждёт.",
    start: "entry", exit: "entry",
    points: {
      entry: { name: "Опушка", x: 15, y: 67, icon: "⌂", text: "Отсюда можно вернуться с добычей." },
      fork: { name: "Перекрёсток", x: 39, y: 49, icon: "◇", text: "Отсюда можно выйти к сторожке или на Просеку." },
      resource: { name: "Просека", x: 76, y: 71, icon: "◇", text: "За Просекой тропа ведёт к Дальнему складу." },
      fight: { name: "Сторожка", x: 73, y: 29, icon: "◇", text: "Старая сторожка стоит у северной тропы." },
      warehouse: { name: "Дальний склад", x: 88, y: 50, icon: "⌂", text: "Путь от склада к выходу лежит через Просеку." }
    },
    paths: [
      ["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1],
      ["resource", "fight", 1], ["entry", "resource", 1, "bridge"], ["resource", "warehouse", 1]
    ]
  },
  quarry: {
    hub: blackwood.hub,
    title: "Седой карьер", x: 76, y: 60, icon: "quarry",
    text: "В карьере можно найти металл, а на тропах попадается бродячий страж. Исследуйте точки, чтобы узнать, что там ждёт.",
    start: "entry", exit: "entry",
    points: {
      entry: { name: "Спуск", x: 15, y: 32, icon: "⌂", text: "Подъём отсюда ведёт к выходу из карьера." },
      fork: { name: "Каменный мост", x: 43, y: 53, icon: "◇", text: "За мостом тропы расходятся к отвалу и нижнему складу." },
      resource: { name: "Отвал", x: 75, y: 43, icon: "◇", text: "За отвалом тропа ведёт в Нижнюю штольню." },
      fight: { name: "Нижний склад", x: 73, y: 74, icon: "◇", text: "Склад устроен под обрывом." },
      shaft: { name: "Нижняя штольня", x: 58, y: 20, icon: "◇", text: "Из штольни виден короткий спуск к выходу." }
    },
    paths: [
      ["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1],
      ["resource", "fight", 1], ["resource", "shaft", 1], ["shaft", "entry", 1, "descent"]
    ]
  }
};

const EXPEDITION_EVENTS = {
  cache: { cache: true, text: "Вы обнаружили тайник." },
  metal: { metal: 2, text: "Среди обломков лежат две детали. Сбор стоит 1 свет." },
  forestEnemy: { enemy: "Лесной зверь", openingIntent: "attack", text: "Лесной зверь преграждает путь. Его можно обойти или вступить в бой." },
  quarryEnemy: { enemy: "Бродячий страж", openingIntent: "guard", text: "Бродячий страж заметил вас. Можно вступить в бой или продолжить путь." },
  rope: { rope: true, text: "В штольне найден трос. Возьмите его за 1 свет и донесите до выхода." },
  amulet: { enemy: "Бродячий страж", openingIntent: "guard", amulet: true, text: "Бродячий страж охраняет тайник с амулетом." }
};

const worldRegions = [
  blackwood,
  { name: "Старый Вал", x: 30, y: 22 },
  { name: "Зеркальное озеро", x: 19, y: 39 },
  { name: "Речной Приют", x: 21, y: 63 },
  { name: "Золотые Луга", x: 46, y: 83 },
  { name: "Снежный хребет", x: 75, y: 24 },
  { name: "Дальние земли", x: 82, y: 57 }
];

const elements = Object.fromEntries([
  "hud", "scene-title", "objective", "scene", "scene-content", "hero-panel", "map-plot", "routes", "pins",
  "scene-tag", "legend", "details", "details-body", "announcement", "encounter",
  "quarry-combat", "quarry-title", "quarry-hexes", "quarry-hero", "quarry-guard", "quarry-hero-ring", "quarry-swing", "quarry-actions",
  "quarry-order-list", "quarry-meters", "quarry-status",
  "camp-spots", "village-spots", "settlement-spots", "village-region-exit", "village-region-name",
  "regional-world-map", "departure-dialog", "departure-warning",
  "expedition-event-dialog", "expedition-event-title", "expedition-event-description",
  "nav-camp", "nav-hero", "map-world", "map-location", "fullscreen-button",
  "journal-panel", "quest-list", "completed-quest-list",
  "quests-current-tab", "quests-current-panel", "quests-current-empty",
  "quests-completed-tab", "quests-completed-panel", "quests-completed-empty"
].map(id => [id, document.getElementById(id)]));

let state;
let heroOpen = false;
let selectedHeroSlot = null;
let worldMapOpen = false;
let questJournal;

function currentHub(region = state.region) {
  return HUBS[regions[region]?.hub] ?? HUBS.camp;
}

function hubSpots() {
  return elements[currentHub().id + "-spots"];
}

function hubSpotSection(section = state.campSection) {
  return currentHub().id === "village" && section === "storage" ? "workshop" : section;
}

function freshRun(message = "") {
  return {
    view: "prologue",
    campSection: null,
    point: "trail",
    selected: "trail",
    region: "forest",
    light: BASE_LIGHT,
    maxLight: BASE_LIGHT,
    health: MAX_HEALTH,
    stamina: MAX_STAMINA,
    metal: 0,
    cargo: 0,
    crateLocation: null,
    recovered: false,
    carriedRope: false,
    storedRope: false,
    amulet: null,
    hookCrafted: false,
    equipment: null,
    oilUsed: false,
    bridgeRestored: false,
    crateDelivered: false,
    expedition: null,
    explored: new Set(),
    resolved: new Set(),
    battle: null,
    previousPoint: null,
    lastResult: message
  };
}

function log(message) {
  state.lastResult = message;
}

function currentMap() {
  if (state.view === "prologue") return prologue;
  if (state.view === "region") return regions[state.region];
  return null;
}

function hasLens() {
  return state.maxLight === UPGRADED_LIGHT;
}

function hookEquipped() {
  return state.equipment === "hook";
}

function ropeQuestActive(game) {
  return game.maxLight === UPGRADED_LIGHT && !game.hookCrafted && !game.storedRope && !game.carriedRope;
}

function crateQuestActive(game) {
  return game.bridgeRestored && !game.crateDelivered;
}

function eventAt(game, point) {
  if (game.view === "prologue") return prologue.points[point];
  const event = game.expedition?.events[point];
  return Object.hasOwn(EXPEDITION_EVENTS, event) ? EXPEDITION_EVENTS[event] : undefined;
}

function createExpedition(game, legacy = false) {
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
    const resourceEvent = Math.random() < CACHE_CHANCE ? "cache" : "metal";
    for (const event of [resourceEvent, enemy]) {
      const [point] = available.splice(Math.floor(Math.random() * available.length), 1);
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

function guardsBlocking() {
  return Boolean(state.expedition?.guards);
}

function cacheAwaitingChoice() {
  return !state.battle && state.explored.has(state.point) && !state.resolved.has(state.point) &&
    eventAt(state, state.point)?.cache === true;
}

function expeditionDecisionRequired() {
  return guardsBlocking() || cacheAwaitingChoice();
}

function pendingExpeditionEvent() {
  const trip = state.expedition;
  if (!trip) return null;
  if (trip.guards && trip.guards !== trip.acknowledgedGuards) return trip.guards;
  return !trip.acknowledgedCache && cacheAwaitingChoice() ? "cache" : null;
}

function checkReturnEncounter(point, map) {
  const trip = state.expedition;
  if (!trip) return false;
  if (!trip.visited.includes(point)) {
    trip.visited.push(point);
    return false;
  }
  if (trip.seenEvent || trip.returnChecked) return false;
  const skipped = trip.visited.filter(id => id !== map.start && !state.explored.has(id)).length;
  if (skipped < 2) return false;
  trip.returnChecked = true;
  if (Math.random() >= RETURN_ENCOUNTER_CHANCE) return false;
  trip.guards = "approaching";
  log("На обратном пути вы замечаете стражников. Они идут в вашу сторону.");
  return true;
}

function carryingCrate() {
  return state.crateLocation === "carried";
}

function carriedMetal() {
  return state.cargo + (carryingCrate() ? CRATE_METAL : 0);
}

function expeditionLoot() {
  const loot = [];
  if (state.cargo) loot.push(`${state.cargo} металла`);
  if (state.carriedRope) loot.push("трос");
  if (state.amulet === "carried") loot.push(AMULET_NAME);
  if (carryingCrate()) loot.push(`ящик (${CRATE_METAL} металла)`);
  return loot.join(" и ");
}

function bridgePatrolWaiting() {
  return state.bridgeRestored && state.crateDelivered && !state.resolved.has(BRIDGE_PATROL);
}

function isLoadedBridgeReturn(edge) {
  return edge.kind === "bridge" && state.point === "resource" && edge.to === "entry" && carriedMetal() > 0;
}

function transitionCost(light, loaded = carryingCrate()) {
  return light + (loaded ? CRATE_TRAVEL_LIGHT : 0);
}

function links(point, map = currentMap(), loaded = carryingCrate()) {
  return map.paths.flatMap(([from, to, light, kind]) => {
    const cost = transitionCost(light, loaded);
    if (from === point) return [{ to, light: cost, kind }];
    if (to === point && kind !== "descent") return [{ to: from, light: cost, kind }];
    return [];
  });
}

function routeBlocked(kind) {
  if (kind === "descent") return !hookEquipped();
  if (kind === "bridge") return !state.bridgeRestored;
  return kind === "rubble" && !state.resolved.has("rubble");
}

function routeToExit(map = currentMap(), options) {
  return routeToPoints(map, [map.exit], options);
}

function routeToPoints(map, goals, { from = state.point, loaded = carryingCrate() } = {}) {
  const queue = [{ point: from, light: 0, next: null }];
  const visited = new Set();
  while (queue.length) {
    queue.sort((a, b) => a.light - b.light);
    const step = queue.shift();
    if (goals.includes(step.point)) return step;
    if (visited.has(step.point)) continue;
    visited.add(step.point);
    for (const edge of links(step.point, map, loaded)) {
      if (routeBlocked(edge.kind)) continue;
      queue.push({ point: edge.to, light: step.light + edge.light, next: step.next ?? edge.to });
    }
  }
  return null;
}

function enterHub(message) {
  // Keep the saved view shared by villages and camps.
  state.view = "camp";
  state.campSection = null;
  state.point = null;
  state.battle = null;
  state.cargo = 0;
  state.crateLocation = null;
  state.carriedRope = false;
  state.expedition = null;
  if (state.amulet === "carried") state.amulet = null;
  state.explored.clear();
  state.resolved.clear();
  log(message);
}

function canReturnToHub() {
  return state.view === "region" && state.point === currentMap().exit && !state.battle && !expeditionDecisionRequired();
}

function finishExpedition() {
  if (!canReturnToHub()) return;
  const loot = expeditionLoot();
  const metal = carriedMetal();
  const deliveredCrate = carryingCrate();
  const deliveredAmulet = state.amulet === "carried";
  const firstCrate = deliveredCrate && !state.crateDelivered;
  state.metal += metal;
  if (metal > 0) state.recovered = true;
  if (state.carriedRope) state.storedRope = true;
  if (deliveredAmulet) state.amulet = "stored";
  if (firstCrate) state.crateDelivered = true;
  const hub = currentHub();
  let message = loot
    ? `Добыча доставлена ${hub.to} — ${loot}.`
    : `Вы вернулись ${hub.to}.`;
  if (deliveredCrate) {
    const amount = metal === CRATE_METAL ? `${metal} металла` : `${metal} ед. металла`;
    message = `Ящик доставлен. На склад добавлено ${amount}.`;
  }
  if (firstCrate) message += " На карте Сумеречного леса отмечен патруль у моста.";
  if (deliveredAmulet) message += " Экипируйте находку в слоте «Амулет» на вкладке «Герой».";
  enterHub(message);
}

function failTrip(reason) {
  if (state.view === "prologue") {
    state = freshRun(`${reason} Вы снова на тракте с полным фонарём.`);
  } else {
    enterHub(`${reason} Добыча вылазки потеряна. Подготовьтесь к новой вылазке.`);
  }
}

function moveTo(to, previousResult = "") {
  const map = currentMap();
  if (!map || state.battle || expeditionDecisionRequired()) return;
  const edge = links(state.point, map).find(path => path.to === to);
  if (!edge || state.light < edge.light || routeBlocked(edge.kind)) return;
  if (isLoadedBridgeReturn(edge) && bridgePatrolWaiting()) {
    state.battle = { name: "Патруль у моста", health: ENEMY_HEALTH, intent: "guard", crossing: to, swordStrikes: 0 };
    state.expedition.seenEvent = true;
    log("Патруль преградил обратный путь с добычей. Свет за переход спишется после боя.");
    return;
  }

  state.light -= edge.light;
  state.previousPoint = state.point;
  state.point = to;
  state.selected = to;
  if (state.view === "prologue" && to === map.exit) {
    state.metal += state.cargo;
    enterHub("Вы добрались до деревни. Отдохните в таверне, чтобы восстановить здоровье, свет и силы.");
    return;
  }
  if (!state.light && to !== map.exit) {
    failTrip("Фонарь погас вдали от выхода.");
    return;
  }
  if (checkReturnEncounter(to, map)) return;
  let arrival = `Вы прибыли в точку «${map.points[to].name}».`;
  if (edge.kind === "descent") arrival = "Вы спустились с крюком к выходу.";
  if (edge.kind === "bridge") arrival = `Вы перешли мост к точке «${map.points[to].name}».`;
  log(`${previousResult}${arrival} Свет −${edge.light}.`);
}

function explorePoint() {
  const map = currentMap();
  if (!map || state.battle || guardsBlocking() || state.selected !== state.point || state.explored.has(state.point)) return;
  state.explored.add(state.point);
  if (state.expedition) {
    const event = eventAt(state, state.point);
    const crate = state.crateLocation === state.point;
    if (event || crate) state.expedition.seenEvent = true;
    log(crate ? "Вы нашли квестовый ящик." : event?.text ?? "Вы осмотрели точку. Здесь ничего не произошло.");
  } else {
    log(`Вы осмотрели точку «${map.points[state.point].name}».`);
  }
}

function resolveCache(search) {
  if (!cacheAwaitingChoice() || pendingExpeditionEvent() || (search && state.light <= CACHE_LIGHT_COST)) return;
  state.resolved.add(state.point);
  if (!search) {
    log("Вы прошли мимо тайника.");
    return;
  }

  state.light -= CACHE_LIGHT_COST;
  const spentLight = `Свет −${CACHE_LIGHT_COST}.`;
  const roll = Math.random();
  if (roll < CACHE_METAL_CHANCE) {
    state.cargo += CACHE_METAL;
    log(`В тайнике найдено ${CACHE_METAL} металла. ${spentLight}`);
    return;
  }
  if (roll < CACHE_METAL_CHANCE + CACHE_TRAP_CHANCE) {
    const damage = Math.min(state.health, CACHE_TRAP_DAMAGE);
    state.health -= damage;
    const result = `Сработала ловушка. Здоровье −${damage}. ${spentLight}`;
    if (state.health === 0) failTrip(`${result} Вы потеряли сознание.`);
    else log(result);
    return;
  }
  log(`Тайник оказался пуст. ${spentLight}`);
}

function collect() {
  const event = eventAt(state, state.point);
  if ((!event?.metal && !event?.rope) || !state.explored.has(state.point) || state.resolved.has(state.point) ||
      state.battle || guardsBlocking()) return;
  const cost = state.view === "region" ? 1 : 0;
  if (state.light < cost) return;

  state.light -= cost;
  if (!state.light) {
    failTrip("Фонарь погас во время сбора.");
    return;
  }
  if (event.rope) {
    state.carriedRope = true;
    log(`Трос собран. Донесите его до ${currentHub().genitive}, чтобы сделать крюк.`);
  } else {
    state.cargo += event.metal;
    log(`Найден металл +${event.metal}. Добычу нужно донести до ${currentHub().genitive}.`);
  }
  state.resolved.add(state.point);
}

function takeAmulet() {
  if (!eventAt(state, state.point)?.amulet || !state.resolved.has(state.point) || state.amulet || state.battle || guardsBlocking()) return;
  state.amulet = "carried";
  log(`Найден ${AMULET_NAME.toLowerCase()}. Донесите его до ${currentHub().genitive}.`);
}

function takeCrate() {
  if (state.view !== "region" || state.battle || guardsBlocking() || !state.explored.has(state.point) ||
      state.crateLocation !== state.point || state.light < CRATE_PICKUP_LIGHT) return;
  state.light -= CRATE_PICKUP_LIGHT;
  if (!state.light && state.point !== currentMap().exit) {
    failTrip("Фонарь погас при подъёме ящика.");
    return;
  }
  state.crateLocation = "carried";
  log(`Вы подняли ящик. Свет −${CRATE_PICKUP_LIGHT}. Теперь каждый переход дороже на ${CRATE_TRAVEL_LIGHT} свет.`);
}

function leaveCrate() {
  if (state.view !== "region" || !carryingCrate()) return;
  state.crateLocation = state.point;
  const patrol = state.battle?.crossing;
  if (patrol && !state.cargo) state.battle = null;
  const message = `Ящик оставлен в точке «${currentMap().points[state.point].name}».`;
  log(patrol && !state.battle ? `${message} Патруль прекратил бой.` : message);
  if (!state.battle) state.selected = state.point;
}

function clearRubble() {
  if (state.view !== "prologue" || state.point !== "rubble" || !state.explored.has("rubble") ||
      state.resolved.has("rubble") || state.light < 1) return;
  state.light -= 1;
  if (!state.light) {
    failTrip("Фонарь погас у завала.");
    return;
  }
  state.resolved.add("rubble");
  log("Завал разобран. Открылась короткая тропа в деревню.");
}

function isLightLow() {
  return state.light <= 2;
}

function needsLightRefill() {
  return state.light < state.maxLight;
}

function needsStaminaRest() {
  return state.stamina / MAX_STAMINA < 0.8;
}

function isStaminaCritical() {
  return state.stamina / MAX_STAMINA < 0.25;
}

function canDepart() {
  return state.health > 0 && state.light > 0;
}

function needsHubRest() {
  return state.health < MAX_HEALTH || needsLightRefill() || state.stamina < MAX_STAMINA;
}

function restAtHub() {
  if (state.view !== "camp" || state.campSection !== "fire" || !needsHubRest()) return;
  state.health = MAX_HEALTH;
  state.light = state.maxLight;
  state.stamina = MAX_STAMINA;
  log(`${currentHub().restPlace} восстановлены здоровье, свет и запас сил.`);
}

function startExpedition() {
  if (state.view !== "location-map" || !Object.hasOwn(regions, state.selected) || !canDepart()) return;
  state.region = state.selected;
  state.view = "region";
  state.oilUsed = false;
  state.crateLocation = state.region === "forest" && crateQuestActive(state) ? "warehouse" : null;
  state.point = currentMap().start;
  state.selected = state.point;
  state.previousPoint = null;
  state.expedition = createExpedition(state);
  log(`Началась вылазка в регион «${currentMap().title}».`);
}

function startFight() {
  const event = eventAt(state, state.point);
  if (!event?.enemy || state.battle || guardsBlocking() || !state.explored.has(state.point) || state.resolved.has(state.point)) return;
  state.battle = {
    name: event.enemy,
    health: ENEMY_HEALTH,
    from: state.previousPoint,
    intent: state.region === "quarry" ? "attack" : event.openingIntent,
    swordStrikes: 0
  };
  if (isQuarryBattle()) restoreQuarryPositions(state.battle, {});
  log(`${event.enemy} вступает в бой.`);
}

function isAmuletStrike() {
  return state.amulet === "equipped" && state.battle.swordStrikes === 1;
}

function damageToEnemy(baseDamage, doubled = false) {
  const damage = state.battle.intent === "guard" ? baseDamage - GUARD_REDUCTION : baseDamage;
  return doubled ? damage * 2 : damage;
}

function fightTurn(action, destination) {
  const battle = state.battle;
  if (!battle) return;
  const quarry = isQuarryBattle();
  const moving = action === "step";
  const skipping = action === "skip";
  if (skipping && !quarry) return;
  if (moving && (!quarry || destination === battle.enemyHex || !quarryNeighbors(battle.heroHex).includes(destination))) return;
  if (quarry && action === "strike" &&
      !quarryAdjacent(QUARRY_HEX_BY_ID.get(battle.heroHex), QUARRY_HEX_BY_ID.get(battle.enemyHex))) return;
  if (quarry && action === "flare" && !quarryLine(battle.heroHex, battle.enemyHex, QUARRY_ATTACK_RANGE).includes(battle.enemyHex)) return;
  const threatened = quarry ? quarryThreat(battle) : [];
  const guarding = battle.intent === "guard";
  const resting = action === "rest";
  const flare = action === "flare";
  let result;

  if (moving) {
    battle.heroHex = destination;
    result = "Вы сделали шаг.";
  } else if (skipping) {
    result = "Вы пропустили ход.";
  } else if (resting) {
    const recovered = Math.min(REST_STAMINA, MAX_STAMINA - state.stamina);
    if (!recovered) return;
    state.stamina += recovered;
    result = `Вы перевели дух. Силы +${recovered}.`;
  } else {
    const cost = flare ? FLARE_STAMINA : STRIKE_STAMINA;
    if (state.stamina < cost) return;
    state.stamina -= cost;
    const amplified = !flare && isAmuletStrike();
    const damage = damageToEnemy(flare ? FLARE_DAMAGE : STRIKE_DAMAGE, amplified);
    if (!flare) battle.swordStrikes += 1;
    const amuletResult = amplified ? `Амулет удвоил урон до ${damage}. ` : "";
    battle.health = Math.max(0, battle.health - damage);
    if (battle.health === 0) {
      state.battle = null;
      if (battle.crossing) {
        state.resolved.add(BRIDGE_PATROL);
        state.selected = battle.crossing;
        const crossingResult = `${amuletResult}Патруль побеждён. Переход через мост свободен.`;
        log(crossingResult);
        moveTo(battle.crossing, crossingResult + " ");
        if (state.point !== battle.crossing) state.selected = state.point;
        return;
      }
      state.cargo += 3;
      if (!battle.roadGuards) state.resolved.add(state.point);
      state.selected = state.point;
      log(`${amuletResult}Бой выигран. Получено 3 металла.`);
      return;
    }
    result = amplified ? amuletResult.trimEnd() : `Урон противнику — ${damage}.`;
  }

  if (guarding) {
    const next = quarry ? quarryEnemyStep(battle) : null;
    if (quarry && next !== battle.enemyHex) {
      battle.enemyHex = next;
      log(`${result} Противник приблизился.`);
    } else log(`${result} Противник остался в защите.`);
  } else if (flare) {
    log(`${result} Вспышка сорвала атаку противника.`);
  } else if (quarry && !threatened.includes(battle.heroHex)) {
    log(`${result} Удар стража прошёл мимо.`);
  } else {
    state.health = Math.max(0, state.health - ENEMY_DAMAGE);
    if (!state.health) {
      failTrip("Вы потеряли сознание в бою.");
      return;
    }
    log(`${result} Ответный удар отнял ${ENEMY_DAMAGE} здоровья.`);
  }
  battle.intent = guarding ? "attack" : "guard";
}

function withdraw() {
  if (!state.battle) return;
  if (state.battle.roadGuards) {
    detourGuards();
    return;
  }
  if (state.battle.crossing) {
    state.battle = null;
    state.selected = state.point;
    log("Вы отошли от моста на Просеку. Патруль остался на месте.");
    return;
  }
  const back = state.battle.from;
  const edge = links(state.point).find(path => path.to === back);
  if (!edge || state.light < edge.light) return;
  state.battle = null;
  moveTo(back);
}

function hideFromGuards() {
  if (state.expedition?.guards !== "approaching") return;
  const roll = Math.random();
  if (roll < 0.5) {
    state.expedition.guards = null;
    log("Вы спрятались. Стражники прошли мимо.");
  } else if (roll < 0.65) {
    state.expedition.guards = null;
    log("Стражники заметили вас, но пропустили дальше.");
  } else {
    state.expedition.guards = "noticed";
    log("Стражники заметили вас и преградили дорогу.");
  }
}

function fightGuards() {
  if (!guardsBlocking()) return;
  state.expedition.guards = null;
  state.battle = {
    name: ROAD_GUARDS, health: ENEMY_HEALTH, intent: state.region === "quarry" ? "attack" : "guard",
    swordStrikes: 0, roadGuards: true
  };
  if (isQuarryBattle()) restoreQuarryPositions(state.battle, {});
  log("Вы вступили в бой с дорожными стражниками.");
}

function bribeGuards() {
  if (state.expedition?.guards !== "noticed" || state.cargo + state.metal < GUARD_BRIBE) return;
  const carried = Math.min(state.cargo, GUARD_BRIBE);
  state.cargo -= carried;
  state.metal -= GUARD_BRIBE - carried;
  state.expedition.guards = null;
  log(`Стражники пропустили вас за ${GUARD_BRIBE} металла.`);
}

function canDetourGuards() {
  return state.light > GUARD_DETOUR_LIGHT || (state.light === GUARD_DETOUR_LIGHT && state.point === currentMap().exit);
}

function detourGuards() {
  if ((!guardsBlocking() && !state.battle?.roadGuards) || !canDetourGuards()) return;
  state.light -= GUARD_DETOUR_LIGHT;
  state.expedition.guards = null;
  state.battle = null;
  log(`Вы обошли стражников. Свет −${GUARD_DETOUR_LIGHT}.`);
}

function applyUpgrade() {
  if (state.view !== "camp" || state.campSection !== currentHub().lensSection ||
      !state.recovered || hasLens() || state.metal < UPGRADE_COST) return;
  state.metal -= UPGRADE_COST;
  state.maxLight = UPGRADED_LIGHT;
  log(`Линза установлена. Ёмкость фонаря выросла с 5 до 7. ${currentHub().restPlace} можно пополнить свет.`);
}

function restoreBridge() {
  if (state.view !== "camp" || state.campSection !== currentHub().bridgeSection || state.bridgeRestored || state.metal < BRIDGE_COST) return;
  state.metal -= BRIDGE_COST;
  state.bridgeRestored = true;
  log("Мост в Сумеречном лесу восстановлен. Между Опушкой и Просекой открыт прямой переход.");
}

function craftHook() {
  if (state.view !== "camp" || state.campSection !== "workshop" || !state.storedRope || state.hookCrafted) return;
  state.storedRope = false;
  state.hookCrafted = true;
  log("Крюк собран.");
}

function equip(item) {
  if (state.view !== "camp" || !state.hookCrafted || !Object.hasOwn(EQUIPMENT, item)) return;
  state.equipment = item;
}

function equipAmulet() {
  if (state.view !== "camp" || state.amulet !== "stored") return;
  state.amulet = "equipped";
  log(`Экипирован ${AMULET_NAME.toLowerCase()}.`);
}

function canUseOil() {
  return state.view === "region" && state.equipment === "oil" && !state.oilUsed && state.light < state.maxLight;
}

function useOil() {
  if (!canUseOil()) return;
  const restored = Math.min(OIL_LIGHT, state.maxLight - state.light);
  state.light += restored;
  state.oilUsed = true;
  log(`Вы долили масло в фонарь. Свет +${restored}.`);
}

function isRegionalDestination(id) {
  return Object.hasOwn(regions, id) || Object.hasOwn(SETTLEMENTS, id);
}

function select(value) {
  if (state.battle || expeditionDecisionRequired()) return;
  const points = currentMap()?.points;
  if (state.view === "location-map" ? isRegionalDestination(value) : points && Object.hasOwn(points, value)) {
    state.selected = value;
  }
}

function visitSettlement(id) {
  if (state.view !== "location-map" || !Object.hasOwn(SETTLEMENTS, id)) return;
  state.view = "settlement";
  state.selected = id;
  state.campSection = null;
}

const actions = {
  select,
  move: moveTo,
  explore: explorePoint,
  searchCache: () => resolveCache(true),
  skipCache: () => resolveCache(false),
  clear: clearRubble,
  collect,
  takeAmulet,
  takeCrate,
  leaveCrate,
  fight: startFight,
  hideFromGuards,
  fightGuards,
  bribeGuards,
  detourGuards,
  quarryStep: cell => fightTurn("step", cell),
  quarrySkip: () => fightTurn("skip"),
  strike: () => fightTurn("strike"),
  flare: () => fightTurn("flare"),
  recoverStamina: () => fightTurn("rest"),
  withdraw,
  locationMap: () => {
    if (state.view === "settlement") {
      state.view = "location-map";
      state.campSection = null;
      return;
    }
    if (state.view !== "camp") return;
    state.view = "location-map";
    state.selected = hasLens() && !state.hookCrafted ? "quarry" : state.region;
  },
  visitSettlement,
  enter: startExpedition,
  return: finishExpedition,
  camp: () => {
    if (state.view === "region") finishExpedition();
    else if (["location-map", "camp", "settlement"].includes(state.view)) {
      state.view = "camp";
      state.campSection = null;
    }
  },
  hubSection: section => {
    if (state.view === "camp" && Object.hasOwn(currentHub().sections, section)) state.campSection = section;
  },
  rest: restAtHub,
  upgrade: applyUpgrade,
  bridge: restoreBridge,
  craft: craftHook,
  equip,
  equipAmulet,
  oil: useOil
};

function button(label, action, { detail = "", note = "", value = "", primary = false, disabled = false, pressed } = {}) {
  const pressedAttribute = pressed === undefined ? "" : ` aria-pressed="${pressed}"`;
  const hint = note ? `<span class="action-note">${note}</span>` : "";
  return `<button type="button" class="action${primary ? " primary" : ""}" data-action="${action}" data-value="${value}"${pressedAttribute}${disabled ? " disabled" : ""}>
    <span>${label}${hint}</span>${detail ? `<small>${detail}</small>` : primary ? '<span class="action-arrow" aria-hidden="true">→</span>' : ""}
  </button>`;
}

function renderEquipmentOptions() {
  if (!state.hookCrafted) return "";
  if (state.view !== "camp") return `<p class="description">Сменить инструмент можно ${currentHub().at}.</p>`;
  const choices = Object.entries(EQUIPMENT).map(([value, item]) =>
    button(item.name, "equip", { detail: item.detail, value, pressed: state.equipment === value })
  ).join("");
  return `<div class="equipment-options" role="group" aria-label="Выбор снаряжения">${choices}</div>`;
}

function statusRow([label, value, tone = ""]) {
  return `<li><span>${label}</span><strong class="${tone}">${value}</strong></li>`;
}

function lightAmount(light) {
  if (light === 1) return "1 свет";
  return light <= 4 ? `${light} света` : `${light} ед. света`;
}

function mapSymbol(kind) {
  const assets = { light: "resources/light.png", metal: "resources/metal.png", amulet: "hero/amulet.webp" };
  const art = assets[kind] ? `<img src="assets/${assets[kind]}" alt="" width="20" height="20">` : "";
  return `<i class="map-symbol map-symbol-${kind}" aria-hidden="true">${kind === "enemy" ? "⚔︎" : art}</i>`;
}

function resourceCost(kind, label) {
  return `<span class="resource-cost">${mapSymbol(kind)}${label}</span>`;
}

function describeMap() {
  const map = currentMap();
  const point = map.points[state.selected];
  const current = state.point === state.selected;
  const edge = links(state.point, map).find(path => path.to === state.selected);
  const blocked = edge && routeBlocked(edge.kind);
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
    const back = routeToExit(map);
    rows.push(["До выхода", back.light ? lightAmount(back.light) : "Вы у выхода", back.light > state.light ? "danger" : ""]);
    const loot = expeditionLoot();
    rows.push(["Добыча на руках", loot || "Пусто", loot ? "good" : ""]);
    if (crate) {
      const loadedBack = routeToExit(map, { from: state.selected, loaded: true }).light;
      rows.push(["До выхода с ящиком", lightAmount(loadedBack)]);
      if (current) {
        const total = CRATE_PICKUP_LIGHT + loadedBack;
        rows.push(["Подъём и путь назад", lightAmount(total), total > state.light ? "danger" : ""]);
      }
    }
    if (state.region === "quarry" && state.selected === "shaft") {
      rows.push(hookEquipped() ? ["Короткий спуск к выходу", "1 свет", "good"] : ["Короткий спуск к выходу", "Нужен крюк"]);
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
      if (!blocked && isLoadedBridgeReturn(edge)) {
        if (bridgePatrolWaiting()) {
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
  if (canLeave) buttons.push(button(`Вернуться ${currentHub().to}`, "return", { primary: current && explored && !crate, detail: expeditionLoot() }));

  if (current && explored && resolved && !crate && !amulet) text = "Здесь всё собрано. Выберите следующий переход.";
  else if (state.view === "region" && explored && !event && !crate) text = "Здесь ничего не обнаружено.";
  if (!current) {
    if (!edge) text += " Сначала подойдите к соседней точке.";

    buttons.push(button("К текущей точке", "select", { value: state.point }));
  }

  const directions = current ? links(state.point, map).map(edge => {
    let detail = `${edge.light}`;
    if (routeBlocked(edge.kind)) detail = "Закрыто";
    else if (state.view === "region") detail = resourceCost("light", lightAmount(edge.light));
    return button(map.points[edge.to].name, "select", { value: edge.to, detail });
  }) : [];
  return { label: current ? "Вы здесь" : "Точка маршрута", title: point.name, text, rows, buttons, directions };
}

function describeCamp() {
  const hub = currentHub();
  const village = hub.id === "village";
  const section = state.campSection;
  const title = hub.sections[section];
  if (section === "fire") {
    if (village) {
      const quest = describeQuests().find(quest => quest.id === "supplies");
      return {
        title,
        text: "Отдых восстановит здоровье, свет и запас сил.",
        rows: [],
        buttons: [button("Отдохнуть", "rest", { primary: true, disabled: !needsHubRest() })],
        afterActions: `<section class="village-quest">
          <h4>${quest.title}</h4><p class="quest-status${quest.done ? " completed" : ""}">${quest.status}</p>
          <p>${quest.text}</p>
        </section>`
      };
    }
    return {
      title,
      text: "Здесь пополняются здоровье, фонарь и запас сил.",
      rows: [
        ["Здоровье", `${state.health} / ${MAX_HEALTH}`],
        ["Свет", `${state.light} / ${state.maxLight}`],
        ["Запас сил", `${state.stamina} / ${MAX_STAMINA}`]
      ],
      buttons: []
    };
  }
  if (section === "storage") {
    return {
      title,
      text: "Здесь хранятся находки, доставленные из вылазок.",
      rows: [
        ["Металл на складе", state.metal],
        ["Трос для крюка", state.storedRope ? "1" : state.hookCrafted ? "Использован" : "Нет"],
        ["Первый ящик из леса", state.crateDelivered ? "Доставлен" : "Ожидается", state.crateDelivered ? "good" : ""],
        ...(state.amulet ? [[AMULET_NAME, state.amulet === "equipped" ? "Экипирован" : "В кладовой", "good"]] : [])
      ],
      buttons: [renderEquipmentOptions(), village ? button("К ремесленнику", "hubSection", { value: "workshop" }) : ""]
    };
  }
  if (section === "forge") {
    return {
      title,
      text: state.bridgeRestored ? "Мост к Просеке открыт." : "Кузнец поможет восстановить мост к Просеке.",
      rows: [],
      buttons: []
    };
  }
  const storage = village ? button("Кладовая", "hubSection", { value: "storage" }) : "";
  if (section === "workshop" && state.hookCrafted) {
    return {
      title,
      text: "Инструмент для вылазки можно выбрать в кладовой или на вкладке «Герой».",
      rows: [["Крюк", "Собран", "good"]],
      buttons: [storage]
    };
  }
  if (section === "workshop" && state.storedRope) {
    return {
      title,
      text: "Соберите крюк из троса, чтобы открыть короткий спуск из штольни к выходу.",
      rows: [["Трос на складе", "1", "good"], ["Путь от штольни до выхода", "3 → 1 свет"]],
      buttons: [button("Собрать крюк", "craft", { primary: true }), storage]
    };
  }
  if (section === "workshop" && village) {
    return {
      title,
      text: "Для сборки крюка понадобится трос из Нижней штольни.",
      rows: [],
      buttons: [storage]
    };
  }
  const installed = hasLens();
  const canUpgrade = state.recovered && state.metal >= UPGRADE_COST;
  const install = installed ? "" : button("Установить линзу", "upgrade", { disabled: !canUpgrade, primary: true });
  const effect = installed ? `Ёмкость · ${UPGRADED_LIGHT} ед. света` : `Ёмкость · ${BASE_LIGHT} → ${UPGRADED_LIGHT}`;
  let text = installed
    ? "За тросом отправляйтесь в нижнюю штольню Седого карьера. Полного фонаря хватит на дорогу туда, сбор и возвращение."
    : canUpgrade ? "" : `Соберите металл в первой вылазке и принесите его ${hub.to}.`;
  if (installed && state.storedRope) text = "Трос уже в кладовой. Соберите крюк у ремесленника.";
  if (installed && state.hookCrafted) text = "Маслёнка пополняет фонарь на 2 света один раз за вылазку. Её можно взять в кладовой или на вкладке «Герой».";
  return {
    title,
    feature: `<article class="camp-upgrade${installed ? " installed" : ""}">
      <img src="assets/lantern-lens.png" alt="" width="90" height="90">
      <div>
        <h3>Линза фонаря</h3>
        <p>${effect}</p>
        <p class="upgrade-status">${installed ? "Установлена" : `Металл · ${state.metal} / ${UPGRADE_COST}`}</p>
      </div>
      ${install}
    </article>`,
    text,
    rows: [],
    buttons: []
  };
}

function describeQuests() {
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

  const metal = carriedMetal();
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
      status: state.crateDelivered ? "Выполнено" : carryingCrate() ? "Доставка ящика"
        : droppedCrate || state.bridgeRestored ? "Поиск ящика" : "Подготовка",
      text: state.crateDelivered ? `Первый ящик доставлен ${hub.to}. Теперь мост охраняет патруль.`
        : carryingCrate() ? `Донесите ящик до выхода и вернитесь ${hub.to}.`
          : droppedCrate ? `Заберите оставленный ящик в точке «${droppedCrate.name}».`
            : state.bridgeRestored ? `Доставьте ящик с Дальнего склада ${hub.to}.`
              : `Восстановите мост к Просеке ${village ? "у кузнеца " : ""}за ${BRIDGE_COST} металла, затем доставьте ящик с Дальнего склада.`,
      target: carryingCrate() ? { campSection: "storage" } : droppedCrate || state.bridgeRestored ? crateTarget : bridgeTarget
    }
  ];
}

function describeLocationMap() {
  const hub = currentHub();
  if (Object.hasOwn(SETTLEMENTS, state.selected)) {
    const settlement = SETTLEMENTS[state.selected];
    return {
      preview: state.selected,
      settlement: true,
      title: settlement.title,
      text: settlement.text,
      rows: [],
      buttons: [
        button("Войти в поселение", "visitSettlement", { primary: true, value: state.selected }),
        button(`Назад ${hub.to}`, "camp")
      ]
    };
  }
  const region = regions[state.selected];
  const rows = [["Сбор", "+2 металла"], ["Бой", "+3 металла"]];
  if (state.selected === "quarry") {
    if (!state.amulet) rows.push(["Артефакт", "Нижний склад"]);
    if (hookEquipped()) rows.push(["Спуск из штольни", "Открыт", "good"]);
    else if (state.hookCrafted) rows.push(["Спуск из штольни", "Нужен крюк"]);
    else if (ropeQuestActive(state)) rows.push(["Нижняя штольня", "Трос · маршрут на 7 ед. света"]);
  } else {
    rows.push(["Мост к Просеке", state.bridgeRestored ? "Восстановлен" : "Разрушен", state.bridgeRestored ? "good" : ""]);
    if (crateQuestActive(state)) rows.push(["Дальний склад", `Квестовый ящик · ${CRATE_METAL} металла`]);
    if (bridgePatrolWaiting()) rows.push(["Патруль на мосту", "Перехватывает добычу на обратном пути", "danger"]);
  }
  return {
    preview: state.selected,
    title: region.title,
    text: canDepart() ? region.text : `Для вылазки нужно восстановить свет и здоровье ${hub.restPlace.toLowerCase()}.`,
    rows,
    buttons: [
      button("Войти в локацию", "enter", { primary: true, disabled: !canDepart() }),
      button(`Назад ${hub.to}`, "camp")
    ]
  };
}

function describeCache() {
  const { light: back } = routeToExit();
  const canSearch = state.light > CACHE_LIGHT_COST;
  const note = !canSearch ? "После обыска фонарь погаснет"
    : state.light - CACHE_LIGHT_COST < back ? "Света может не хватить на обратный путь" : "";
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
  const canDetour = canDetourGuards();
  const detourNote = state.light < GUARD_DETOUR_LIGHT ? "Недостаточно света" : "Не хватит света на путь к выходу";
  buttons.push(button("Обойти стражу", "detourGuards", {
    detail: resourceCost("light", lightAmount(GUARD_DETOUR_LIGHT)), disabled: !canDetour, note: canDetour ? "" : detourNote
  }));
  return { label: "Обратный путь", title: ROAD_GUARDS, notice: state.expedition.guards, rows: [], buttons };
}

function describeBattle() {
  const route = routeToExit();
  const retreat = links(state.point).find(edge => edge.to === state.battle.from);
  const patrol = Boolean(state.battle.crossing);
  const guarding = state.battle.intent === "guard";
  const amplified = isAmuletStrike();
  const strike = damageToEnemy(STRIKE_DAMAGE, amplified);
  const amuletStatus = amplified ? "Следующий удар мечом ×2" : state.battle.swordStrikes === 0 ? "Сработает на втором ударе" : "Уже сработал в этом бою";
  const flare = damageToEnemy(FLARE_DAMAGE);
  return {
    label: "Пошаговый бой",
    title: "Ваш ход",
    text: guarding
      ? "Противник тратит ход на защиту. Кнопки показывают урон с её учётом."
      : "Если противник выживет, он ударит в ответ. Вспышка фонаря сорвёт атаку.",
    rows: [
      ["Запас сил", `${state.stamina} / ${MAX_STAMINA}`],
      ...(state.amulet === "equipped" ? [["Амулет", amuletStatus, amplified ? "good" : ""]] : []),
      ["До выхода", lightAmount(route.light), state.light < route.light ? "danger" : ""]
    ],
    buttons: [
      button(amplified ? "Ударить с амулетом" : "Ударить", "strike", {
        detail: `Урон ${strike} · Силы −${STRIKE_STAMINA}`, primary: true, disabled: state.stamina < STRIKE_STAMINA
      }),
      button("Ослепить фонарём", "flare", {
        detail: `Урон ${flare} · Силы −${FLARE_STAMINA}`, disabled: state.stamina < FLARE_STAMINA
      }),
      button("Перевести дух", "recoverStamina", {
        detail: state.stamina === MAX_STAMINA ? "Полный запас" : `Силы +${Math.min(REST_STAMINA, MAX_STAMINA - state.stamina)}`,
        disabled: state.stamina === MAX_STAMINA
      }),
      state.battle.roadGuards ? button("Обойти стражу", "withdraw", {
        detail: `Свет −${GUARD_DETOUR_LIGHT}`, disabled: !canDetourGuards()
      }) : button("Отступить", "withdraw", {
        detail: patrol ? "На Просеку" : retreat ? `Свет −${retreat.light}` : "",
        disabled: !patrol && (!retreat || state.light < retreat.light)
      })
    ]
  };
}

function renderOilAction() {
  if (state.view !== "region" || state.equipment !== "oil") return "";
  const restored = Math.min(OIL_LIGHT, state.maxLight - state.light);
  const detail = state.oilUsed ? "Пусто" : restored ? `Свет +${restored}` : "Фонарь полон";
  return button("Долить масло", "oil", { detail, disabled: !canUseOil() });
}

function describeHeroSlots() {
  const tool = EQUIPMENT[state.equipment];
  return {
    head: { label: "Голова", icon: "hood" },
    amulet: {
      label: "Амулет", icon: "amulet", item: state.amulet === "equipped" ? AMULET_NAME : undefined,
      shortItem: state.amulet === "equipped" ? "Второго удара" : undefined,
      text: state.amulet === "carried" ? `Донесите амулет до ${currentHub().genitive}, чтобы экипировать его.`
        : state.amulet ? AMULET_SKILL : "Артефакт можно найти на Нижнем складе Седого карьера."
    },
    armor: { label: "Броня", icon: "armor" },
    light: {
      label: "Фонарь", item: hasLens() ? "С линзой" : "Обычный", icon: "lantern",
      rows: [["Запас света", `${state.light} / ${state.maxLight}`]]
    },
    weapon: {
      label: "Оружие", item: "Меч", icon: "sword",
      rows: [["Урон мечом", STRIKE_DAMAGE], ["Расход сил за удар", STRIKE_STAMINA]]
    },
    tool: {
      label: "Инструмент", item: tool?.name, icon: tool ? state.equipment : "tool",
      text: tool?.detail
    }
  };
}

function describeHeroSkills() {
  const amuletEquipped = state.amulet === "equipped";
  return {
    "second-strike": {
      label: "Пассивное умение", item: "Второй удар", empty: !amuletEquipped,
      text: AMULET_SKILL,
      rows: [[amuletEquipped ? "Источник" : "Требуется", AMULET_NAME, amuletEquipped ? "good" : ""]]
    },
    "empty-passive": {
      label: "Пассивное умение", item: "Свободный слот", empty: true,
      text: "В этом слоте нет пассивного умения."
    },
    strike: {
      label: "Активное умение", item: "Удар мечом",
      rows: [["Базовый урон", STRIKE_DAMAGE], ["Расход сил", STRIKE_STAMINA]]
    },
    "recover-stamina": {
      label: "Активное умение", item: "Перевести дух",
      text: "Даёт противнику сделать ход.",
      rows: [["Восстановление сил", `До ${REST_STAMINA}`]]
    },
    flare: {
      label: "Активное умение", item: "Вспышка фонаря",
      text: "Срывает подготовленный удар противника.",
      rows: [["Базовый урон", FLARE_DAMAGE], ["Расход сил", FLARE_STAMINA]]
    }
  };
}

function renderHeroSkills() {
  const skills = describeHeroSkills();
  const groups = [
    { label: "Пассивные умения", slots: ["second-strike", "empty-passive"] },
    { label: "Активные умения", slots: ["strike", "recover-stamina", "flare"] }
  ];
  return `<div class="hero-skills" role="group" aria-label="Умения героя">
    ${groups.map(({ label, slots }) => `<section class="hero-skill-group" aria-label="${label}">
      <h3>${label}</h3>
      <div class="hero-skill-list">
        ${slots.map(id => {
          const { item, empty } = skills[id];
          return `<button type="button" class="hero-card hero-skill${empty ? " empty" : ""}" data-slot="${id}"
            aria-label="${item}" title="${item}" aria-pressed="${id === selectedHeroSlot}" aria-controls="details-body">
            <img src="assets/hero/skills/${id}.webp" alt="" width="128" height="128">
          </button>`;
        }).join("")}
      </div>
    </section>`).join("")}
  </div>`;
}

function renderHero() {
  const stats = [
    { id: "health", label: "Здоровье", value: state.health, max: MAX_HEALTH, icon: "assets/resources/health.png" },
    { id: "stamina", label: "Запас сил", value: state.stamina, max: MAX_STAMINA, icon: "assets/resources/stamina.png" },
    { id: "damage", label: "Урон мечом", value: STRIKE_DAMAGE, icon: "assets/hero/damage.webp" }
  ];
  return `<div class="hero-sheet">
    <div class="hero-loadout">
      <div class="hero-figure">
        <img class="hero-portrait" src="assets/hero-traveler.png" alt="Путник в походном плаще" width="1024" height="1536">
      </div>
      ${Object.entries(describeHeroSlots()).map(([slot, { label, item, shortItem, icon }]) => `
        <button class="hero-card hero-slot${item ? "" : " empty"}" type="button" data-slot="${slot}"
          aria-pressed="${slot === selectedHeroSlot}" aria-controls="details-body">
          <img class="hero-slot-art" src="assets/hero/${icon}.webp" alt="" width="192" height="192">
          <span class="hero-slot-label"><span>${label}</span><strong>${shortItem ?? item ?? "Пусто"}</strong></span>
        </button>`).join("")}
    </div>
    <div class="hero-stats" role="group" aria-label="Характеристики героя">
      ${stats.map(({ id, label, value, max, icon }) => `<div class="hero-card hero-stat" data-stat="${id}">
        <img class="hero-stat-icon" src="${icon}" alt="" width="48" height="48">
        <span class="hero-stat-label">${label}</span>
        <strong class="hero-stat-value">${max === undefined ? value : `${value} / ${max}`}</strong>
        ${max === undefined ? "" : `<span class="stat-meter" style="--fill:${value / max * 100}%" aria-hidden="true"></span>`}
      </div>`).join("")}
    </div>
    ${renderHeroSkills()}
  </div>`;
}

function renderHeroDetails() {
  const slot = describeHeroSlots()[selectedHeroSlot] ?? describeHeroSkills()[selectedHeroSlot];
  const village = currentHub().id === "village";
  const footer = state.view === "camp"
    ? `<div class="camp-footer">${button(village ? blackwood.name : "На карту", village ? "locationMap" : "worldMap", { primary: true })}</div>` : "";
  if (!slot) return `<p class="description">Выберите слот экипировки или умение.</p>${footer}`;
  const canEquipAmulet = selectedHeroSlot === "amulet" && state.view === "camp" && state.amulet === "stored";
  const options = selectedHeroSlot === "tool" ? renderEquipmentOptions() : "";
  const title = slot.item ?? (canEquipAmulet ? AMULET_NAME : "Пусто");
  const text = options && state.view === "camp" ? "" : slot.text ?? (slot.rows ? "" : "В этом слоте нет экипированного предмета.");
  return `<section aria-labelledby="hero-slot-title">
    <header class="details-heading">
      <div class="kicker">${slot.label}</div>
      <div class="details-title"><h3 id="hero-slot-title">${title}</h3></div>
    </header>
    ${text ? `<p class="description">${text}</p>` : ""}
    ${slot.rows ? `<ul class="status-list">${slot.rows.map(statusRow).join("")}</ul>` : ""}
    ${options ? `<div class="hero-equipment-options">${options}</div>` : ""}
    ${canEquipAmulet ? `<div class="hero-equipment-options">${button("Экипировать", "equipAmulet", { primary: true })}</div>` : ""}
  </section>${footer}`;
}

function renderDetails() {
  const body = elements["details-body"];
  if (pendingExpeditionEvent()) {
    const map = currentMap();
    const { light } = routeToExit(map);
    body.innerHTML = `<header class="details-heading">
      <div class="kicker">Вы здесь</div>
      <div class="details-title"><h3>${map.points[state.point].name}</h3></div>
    </header>
    <ul class="status-list">${statusRow(["До выхода", light ? lightAmount(light) : "Вы у выхода", light > state.light ? "danger" : ""])}</ul>`;
    return;
  }
  if (heroOpen) {
    body.innerHTML = renderHeroDetails();
    return;
  }
  const hub = currentHub();
  const result = state.lastResult ? '<p class="action-result"></p>' : "";
  const show = markup => {
    body.innerHTML = markup;
    const output = body.querySelector(".action-result");
    if (output) output.textContent = state.lastResult;
  };
  if (worldMapOpen) {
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
    const spot = SETTLEMENTS[state.selected].spots[state.campSection];
    show(`${spot ? `<header class="details-heading">
      <div class="details-title"><h3>${spot.title}</h3>
        <button class="icon-button" type="button" data-close-camp aria-label="Закрыть панель действий">×</button>
      </div>
      <p class="description">Пока здесь нет доступных действий.</p>
    </header>` : '<p class="description">Выберите место на сцене.</p>'}
    <div class="camp-footer">${button(blackwood.name, "locationMap", { primary: true })}</div>`);
    return;
  }

  const inCamp = state.view === "camp";
  const campMap = inCamp && hub.id === "camp" ? button("На карту", "worldMap", { primary: true }) : "";
  if (inCamp && state.campSection === null) {
    const prompt = needsHubRest() ? `${hub.restPlace} можно восстановить здоровье, свет и силы.`
      : hub.id === "village" ? "Выберите здание." : "Выберите место на сцене.";
    show(`<p class="description">${prompt}</p>
      <div class="camp-footer">${result}${campMap}</div>`);
    return;
  }

  let details;
  if (state.battle) details = describeBattle();
  else if (guardsBlocking()) details = describeGuards();
  else if (cacheAwaitingChoice()) details = describeCache();
  else if (inCamp) details = describeCamp();
  else if (state.view === "location-map") details = describeLocationMap();
  else details = describeMap();
  if (inCamp && state.campSection === hub.bridgeSection &&
      (hub.id === "village" || hasLens() || state.metal >= BRIDGE_COST || state.bridgeRestored)) {
    if (state.crateDelivered) {
      details.rows.push(["Сумеречный лес", "Патруль на мосту", "danger"]);
    }
    details.rows.push(state.bridgeRestored
      ? ["Мост в Сумеречном лесу", "Восстановлен", "good"]
      : ["Мост в Сумеречном лесу", "Опушка ↔ Просека"]);
    if (!state.bridgeRestored) {
      details.buttons.push(button("Восстановить мост", "bridge", {
        detail: `−${BRIDGE_COST} металла`, disabled: state.metal < BRIDGE_COST
      }));
    }
  }
  if (state.equipment && (state.view === "location-map" || state.view === "region")) {
    details.rows.unshift(["Снаряжение", EQUIPMENT[state.equipment].name]);
  }
  if (carryingCrate() && !cacheAwaitingChoice()) {
    details.rows.push(["Ящик", `Переходы +${CRATE_TRAVEL_LIGHT} свет`]);
    details.buttons.push(button("Оставить ящик", "leaveCrate"));
  }
  const description = details.text ? `<p class="description">${details.text}</p>` : "";
  const feedback = details.notice ? `<div class="expedition-notice" data-stage="${details.notice}">
      <span class="expedition-event-icon" aria-hidden="true"></span><p>${EXPEDITION_NOTICES[details.notice].description}</p>
    </div>` : result;
  show(`${details.preview ? `<div class="region-preview${details.settlement ? " settlement-preview" : ""}" data-region="${details.preview}" aria-hidden="true"></div>` : ""}
    <header class="details-heading">
    ${details.label ? `<div class="kicker">${details.label}</div>` : ""}
    <div class="details-title">
      <h3>${details.title}</h3>
      ${inCamp ? '<button class="icon-button" type="button" data-close-camp aria-label="Закрыть панель действий">×</button>' : ""}
    </div>
    ${details.feature ? "" : description}
    </header>
    ${details.feature ? `${details.feature}${description}` : ""}
    ${!details.notice || details.notice === "cache" ? `<ul class="status-list">${details.rows.map(statusRow).join("")}</ul>` : ""}
    ${feedback}
    <div class="actions">${details.buttons.join("")}${renderOilAction()}</div>
    ${details.afterActions ?? ""}
    ${details.directions?.length ? `<section class="next-routes" aria-label="Идти дальше">
      <h3>Идти дальше</h3>
      ${details.directions.join("")}
    </section>` : ""}
    ${campMap ? `<div class="camp-footer">${campMap}</div>` : ""}`);
}

function renderNavigation() {
  const inPrologue = state.view === "prologue";
  const inRegion = state.view === "region";
  const hub = currentHub();
  const camp = elements["nav-camp"];
  camp.disabled = inPrologue || (inRegion && !canReturnToHub());
  camp.title = inPrologue ? "Откроется после пролога" : camp.disabled ? "Вернитесь к выходу из региона" : hub.title;
  camp.firstElementChild.className = `nav-icon nav-icon-${hub.id}`;
  camp.lastElementChild.textContent = hub.title;
  const world = elements["map-world"];
  world.disabled = inPrologue;
  world.title = inPrologue ? "Откроется после пролога" : "Карта мира";

  camp.setAttribute("aria-pressed", !heroOpen && !worldMapOpen && state.view === "camp");
  elements["nav-hero"].setAttribute("aria-pressed", heroOpen);
  world.setAttribute("aria-pressed", !heroOpen && worldMapOpen);
  elements["map-location"].setAttribute("aria-pressed", !heroOpen && !worldMapOpen && state.view !== "camp");
}

function renderHud() {
  const resources = [
    { id: "light", label: "Свет", value: state.light, max: state.maxLight, low: isLightLow() },
    { id: "health", label: "Здоровье", value: state.health, max: MAX_HEALTH },
    { id: "stamina", label: "Запас сил", value: state.stamina, max: MAX_STAMINA },
    { id: "metal", label: "Металл", value: state.metal, carried: carriedMetal() }
  ];
  elements.hud.innerHTML = resources.map(({ id, label, value, max, low, carried }) => `
    <div class="stat${low ? " low" : ""}" data-resource="${id}">
      <span class="stat-icon"><img src="assets/resources/${id}.png" alt="" width="96" height="96"></span>
      <div class="stat-reading">
        <span class="stat-label">${label}</span>
        <span class="stat-value"><strong>${value}</strong>${max !== undefined ? ` <small>/ ${max}</small>` : ""}</span>
        ${max !== undefined ? `<span class="stat-meter" style="--fill:${value / max * 100}%" aria-hidden="true"></span>`
          : carried ? `<small class="stat-carried"><span aria-hidden="true">(+${carried})</span><span class="sr-only">На руках: ${carried}</span></small>` : ""}
      </div>
    </div>`).join("");
}

function renderJournal() {
  const hub = currentHub();
  const lookingForRope = ropeQuestActive(state);
  let campObjective = "Добудьте металл для линзы";
  if (state.hookCrafted) campObjective = "Подготовьтесь к следующей вылазке";
  else if (state.storedRope) campObjective = "Соберите крюк из троса";
  else if (lookingForRope) campObjective = "Отправляйтесь в Седой карьер";
  else if (state.recovered) campObjective = state.metal >= UPGRADE_COST ? `Установите линзу ${hub.at}` : "Соберите металл для линзы";

  let regionObjective = "Соберите металл или победите в бою";
  if (carryingCrate()) regionObjective = `Донесите ящик до ${hub.genitive}`;
  else if (state.carriedRope) regionObjective = `Донесите трос до ${hub.genitive}`;
  else if (lookingForRope && state.region === "quarry") regionObjective = "Возьмите трос в нижней штольне";
  else if (state.cargo) regionObjective = `Донесите добычу до ${hub.genitive}`;

  const objectives = {
    prologue: "Доберитесь до деревни",
    camp: campObjective,
    "location-map": lookingForRope ? "Выберите Седой карьер для поиска троса" : "Выберите локацию для вылазки",
    settlement: "Осмотрите поселение",
    region: regionObjective
  };
  elements.objective.innerHTML = `<small>Цель</small>${state.battle ? "Победите или отступите" : objectives[state.view]}`;
  renderQuestJournal();
}

function showQuestTab(tab) {
  questJournal.tab = tab;
  for (const name of ["current", "completed"]) {
    const selected = name === tab;
    const control = elements[`quests-${name}-tab`];
    control.setAttribute("aria-selected", selected);
    control.tabIndex = selected ? 0 : -1;
    elements[`quests-${name}-panel`].hidden = !selected;
  }
}

function trackedQuest(quests = describeQuests()) {
  return quests.find(quest => !quest.done && quest.id === questJournal.tracked);
}

function renderQuestJournal() {
  const quests = describeQuests();
  const tracked = trackedQuest(quests);
  if (!tracked) questJournal.tracked = null;

  const current = quests.filter(quest => !quest.done);
  const completed = quests.filter(quest => quest.done);
  elements["quest-list"].innerHTML = current.map(quest => {
    const selected = quest.id === questJournal.tracked;
    return `<li>
      <button class="quest-select" type="button" data-track-quest="${quest.id}" aria-pressed="${selected}"
        title="${selected ? "Снять подсказку" : "Отметить на карте"}">
        <span class="quest-title">${quest.title}</span><span class="quest-pin-icon" aria-hidden="true"></span>
        <span class="quest-status">${quest.status}</span>
        <span class="quest-text">${quest.text}</span>
      </button>
    </li>`;
  }).join("");
  elements["completed-quest-list"].innerHTML = completed.map(quest => `<li class="done">
    <h3 class="quest-title">${quest.title}</h3><span class="quest-status">${quest.status}</span><p class="quest-text">${quest.text}</p>
  </li>`).join("");
  elements["quests-current-empty"].hidden = current.length > 0;
  elements["quests-completed-empty"].hidden = completed.length > 0;
  showQuestTab(questJournal.tab);
  renderQuestHints(tracked?.target ?? null);
}

function questHintPoints(target) {
  if (!target) return [];
  const scene = elements.scene.dataset.scene;
  if (scene === "world-map") return ["locationMap"];
  if (scene === "camp") {
    if (target.campSection) return [hubSpotSection(target.campSection), target.campSection];
    if (!canDepart()) return ["fire"];
    return [currentHub().id === "village" ? "locationMap" : "worldMap"];
  }
  if (scene === "location-map") {
    if (target.campSection) return ["camp"];
    if (target.explore) return Object.keys(regions);
    return Object.entries(target.sites).filter(([, points]) => points.length).map(([region]) => region);
  }
  if (scene === "prologue") return target.sites?.prologue ?? [];
  if (scene === "region") {
    if (expeditionDecisionRequired()) return [];
    if (target.explore) {
      return [...state.explored].filter(id => {
        const event = eventAt(state, id);
        return !state.resolved.has(id) && (event?.metal || event?.enemy);
      });
    }
    const points = target.sites?.[state.region];
    if (points?.length) return points;
    const exit = currentMap().exit;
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
  if (!heroOpen && !elements["village-spots"].hidden) actions.push(villageExit);
  const workshopAction = elements.scene.dataset.scene === "camp" && target?.action && target.campSection === state.campSection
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
  if (expeditionDecisionRequired()) return null;
  if (workshopAction) return workshopAction;
  const scene = elements.scene.dataset.scene;
  if (scene === "settlement") return null;
  const findAction = (action, value) => actions.find(control =>
    control.dataset.action === action && (value === undefined || control.dataset.value === value)
  );
  const primary = actions.find(control => control.classList.contains("primary"));

  if (scene === "camp") {
    const spot = spots.find(control => points.includes(control.dataset.campSection))
      ?? (!canDepart() ? spots.find(control => control.dataset.campSection === "fire") : null);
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

  const map = currentMap();
  const goals = points.filter(point => Object.hasOwn(map.points, point));
  const canTravel = edge => !routeBlocked(edge.kind)
    && (edge.light < state.light || (edge.light === state.light && edge.to === map.exit));
  const linksFromHere = links(state.point, map).filter(canTravel);
  const selectPoint = point => findAction("select", point) ?? pins.find(control => control.dataset.value === point);

  if (points.includes("return")) return findAction("return");
  const clear = findAction("clear");
  if (clear) return clear;
  if (goals.includes(state.point) && state.selected !== state.point) {
    return selectPoint(state.point);
  }
  if (goals.length && !goals.includes(state.point)) {
    const route = routeToPoints(map, goals);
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

function describeRoute(from, to, light, kind) {
  const target = state.point === from ? to : kind !== "descent" && state.point === to ? from : null;
  const cost = transitionCost(light);
  const blocked = routeBlocked(kind);
  const available = Boolean(target) && !blocked && cost <= state.light;
  return { cost, blocked, available, selected: available && target === state.selected };
}

function renderWorldPins() {
  return worldRegions.map(({ name, x, y, available }) => {
    const attributes = available ? ' data-action="locationMap" data-value=""' : ` disabled aria-label="${name}, закрыто"`;
    return `<button class="world-pin ${available ? "world-region-open" : "world-region-locked"}" type="button"
      style="--map-x:${x}%;top:${y}%"${attributes}>
      <span class="${available ? "atlas-icon forest" : "atlas-lock"}" aria-hidden="true"></span>
      <span>${name}</span>
    </button>`;
  }).join("");
}

function renderHubPin(x, y) {
  const hub = currentHub();
  const disabled = state.view === "region" && !canReturnToHub();
  return `<button class="world-pin world-camp" type="button" style="--map-x:${x}%;top:${y}%" data-action="camp" data-value=""
    ${disabled ? ' disabled title="Вернитесь к выходу из региона"' : ""}>
    <span class="atlas-icon ${hub.id}" aria-hidden="true"></span><span>${hub.title}</span>
  </button>`;
}

function renderLocationMapPins() {
  const markers = Object.entries(regions).map(([id, region]) => {
    const patrol = id === "forest" && bridgePatrolWaiting();
    return `<button class="world-pin" type="button" style="--map-x:${region.x}%;top:${region.y}%"
      data-action="select" data-value="${id}" aria-pressed="${state.selected === id}">
      <span class="atlas-icon ${region.icon}" aria-hidden="true"></span>
      <span>${region.title}${patrol ? '<small>Патруль на мосту</small>' : ""}</span>
    </button>`;
  });
  for (const [id, settlement] of Object.entries(SETTLEMENTS)) {
    markers.push(`<button class="world-pin settlement-pin" type="button" style="--map-x:${settlement.x}%;top:${settlement.y}%"
      data-action="visitSettlement" data-value="${id}" aria-pressed="${state.selected === id}">
      <span class="atlas-icon ${settlement.icon}" aria-hidden="true"></span><span>${settlement.title}</span>
    </button>`);
  }
  markers.push(renderHubPin(45, 85));
  return markers.join("");
}

function expeditionMarker(point) {
  if (!state.explored.has(point)) return "unknown";
  if (state.crateLocation === point) return "crate";
  const event = eventAt(state, point);
  if (state.resolved.has(point)) return event?.amulet && !state.amulet ? "amulet" : "empty";
  if (event?.rope) return "rope";
  if (event?.enemy) return "enemy";
  if (event?.cache) return "cache";
  return event?.metal ? "metal" : "empty";
}

function renderGuardMarker(position, atPoint = false) {
  return `<span class="route-guards${atPoint ? " at-point" : ""}" data-stage="${state.expedition.guards}" style="${position}">
    ${mapSymbol("guards")}<span class="route-guards-label">Стражники</span>
  </span>`;
}

function renderExpeditionLegend(map) {
  const kinds = new Set(Object.keys(map.points).map(expeditionMarker));
  const keys = [
    ["metal", "Металл"], ["enemy", "Противник"], ["empty", "Пустая точка"], ["cache", "Тайник"]
  ].filter(([kind]) => kinds.has(kind));
  const questItem = ["rope", "crate", "amulet"].find(kind => kinds.has(kind));
  if (questItem) keys.push([questItem, "Предмет задания"]);
  if (guardsBlocking()) keys.push(["guards", ROAD_GUARDS]);
  return keys.map(([kind, label]) => `<span>${mapSymbol(kind)}${label}</span>`).join("");
}

function renderPins(map) {
  const neighbors = links(state.point, map);
  const expedition = map !== prologue;
  const guardRoute = expedition && guardsBlocking() ? routeToExit(map) : null;
  const decisionRequired = expeditionDecisionRequired();
  const pins = Object.entries(map.points).map(([id, point]) => {
    const current = id === state.point;
    const available = neighbors.some(edge =>
      edge.to === id && edge.light <= state.light && !routeBlocked(edge.kind)
    );
    const classes = ["pin"];
    if (current) classes.push("current");
    if (available) classes.push("available");
    if (state.resolved.has(id)) classes.push("resolved");
    const selected = id === state.selected;
    const marker = expedition ? expeditionMarker(id) : null;
    const markerLabel = MAP_MARKER_LABELS[marker];
    const symbol = marker && !(current && marker === "unknown")
      ? mapSymbol(marker) : `<span class="pin-symbol" aria-hidden="true">${current ? "" : point.icon}</span>`;
    const label = [point.name, current && "вы здесь", markerLabel].filter(Boolean).join(", ");
    return `<button type="button" class="${classes.join(" ")}" style="left:${point.x}%;top:${point.y}%"
      data-action="select" data-value="${id}"${marker ? ` data-event="${marker}"` : ""} aria-label="${label}" aria-pressed="${selected}"${current ? ' aria-current="location"' : ""}${decisionRequired ? " disabled" : ""}>
      ${symbol}
      <span class="pin-name">${point.name}${markerLabel ? `<span class="pin-event">${markerLabel}</span>` : ""}</span>
    </button>`;
  });

  for (const [a, b, light, kind] of map.paths) {
    const from = map.points[a];
    const to = map.points[b];
    const { cost, blocked, selected } = describeRoute(a, b, light, kind);
    let label = expedition && !kind ? resourceCost("light", cost) : cost;
    if (kind === "descent") label = blocked ? "Крюк" : `← ${cost}`;
    const watched = kind === "bridge" && !blocked && bridgePatrolWaiting();
    if (kind === "bridge") label = blocked ? "Мост" : `Мост · ${cost}`;
    const variant = [kind, blocked && "blocked", selected && "selected", watched && "watched"].filter(Boolean).join(" ");
    const position = `left:${(from.x + to.x) / 2}%;top:${(from.y + to.y) / 2}%`;
    pins.push(`<span class="route-cost ${variant}" aria-hidden="true" style="${position}">${label}</span>`);
    const guardsHere = guardRoute?.next && (
      (a === state.point && b === guardRoute.next) || (b === state.point && a === guardRoute.next)
    );
    if (guardsHere) pins.push(renderGuardMarker(position));
    else if (watched) pins.push(`<span class="route-patrol" style="${position}">Патруль</span>`);
  }
  if (guardRoute && !guardRoute.next) {
    const { x, y } = map.points[state.point];
    pins.push(renderGuardMarker(`left:${x}%;top:${y}%`, true));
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
  if (!map || state.battle || worldMapOpen) return;

  context.lineCap = "round";
  for (const [from, to, light, kind] of map.paths) {
    const a = map.points[from];
    const b = map.points[to];
    const { blocked, available, selected } = describeRoute(from, to, light, kind);
    const openTransition = kind && !blocked;
    context.beginPath();
    context.moveTo(a.x * bounds.width / 100, a.y * bounds.height / 100);
    context.lineTo(b.x * bounds.width / 100, b.y * bounds.height / 100);
    context.setLineDash([]);
    context.lineWidth = selected ? 7 : 5;
    context.strokeStyle = "#0c120edb";
    context.stroke();
    context.setLineDash(blocked ? [2, 6] : available || openTransition ? [] : [5, 5]);
    context.lineWidth = selected ? 3 : available || openTransition ? 2 : 1.5;
    context.strokeStyle = selected ? "#ffda93" : openTransition ? "#abc3a5" : available ? "#d2bf92" : "#aaa891c7";
    context.stroke();
  }
}

function quarryPosition(hex) {
  return `--x:${hex.x / QUARRY_ART_WIDTH * 100}%;--y:${hex.y / QUARRY_ART_HEIGHT * 100}%`;
}

function quarryHexStyle(hex) {
  const points = hex.points.map(([x, y]) => [(x - hex.left) / hex.width * 100, (y - hex.top) / hex.height * 100]);
  const polygon = coords => coords.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(", ");
  const inset = points.map(([x, y]) => [50 + (x - 50) * .96, 50 + (y - 50) * .94]);
  return `--x:${hex.left / QUARRY_ART_WIDTH * 100}%;--y:${hex.top / QUARRY_ART_HEIGHT * 100}%;
    --width:${hex.width / QUARRY_ART_WIDTH * 100}%;--height:${hex.height / QUARRY_ART_HEIGHT * 100}%;
    --shape:polygon(${polygon(points)});
    --outline:polygon(evenodd,${polygon([...points, points[0], inset[0], ...inset.slice(1).reverse(), inset[0]])})`;
}

function quarryMeter(resource, label, current, max) {
  return `<div class="quarry-meter" data-meter="${resource}" role="meter"
    aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${current}">
    <span>${label}</span><span>${current} / ${max}</span>
    <span class="quarry-meter-track" aria-hidden="true"><i style="--fill:${current / max * 100}%"></i></span>
  </div>`;
}

function quarryAction(label, action, art, detail, disabled) {
  return `<button class="quarry-action quarry-frame" type="button" data-action="${action}" data-value=""
    title="${detail}"${disabled ? " disabled" : ""}>
    <span class="quarry-art" data-art="${art}" aria-hidden="true"></span>
    <span>${label}<span class="sr-only">. ${detail}</span></span>
  </button>`;
}

function renderQuarryCombat() {
  const screen = elements["quarry-combat"];
  screen.hidden = !isQuarryBattle();
  if (screen.hidden) return;

  const battle = state.battle;
  const hero = QUARRY_HEX_BY_ID.get(battle.heroHex);
  const guard = QUARRY_HEX_BY_ID.get(battle.enemyHex);
  const threat = quarryThreat(battle);
  const steps = quarryNeighbors(hero.id).filter(id => id !== guard.id);
  const canStrike = quarryAdjacent(hero, guard);
  const flareInRange = quarryLine(hero.id, guard.id, QUARRY_ATTACK_RANGE).includes(guard.id);
  const grid = elements["quarry-hexes"];
  grid.innerHTML = QUARRY_HEXES.map(hex => {
    const dangerous = threat.includes(hex.id);
    const canStep = steps.includes(hex.id);
    const tile = hex.id === hero.id ? "hero" : hex.id === guard.id ? "guard" : "";
    const label = `${QUARRY_LEVEL_NAMES[hex.level]}, клетка ${hex.col + 1}, ${hex.row + 1}${canStep ? dangerous ? ". Шаг в зону удара" : ". Доступный шаг" : ""}`;
    return `<button type="button" class="quarry-hex" style="${quarryHexStyle(hex)}"
      data-action="quarryStep" data-value="${hex.id}" data-terrain="${hex.level}" data-tile="${tile}" data-threat="${dangerous}" data-step="${canStep}"
      aria-label="${label}"${canStep ? "" : " disabled"}><span aria-hidden="true"></span></button>`;
  }).join("");

  const flipped = hero.x > guard.x;
  for (const [key, hex] of [["hero", hero], ["guard", guard]]) {
    const figure = elements[`quarry-${key}`];
    figure.style.cssText = `${quarryPosition(hex)};--figure-height:${10 + hex.y / QUARRY_ART_HEIGHT * 10}%;`;
    figure.dataset.flipped = flipped;
    figure.style.zIndex = Math.round(hex.y) + 4;
  }
  elements["quarry-hero-ring"].style.cssText = `${quarryPosition(hero)};
    --ring-width:${hero.width / QUARRY_ART_WIDTH * 65}%;--ring-height:${hero.height / QUARRY_ART_HEIGHT * 53}%`;
  elements["quarry-swing"].hidden = threat.length < 2;
  if (threat.length >= 2) {
    const arrow = QUARRY_HEX_BY_ID.get(threat[1]);
    const previous = QUARRY_HEX_BY_ID.get(threat[0]);
    const angle = Math.atan2(arrow.y - previous.y, arrow.x - previous.x) * 180 / Math.PI;
    elements["quarry-swing"].style.cssText = `${quarryPosition(arrow)};--angle:${angle}deg`;
  }

  const amplified = isAmuletStrike();
  const rest = Math.min(REST_STAMINA, MAX_STAMINA - state.stamina);
  const retreat = links(state.point).find(edge => edge.to === battle.from);
  const leaveText = battle.roadGuards ? `Обойти стражу · −${GUARD_DETOUR_LIGHT} свет` : retreat
    ? `Отступить · −${retreat.light} свет` : "Отступить";
  const canLeave = battle.roadGuards ? canDetourGuards() : retreat && state.light >= retreat.light;
  const enemyIntent = ENEMY_INTENTS[battle.intent].title;
  elements["quarry-order-list"].innerHTML = `
    <li class="quarry-order-card quarry-frame" aria-current="step" title="Герой · Ваш ход">
      <span class="quarry-art" data-art="hero" aria-hidden="true"></span>
      <span class="sr-only">Герой. Ваш ход</span>
    </li>
    <li class="quarry-order-card quarry-frame" title="${battle.name} · ${enemyIntent} · ХП ${battle.health} / ${ENEMY_HEALTH}">
      <span class="quarry-art" data-art="guard" aria-hidden="true"></span>
      <span class="quarry-enemy-health" aria-hidden="true"><i style="--fill:${battle.health / ENEMY_HEALTH * 100}%"></i></span>
      <span class="sr-only">${battle.name}. ${enemyIntent}. ХП ${battle.health} / ${ENEMY_HEALTH}</span>
    </li>`;
  elements["quarry-meters"].innerHTML = `
    ${quarryMeter("health", "ХП", state.health, MAX_HEALTH)}
    ${quarryMeter("stamina", "Запас сил", state.stamina, MAX_STAMINA)}`;
  elements["quarry-actions"].innerHTML = `
    ${quarryAction("Удар", "strike", "strike", canStrike ?
      `Урон ${damageToEnemy(STRIKE_DAMAGE, amplified)} · Силы −${STRIKE_STAMINA}` : "Подойдите вплотную", !canStrike || state.stamina < STRIKE_STAMINA)}
    ${quarryAction("Вспышка", "flare", "flare", flareInRange ?
      `Урон ${damageToEnemy(FLARE_DAMAGE)} · Силы −${FLARE_STAMINA}` : "Нужна прямая видимость в пределах 3 клеток",
      !flareInRange || state.stamina < FLARE_STAMINA)}
    ${quarryAction("Перевести дух", "recoverStamina", "rest", rest ? `Силы +${rest}` : "Полный запас", !rest)}`;
  const status = elements["quarry-status"];
  status.innerHTML = `
    <p class="quarry-intent" data-intent="${battle.intent}">${enemyIntent}</p>
    <p class="quarry-result"></p>
    <div class="quarry-secondary">
      <button type="button" data-action="withdraw" data-value=""${canLeave ? "" : " disabled"}>${leaveText}</button>
      ${renderOilAction()}
    </div>`;
  status.querySelector(".quarry-result").textContent = state.lastResult;
}

function renderScene() {
  const map = worldMapOpen ? null : currentMap();
  const battle = worldMapOpen ? null : state.battle;
  const scene = worldMapOpen ? "world-map" : battle ? "combat" : state.view;
  const changedScreen = elements.scene.dataset.scene !== scene || elements["hero-panel"].hidden === heroOpen;
  elements.scene.dataset.scene = scene;
  elements.scene.closest(".game-shell").classList.toggle("settlement-ui",
    !heroOpen && (scene === "camp" || scene === "settlement"));
  elements.scene.dataset.region = state.region;
  elements.scene.dataset.settlement = scene === "settlement" ? state.selected : "";
  const location = battle?.crossing ? "Мост к Просеке" : map?.points[state.point]?.name;
  const hub = currentHub();
  const titles = {
    camp: hub.title, settlement: SETTLEMENTS[state.selected]?.title,
    "world-map": "Карта мира", "location-map": blackwood.name
  };
  const sceneTitle = battle ? location : map?.title ?? titles[scene];
  elements["scene-title"].textContent = heroOpen ? "Герой" : sceneTitle;
  elements["scene-content"].inert = heroOpen;
  elements["hero-panel"].hidden = !heroOpen;
  elements["hero-panel"].innerHTML = heroOpen ? renderHero() : "";
  const mapType = { prologue: "карта тракта", "location-map": "карта региона", region: "карта вылазки" }[scene];
  const standaloneTags = { "world-map": sceneTitle, settlement: sceneTitle, combat: "Бой" };
  elements["scene-tag"].innerHTML = mapType
    ? `${sceneTitle}<span class="scene-tag-detail"> · ${mapType}</span>`
    : standaloneTags[scene] ?? "";
  if (worldMapOpen) elements.pins.innerHTML = renderWorldPins();
  else if (scene === "location-map") elements.pins.innerHTML = renderLocationMapPins();
  else elements.pins.innerHTML = map && !battle ? renderPins(map) : "";
  elements["map-plot"].hidden = ["camp", "combat", "settlement"].includes(scene);
  elements["camp-spots"].hidden = scene !== "camp" || hub.id !== "camp";
  elements["village-spots"].hidden = scene !== "camp" || hub.id !== "village";
  elements["regional-world-map"].hidden = scene !== "location-map";
  elements["village-region-name"].textContent = blackwood.name;
  elements["settlement-spots"].hidden = scene !== "settlement";
  if (scene === "camp") renderHubSpots();
  if (scene === "settlement") renderSettlementSpots();
  let transitionLegend = "";
  if (map === regions.quarry) {
    transitionLegend = `<span><b class="legend-cost">${hookEquipped() ? "←" : "Крюк"}</b>${hookEquipped() ? "Спуск из штольни" : "Нужен для спуска"}</span>`;
  } else if (map === regions.forest) {
    const bridgeStatus = state.bridgeRestored ? "Восстановлен" : `Ремонт ${hub.at}`;
    transitionLegend = bridgePatrolWaiting()
      ? '<span>Патруль перехватывает добычу на пути к Опушке</span>'
      : `<span><b class="legend-cost">Мост</b>${bridgeStatus}</span>`;
  }
  elements.legend.innerHTML = map && !battle ? `
    <span><i class="legend-dot"></i>Вы здесь</span><span><i class="legend-route"></i>Доступный переход</span>
    <span>${map === prologue ? '<b class="legend-cost">1</b>' : `<b class="legend-cost">${resourceCost("light", 1)}</b>`}Расход света</span>
    ${transitionLegend}${scene === "region" ? renderExpeditionLegend(map) : ""}` : "";
  const intent = battle && ENEMY_INTENTS[battle.intent];
  elements.encounter.hidden = !battle;
  elements.encounter.innerHTML = battle ? `<span class="enemy-glyph" aria-hidden="true">⚔︎</span>
    <h2>${battle.name}</h2>
    <div class="health-track" aria-hidden="true"><span style="width:${battle.health / ENEMY_HEALTH * 100}%"></span></div>
    <small>Здоровье противника ${battle.health} / ${ENEMY_HEALTH}</small>
    <div class="enemy-intent ${battle.intent}">
      <span class="intent-label">Намерение противника</span>
      <span class="intent-title">${intent.title}</span>
      <span class="intent-detail">${intent.detail}</span>
    </div>` : "";
  drawRoutes();
  if (changedScreen) window.scrollTo(0, 0);
}

function renderHubSpots() {
  const spots = hubSpots();
  spots.dataset.upgraded = hasLens();
  const lightHint = spots.querySelector('[data-rest-hint="light"]');
  lightHint.hidden = !needsLightRefill();
  lightHint.classList.toggle("low", isLightLow());
  const staminaHint = spots.querySelector('[data-rest-hint="stamina"]');
  staminaHint.hidden = !needsStaminaRest();
  staminaHint.classList.toggle("low", isStaminaCritical());
  for (const hotspot of spots.querySelectorAll("[data-camp-section]")) {
    hotspot.setAttribute("aria-pressed", hotspot.dataset.campSection === hubSpotSection());
  }
}

function renderSettlementSpots() {
  const layer = elements["settlement-spots"];
  if (layer.dataset.settlement !== state.selected) {
    const settlement = SETTLEMENTS[state.selected];
    layer.dataset.settlement = state.selected;
    layer.setAttribute("aria-label", settlement.title);
    layer.innerHTML = Object.entries(settlement.spots).map(([id, spot]) => `
      <div class="camp-hotspot" style="--spot-x:${spot.x}%;--spot-y:${spot.y}%;--spot-area:polygon(${spot.area})">
        <span class="village-spot-highlight" aria-hidden="true"></span>
        <span class="camp-spot-area" aria-hidden="true"></span>
        <button class="camp-spot settlement-spot" type="button" data-camp-section="${id}" aria-controls="details">${spot.title}</button>
      </div>`).join("");
  }
  for (const spot of layer.querySelectorAll("button")) {
    spot.setAttribute("aria-pressed", spot.dataset.campSection === state.campSection);
  }
}

function closeCampSection() {
  if (state.campSection === null) return;
  state.campSection = null;
  saveProgress();
  if (state.view === "settlement") renderSettlementSpots();
  else renderHubSpots();
  renderDetails();
  renderQuestHints();
  elements["details-body"].scrollTop = 0;
}

function render({ showWorldMap = false, showHero = false } = {}) {
  if (questJournal?.run !== state) questJournal = { run: state, tab: "current", tracked: null };
  heroOpen = showHero;
  worldMapOpen = showWorldMap;
  renderNavigation();
  renderHud();
  renderScene();
  renderQuarryCombat();
  renderDetails();
  renderJournal();
  renderProgressButton();
  const intent = state.battle && ENEMY_INTENTS[state.battle.intent];
  const intentDetail = isQuarryBattle() && state.battle.intent === "attack"
    ? `Удар на ${ENEMY_DAMAGE} урона по отмеченным клеткам` : intent?.detail;
  const currentIntent = intent ? `Намерение противника — ${intent.title.toLowerCase()}. ${intentDetail}.` : "";
  const latest = pendingExpeditionEvent() ? "" : [state.lastResult, currentIntent].filter(Boolean).join(" ");
  if (elements.announcement.textContent !== latest) elements.announcement.textContent = latest;
  renderExpeditionEvent();
}

elements.scene.addEventListener("click", event => {
  const { scene } = elements.scene.dataset;
  if (!["camp", "settlement"].includes(scene) || heroOpen || event.target.closest("#village-region-exit")) return;
  const target = event.target.closest(".camp-hotspot")?.querySelector(".camp-spot");
  if (!target || state.campSection === target.dataset.campSection) {
    closeCampSection();
    return;
  }
  state.campSection = target.dataset.campSection;
  const atFire = scene === "camp" && state.campSection === "fire" && currentHub().id === "camp";
  if (atFire) restAtHub();
  saveProgress(atFire);
  render();
  elements["details-body"].scrollTop = 0;
});

elements.details.addEventListener("click", event => {
  if (!event.target.closest("[data-close-camp]") || !["camp", "settlement"].includes(state.view)) return;
  const layer = state.view === "settlement" ? elements["settlement-spots"] : hubSpots();
  const currentSpot = layer.querySelector('[aria-pressed="true"]');
  closeCampSection();
  const target = heroOpen ? elements["hero-panel"] : currentSpot;
  target?.focus({ preventScroll: true });
});

function setHeroOpen(open) {
  if (pendingExpeditionEvent()) return;
  heroOpen = open;
  selectedHeroSlot = null;
  renderNavigation();
  renderScene();
  renderDetails();
  renderQuestHints();
  const target = open ? elements["hero-panel"] : elements["nav-hero"];
  target.focus({ preventScroll: true });
}

elements["nav-hero"].addEventListener("click", () => setHeroOpen(!heroOpen));

elements["hero-panel"].addEventListener("click", event => {
  const control = event.target.closest("button[data-slot]");
  if (!control) return;
  const { slot } = control.dataset;
  selectedHeroSlot = slot === selectedHeroSlot ? null : slot;
  for (const button of elements["hero-panel"].querySelectorAll("button[data-slot]")) {
    button.setAttribute("aria-pressed", button.dataset.slot === selectedHeroSlot);
  }
  renderDetails();
  elements["details-body"].scrollTop = 0;
});

elements.scene.closest(".playfield").addEventListener("keydown", event => {
  if (heroOpen && event.key === "Escape") setHeroOpen(false);
});

for (const tab of ["current", "completed"]) {
  const control = elements[`quests-${tab}-tab`];
  const other = tab === "current" ? "completed" : "current";
  control.addEventListener("click", () => showQuestTab(tab));
  control.addEventListener("keydown", event => {
    const tabs = { ArrowLeft: other, ArrowRight: other, Home: "current", End: "completed" };
    if (!Object.hasOwn(tabs, event.key)) return;
    event.preventDefault();
    const next = tabs[event.key];
    showQuestTab(next);
    elements[`quests-${next}-tab`].focus();
  });
}

elements["journal-panel"].addEventListener("click", event => {
  const control = event.target.closest("button[data-track-quest]");
  if (!control) return;
  const id = control.dataset.trackQuest;
  if (!describeQuests().some(quest => quest.id === id && !quest.done)) return;
  const wasFocused = document.activeElement === control;
  questJournal.tracked = questJournal.tracked === id ? null : id;
  renderQuestJournal();
  if (wasFocused) elements["quest-list"].querySelector(`[data-track-quest="${id}"]`)?.focus({ preventScroll: true });
});

let quarryAnimationPlaying = false;

function quarryFigureMotion(figure, x, y, duration, delay = 0) {
  const poses = figure.animate([
    { objectPosition: "0% 50%", offset: 0, easing: "steps(1, end)" },
    { objectPosition: "50% 50%", offset: .24, easing: "steps(1, end)" },
    { objectPosition: "100% 50%", offset: .52, easing: "steps(1, end)" },
    { objectPosition: "50% 50%", offset: .77, easing: "steps(1, end)" },
    { objectPosition: "0% 50%", offset: 1 }
  ], { duration, delay });
  const movement = figure.animate([
    { translate: "0px 0px", offset: 0 },
    { translate: `${-x * .24}px ${-y * .24}px`, offset: .24 },
    { translate: `${x}px ${y}px`, offset: .52 },
    { translate: "0px 0px", offset: 1 }
  ], { duration, delay });
  return [poses.finished, movement.finished];
}

async function playQuarryStrike(parry) {
  const hero = elements["quarry-hero"];
  const guard = elements["quarry-guard"];
  if (!hero.naturalWidth || !guard.naturalWidth || typeof hero.animate !== "function" ||
      document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const heroRect = hero.getBoundingClientRect();
  const guardRect = guard.getBoundingClientRect();
  const x = guardRect.left + guardRect.width * .5 - heroRect.left - heroRect.width * .5;
  const y = guardRect.top + guardRect.height * .9 - heroRect.top - heroRect.height * .9;
  const distance = Math.hypot(x, y);
  const reach = distance ? Math.min(.23, 28 / distance) : 0;
  const screen = elements["quarry-combat"];
  quarryAnimationPlaying = true;
  screen.setAttribute("aria-busy", "true");
  try {
    const motion = quarryFigureMotion(hero, x * reach, y * reach, 550);
    if (parry) motion.push(...quarryFigureMotion(guard, x * reach * .36, y * reach * .36, 405, 95));
    await Promise.allSettled(motion);
  } finally {
    quarryAnimationPlaying = false;
    screen.removeAttribute("aria-busy");
  }
}

async function performAction(action, value) {
  if (quarryAnimationPlaying || pendingExpeditionEvent() || (isQuarryBattle() && action === "worldMap")) return false;
  if (action === "worldMap" && state.view !== "prologue") {
    render({ showWorldMap: true });
  } else if (Object.hasOwn(actions, action)) {
    const strikeBattle = action === "strike" && isQuarryBattle() ? state.battle : null;
    const strikes = strikeBattle?.swordStrikes;
    const parry = strikeBattle?.intent === "guard";
    actions[action](value);
    saveProgress(true);
    if (strikeBattle && strikeBattle.swordStrikes > strikes) await playQuarryStrike(parry);
    const changingEquipment = action === "equip" || action === "equipAmulet";
    render(changingEquipment ? { showHero: heroOpen, showWorldMap: worldMapOpen } : undefined);
  } else return false;
  return true;
}

const expeditionEventDialog = elements["expedition-event-dialog"];

function renderExpeditionEvent() {
  const stage = pendingExpeditionEvent();
  if (!stage) {
    if (expeditionEventDialog.open) expeditionEventDialog.close();
    return;
  }
  if (progressUI["progress-dialog"].open) return;

  const { title, description } = EXPEDITION_NOTICES[stage];
  expeditionEventDialog.dataset.stage = stage;
  elements["expedition-event-title"].textContent = title;
  elements["expedition-event-description"].textContent = description;
  if (!expeditionEventDialog.open) expeditionEventDialog.showModal();
}

progressUI["progress-dialog"].addEventListener("close", renderExpeditionEvent);
expeditionEventDialog.addEventListener("cancel", event => event.preventDefault());
expeditionEventDialog.addEventListener("close", renderExpeditionEvent);
expeditionEventDialog.addEventListener("submit", event => {
  event.preventDefault();
  const stage = pendingExpeditionEvent();
  if (!stage) return;
  if (stage === "cache") state.expedition.acknowledgedCache = true;
  else state.expedition.acknowledgedGuards = stage;
  expeditionEventDialog.close();
  saveProgress();
  renderDetails();
  renderQuestHints();
  const body = elements["details-body"];
  const next = body.querySelector(".action.primary:enabled") ?? body.querySelector(".action:enabled");
  next?.focus({ preventScroll: true });
});

function showDepartureWarning() {
  const light = needsLightRefill()
    ? `<p>Запас света — <strong>${state.light} / ${state.maxLight}</strong>. Фонаря может не хватить на обратный путь.</p>` : "";
  const stamina = needsStaminaRest()
    ? `<p>Запас сил — <strong>${state.stamina} / ${MAX_STAMINA}</strong>. Сил может не хватить в бою.</p>` : "";
  if (!light && !stamina) return false;
  elements["departure-warning"].innerHTML = light + stamina;
  const dialog = elements["departure-dialog"];
  const to = currentHub().to;
  dialog.querySelector('[value="camp"]').textContent = to[0].toUpperCase() + to.slice(1);
  dialog.showModal();
  return true;
}

elements["departure-dialog"].addEventListener("submit", async event => {
  event.preventDefault();
  const action = event.submitter?.value;
  event.currentTarget.close();
  if (state.view !== "location-map" || (action !== "camp" && action !== "enter")) return;
  if (!await performAction(action)) return;
  const next = action === "camp" ? elements["nav-camp"] : elements["details-body"].querySelector(".action.primary:enabled");
  next?.focus({ preventScroll: true });
});

document.addEventListener("click", async event => {
  const target = event.target.closest("button[data-action]");
  if (!target || target.disabled) return;
  const { action, value } = target.dataset;
  if (action === "enter" && state.view === "location-map" && showDepartureWarning()) return;
  const wasFocused = document.activeElement === target;
  const choosingRoute = action === "select" && elements.details.contains(target);
  const quarryWasOpen = !elements["quarry-combat"].hidden;
  const leavingSettlement = state.view === "settlement" && action === "locationMap";
  if (!await performAction(action, value)) return;
  if (wasFocused && action === "visitSettlement" && state.view === "settlement") {
    elements["settlement-spots"].querySelector("button")?.focus({ preventScroll: true });
    return;
  }
  if (wasFocused && leavingSettlement && state.view === "location-map") {
    elements.pins.querySelector('[data-action="visitSettlement"][aria-pressed="true"]')?.focus({ preventScroll: true });
    return;
  }
  if (quarryWasOpen !== !elements["quarry-combat"].hidden || (wasFocused && quarryWasOpen)) {
    const quarry = elements["quarry-combat"];
    const next = quarry.hidden ? elements.details.querySelector(".action:enabled") ?? elements.details
      : quarry.querySelector(`button[data-action="${action}"][data-value="${value ?? ""}"]:enabled`)
        ?? quarry.querySelector('[data-step="true"][data-threat="false"]') ?? elements["quarry-title"];
    next.focus({ preventScroll: true });
    return;
  }
  if (wasFocused && (target === elements["village-region-exit"] || target === elements["regional-world-map"])) {
    elements[action === "worldMap" ? "map-world" : "map-location"].focus({ preventScroll: true });
    return;
  }
  if (wasFocused && !target.isConnected && !pendingExpeditionEvent()) {
    const buttons = [...document.querySelectorAll("button[data-action]:enabled:not([hidden])")];
    const equivalent = buttons.find(button => button.dataset.action === action && button.dataset.value === value);
    const primary = elements.details.querySelector(".action.primary:enabled");
    const nextControl = (choosingRoute ? primary : equivalent) ?? primary ?? equivalent
      ?? buttons.find(button => button.dataset.action === "select" && button.dataset.value === state.selected);
    nextControl?.focus({ preventScroll: true });
  }
});

const fullscreenButton = elements["fullscreen-button"];
fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    elements.announcement.textContent = "Браузер не разрешил переключить полноэкранный режим.";
  }
});
document.addEventListener("fullscreenchange", () => {
  const active = Boolean(document.fullscreenElement);
  fullscreenButton.setAttribute("aria-pressed", active);
  fullscreenButton.title = active ? "В оконный режим" : "На весь экран";
});

initializeProgress();
new ResizeObserver(drawRoutes).observe(elements["map-plot"]);
render();
