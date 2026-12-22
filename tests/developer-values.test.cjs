"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { executeCommand } = require("../src/core/commands.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { snapshotGame, validateDeveloperResources } = require("../src/persistence/save.js");

test("BUG-03 validates a patrol edit atomically and allows metal or a carried crate", () => {
  const game = makeDeveloperCheckpoint("patrol");
  assert.equal(executeCommand(game, { type: "move", value: "entry" }).ok, true);
  assert.equal(game.battle.crossing, "entry");
  const before = snapshotGame(game);
  assert.deepEqual(validateDeveloperResources(game, { cargo: 0, metal: 13 }), { ok: false, reason: "patrol-cargo-required" });
  assert.deepEqual(snapshotGame(game), before);
  assert.equal(validateDeveloperResources(game, { cargo: 2 }).ok, true);
  assert.deepEqual(snapshotGame(game), before);
  assert.equal(validateDeveloperResources({ ...game, crateLocation: "carried" }, { cargo: 0 }).ok, true);
  assert.equal(validateDeveloperResources(makeDeveloperCheckpoint("patrol"), { cargo: 0 }).ok, true);
  assert.equal(validateDeveloperResources(game, { light: 99 }).ok, false);
});
