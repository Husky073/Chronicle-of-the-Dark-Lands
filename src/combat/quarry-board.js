"use strict";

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

function isQuarryBattle(game) {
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
