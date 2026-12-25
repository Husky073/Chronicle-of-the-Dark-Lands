"use strict";

const { createGameState } = require("../../src/core/state.js");
const { prepareEncounters } = require("../../src/expedition/encounters.js");
const { createExpedition } = require("../../src/expedition/expedition.js");

function forestAction(event, overrides = {}, random = () => 0.2) {
  const game = {
    ...createGameState(), view: "region", point: "resource", selected: "resource",
    previousPoint: "fork", explored: new Set(["resource"]), ...overrides
  };
  game.expedition = createExpedition(game, true);
  game.expedition.events.resource = event;
  prepareEncounters(game.expedition, random);
  return game;
}

function guardAction(overrides) {
  const game = forestAction("metal", overrides);
  Object.assign(game.expedition, { guards: "noticed", returnChecked: true, acknowledgedGuards: "noticed" });
  prepareEncounters(game.expedition, () => 0.2);
  return game;
}

module.exports = { forestAction, guardAction };
