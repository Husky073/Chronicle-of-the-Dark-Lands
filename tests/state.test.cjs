"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { resolveCombatTurn } = require("../src/combat/rules.js");
const { createGameSession, createGameState } = require("../src/core/state.js");
const { snapshotGame } = require("../src/persistence/save.js");
const { createUIState, updateUIForRun } = require("../src/ui/state.js");

test("a combat turn changes only the run it receives", () => {
  const first = createGameSession();
  const second = createGameSession();
  for (const session of [first, second]) {
    session.run.view = "region";
    session.run.battle = { health: 8, intent: "attack", swordStrikes: 0 };
  }

  assert.equal(resolveCombatTurn(first.run, "strike").outcome, "continue");
  first.run.explored.add("entry");
  first.run.resolved.add("fight");

  assert.equal(first.run.health, 4);
  assert.equal(first.run.battle.health, 5);
  assert.equal(second.run.health, 8);
  assert.equal(second.run.stamina, 6);
  assert.equal(second.run.battle.health, 8);
  assert.equal(second.run.battle.intent, "attack");
  assert.equal(second.run.explored.size, 0);
  assert.equal(second.run.resolved.size, 0);

  first.replaceRun(createGameState("new run"));
  assert.equal(first.run.view, "prologue");
  assert.equal(first.run.lastResult, "new run");
  assert.equal(second.run.view, "region");
  assert.equal(second.run.lastResult, "");
});

test("screen state stays separate from saved gameplay and resets the journal for a new run", () => {
  const game = createGameState();
  const ui = createUIState();
  const otherUI = createUIState();
  const snapshot = JSON.stringify(snapshotGame(game));

  updateUIForRun(ui, game, { showWorldMap: true, showHero: true });
  ui.selectedHeroSlot = "tool";
  ui.quarryAnimationPlaying = true;
  ui.questJournal.tab = "completed";
  ui.questJournal.tracked = "lens";
  updateUIForRun(ui, game, { showWorldMap: true });

  assert.equal(ui.worldMapOpen, true);
  assert.equal(ui.questJournal.tracked, "lens");
  assert.equal(otherUI.worldMapOpen, false);
  assert.equal(otherUI.selectedHeroSlot, null);
  assert.equal(otherUI.quarryAnimationPlaying, false);
  assert.equal(otherUI.questJournal.tab, "current");
  assert.equal(JSON.stringify(snapshotGame(game)), snapshot);

  updateUIForRun(ui, createGameState());
  assert.equal(ui.worldMapOpen, false);
  assert.equal(ui.heroOpen, false);
  assert.equal(ui.questJournal.tab, "current");
  assert.equal(ui.questJournal.tracked, null);
});
