"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createGameState } = require("../src/core/state.js");
const { collect, collectActionStatus } = require("../src/expedition/loot.js");
const { resolveCache, cacheActionStatus, bribeGuards, bribeActionStatus } = require("../src/expedition/events.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { snapshotGame } = require("../src/persistence/save.js");
const { forestAction, guardAction } = require("./fixtures/expedition-actions.cjs");

function inspectStatus(game, query, allowed, cost) {
  const before = snapshotGame(game);
  const first = query();
  assert.equal(first.allowed, allowed);
  assert.equal(first.cost, cost);
  assert.deepEqual(query(), first);
  assert.deepEqual(snapshotGame(game), before);
  return before;
}

test("TECH-01 prologue collection costs no light and quarry rope uses the same rule as metal", () => {
  const prologue = {
    ...createGameState(), point: "post", selected: "post", previousPoint: "hollow",
    light: 2, explored: new Set(["post"])
  };
  inspectStatus(prologue, () => collectActionStatus(prologue), true, 0);
  collect(prologue);
  assert.equal(prologue.light, 2);
  assert.equal(prologue.cargo, 1);

  const quarry = makeDeveloperCheckpoint("quarryFight");
  Object.assign(quarry, { point: "shaft", selected: "shaft", light: 2 });
  quarry.explored.add("shaft");
  inspectStatus(quarry, () => collectActionStatus(quarry), true, 1);
  collect(quarry);
  assert.equal(quarry.light, 1);
  assert.equal(quarry.carriedRope, true);
});

test("TECH-01 collection admits the last unit of light and applies the existing failure", () => {
  for (const light of [0, 1, 2]) {
    const game = forestAction("metal", { light });
    const before = inspectStatus(game, () => collectActionStatus(game), light > 0, 1);
    if (!light) {
      assert.equal(collect(game), false);
      assert.deepEqual(snapshotGame(game), before);
      continue;
    }
    collect(game);
    assert.equal(game.light, light - 1);
    assert.equal(game.view, light === 1 ? "camp" : "region");
    assert.equal(game.cargo, light === 1 ? 0 : 2);
  }
});

test("TECH-01 cache costs one light after acknowledgment and skipping costs nothing", () => {
  for (const light of [1, 2]) {
    let rolls = 0;
    const random = () => { rolls++; return 0.2; };
    const game = forestAction("cache", { light }, random);
    assert.equal(rolls, 1);
    inspectStatus(game, () => cacheActionStatus(game, true), false, 1);
    game.expedition.acknowledgedCache = true;
    const before = inspectStatus(game, () => cacheActionStatus(game, true), light === 2, 1);
    const result = resolveCache(game, true, random);
    assert.equal(rolls, 1);
    if (light === 1) {
      assert.equal(result, false);
      assert.deepEqual(snapshotGame(game), before);
      inspectStatus(game, () => cacheActionStatus(game, false), true, 0);
      resolveCache(game, false, random);
      assert.equal(rolls, 1);
      assert.equal(game.light, 1);
      assert.equal(game.cargo, 0);
    } else {
      assert.equal(game.light, 1);
      assert.equal(game.cargo, 3);
    }
    assert.equal(game.resolved.has("resource"), true);
  }
});

test("TECH-01 bribes use carried metal first, exclude the crate, and cost two", () => {
  for (const [cargo, metal, crateLocation, expected] of [
    [0, 1, "carried", null], [1, 1, null, [0, 0]], [3, 0, null, [1, 0]], [1, 2, null, [0, 1]]
  ]) {
    const game = guardAction({ cargo, metal, crateLocation });
    const before = inspectStatus(game, () => bribeActionStatus(game), Boolean(expected), 2);
    if (expected) {
      bribeGuards(game);
      assert.deepEqual([game.cargo, game.metal], expected);
      assert.equal(game.expedition.guards, null);
    } else {
      assert.equal(bribeGuards(game), false);
      assert.deepEqual(snapshotGame(game), before);
    }
  }
});
