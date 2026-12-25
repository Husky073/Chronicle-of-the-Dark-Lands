"use strict";

const { BASE_HERO_ATTRIBUTES } = require("../../src/core/hero-attributes.js");

const keys = Object.keys(BASE_HERO_ATTRIBUTES);
const rows = {
  A: [3, 3, 2, 1, 2, 0, 4, 1, 2],
  B: [2, 2, 2, 2, 3, 1, 2, 2, 2],
  C: [2, 2, 2, 2, 2, 1, 3, 2, 2],
  D: [4, 4, 2, 1, 3, 0, 2, 0, 2],
  E: [2, 2, 2, 2, 1, 3, 2, 2, 2],
  F: [2, 2, 2, 2, 3, 2, 2, 2, 1],
  X1: [2, 2, 2, 2, 1, 1, 4, 2, 2],
  X2: [2, 2, 2, 2, 2, 2, 2, 2, 2],
  X3: [4, 4, 2, 1, 4, 0, 2, 0, 1],
  X4: [3, 3, 3, 3, 4, 0, 0, 0, 2]
};

function proposal(id) {
  return { id, steps: Object.fromEntries(keys.map((key, index) => [key, rows[id][index]])) };
}

function proposals() {
  return ["A", "B", "C", "D", "E", "F"].map(proposal);
}

function evaluateEquipment({ maxHealth, meleeSkill }) {
  return [
    { id: "first-" + maxHealth, tactic: "melee-1", available: true },
    { id: "second-" + meleeSkill, tactic: "melee-2", available: true },
    { id: "third", tactic: "ranged", available: false, reason: "unavailable" }
  ];
}

module.exports = { keys, proposal, proposals, evaluateEquipment };
