"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createGameState } = require("../src/core/state.js");
const { executeCommand } = require("../src/core/commands.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { restoreGame, snapshotGame } = require("../src/persistence/save.js");

function openQuarryFight() {
  const game = makeDeveloperCheckpoint("quarryFight");
  assert.equal(executeCommand(game, { type: "fight" }).ok, true);
  assert.equal(executeCommand(game, { type: "quarryStep", value: "floor:4,5" }).ok, true);
  return game;
}

for (const [name, makeGame, command] of [
  ["null", createGameState, null],
  ["array", createGameState, []],
  ["empty object", createGameState, {}],
  ["array destination", createGameState, { type: "select", value: ["fork"] }],
  ["array equipment", () => makeDeveloperCheckpoint("equipped"), { type: "equip", value: ["oil"] }],
  ["array command name", openQuarryFight, { type: ["flare"] }],
  ["an unexpected argument to a command with no argument", openQuarryFight, { type: "flare", value: "floor:4,5" }]
]) {
  test(`BUG-04 rejects ${name} without mutating the run`, () => {
    const game = makeGame();
    const before = snapshotGame(game);
    const result = executeCommand(game, command);
    assert.equal(result.ok, false);
    assert.equal(typeof result.reason, "string");
    assert.deepEqual(snapshotGame(game), before);
    assert.deepEqual(snapshotGame(restoreGame(JSON.parse(JSON.stringify(before)))), before);
  });
}

test("unknown commands stay distinct from valid commands and empty button values", () => {
  const game = openQuarryFight();
  const before = snapshotGame(game);
  assert.deepEqual(executeCommand(game, { type: "invalid" }), { ok: false, reason: "unknown-command" });
  assert.deepEqual(snapshotGame(game), before);
  assert.equal(executeCommand(game, { type: "flare", value: "" }).ok, true);
  assert.equal(game.stamina, 3);

  const run = createGameState();
  assert.equal(executeCommand(run, { type: "select", value: "fork" }).ok, true);
  assert.equal(run.selected, "fork");
  const camp = makeDeveloperCheckpoint("equipped");
  assert.equal(executeCommand(camp, { type: "equip", value: "oil" }).ok, true);
  assert.equal(camp.equipment, "oil");
  assert.equal(executeCommand(camp, { type: "hubSpot", value: "fire" }).ok, true);
  assert.equal(executeCommand(camp, { type: "hubSpot" }).closedHubSection, true);
  assert.equal(camp.campSection, null);
});
