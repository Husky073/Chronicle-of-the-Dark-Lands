"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { executeCommand } = require("../src/core/commands.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { restoreGame, restoreSaveSlot, snapshotGame } = require("../src/persistence/save.js");
const legacy = require("./fixtures/chronicle-legacy-saves.json");
const { start, combatTurns, village, battleStats } = require("./fixtures/quarry-outcomes.cjs");

const accepted = (game, type, value) => assert.equal(executeCommand(game, { type, value }).ok, true, type);

test("QA-02 quarry battle follows the expected turns and credits the reward once", () => {
  let game = makeDeveloperCheckpoint("quarryFight");
  accepted(game, "fight");
  assert.deepEqual(battleStats(game), start);
  const before = snapshotGame(game);
  assert.equal(executeCommand(game, { type: "quarryStep", value: game.battle.enemyHex }).ok, false);
  assert.deepEqual(snapshotGame(game), before);
  accepted(game, "quarryStep", "floor:4,5");
  assert.deepEqual(battleStats(game), start);
  const stepped = snapshotGame(game);
  game = restoreGame(JSON.parse(JSON.stringify(stepped)));
  assert.deepEqual(snapshotGame(game), stepped);
  assert.equal(game.battle.heroHex, "floor:4,5");

  for (const [type, stats] of combatTurns) {
    accepted(game, type);
    assert.deepEqual(battleStats(game), stats);
  }
  accepted(game, "move", "fork");
  accepted(game, "move", "entry");
  accepted(game, "return");
  assert.deepEqual(battleStats(game), village);
  assert.equal(game.view, "camp");
  assert.equal(game.metal, 3);
  assert.equal(executeCommand(game, { type: "return" }).ok, false);
  assert.equal(game.metal, 3);
});

test("QA-02 losing light on the patrol detour forfeits cargo and preserves the deposit", () => {
  const game = makeDeveloperCheckpoint("patrol");
  assert.equal(game.cargo, 4);
  assert.equal(game.metal, 4);
  accepted(game, "move", "fork");
  assert.equal(game.light, 1);
  accepted(game, "move", "fight");
  assert.deepEqual([game.view, game.light, game.cargo, game.metal], ["camp", 0, 0, 4]);
});

const expectedScenes = {
  camp: "camp", lens: "camp", equipped: "camp", warehouse: "region",
  patrol: "region", quarryFight: "region", midbattle: "region"
};
assert.deepEqual(Object.keys(legacy), Object.keys(expectedScenes));
for (const [name, scene] of Object.entries(expectedScenes)) {
  test(`QA-02 historical slot ${name} loads without emergency recovery`, () => {
    const { slot, recovery } = restoreSaveSlot(legacy[name]);
    assert.equal(recovery, null);
    assert.ok(slot.checkpoint);
    const game = restoreGame(slot.current);
    assert.equal(game.view, scene);
    if (name === "midbattle") {
      assert.deepEqual(battleStats(game), start);
      assert.equal(game.battle.heroHex, "floor:4,5");
      accepted(game, "flare");
      assert.deepEqual(battleStats(game), combatTurns[0][1]);
    }
  });
}
