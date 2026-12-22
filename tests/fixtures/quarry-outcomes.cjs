"use strict";

// Acceptance values: hero health, stamina, enemy health, cargo.
const start = [8, 5, 8, 0];
const combatTurns = [
  ["flare", [8, 3, 6, 0]],
  ["strike", [4, 2, 3, 0]],
  ["strike", [4, 1, 2, 0]],
  ["strike", [4, 0, null, 3]]
];
const village = [4, 0, null, 0];
const battleStats = game => [game.health, game.stamina, game.battle?.health ?? null, game.cargo];

module.exports = { start, combatTurns, village, battleStats };
