"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createContext, runInContext } = require("node:vm");

const root = path.join(__dirname, "..");
const context = createContext();
const scripts = readFileSync(path.join(root, "index.html"), "utf8").matchAll(/<script src="([^"]+)" defer>/g);
for (const [, file] of scripts) {
  if (!file.startsWith("src/") || file.startsWith("src/ui/") || file.endsWith("/view.js")) continue;
  runInContext(readFileSync(path.join(root, file), "utf8"), context, { filename: file });
}
const persistence = runInContext(`({
  createGameState, executeCommand, snapshotGame, restoreGame, restoreSaveSlot, makeDeveloperCheckpoint,
  createProgressSession, createProgressStorage, PROGRESS_KEY
})`, context);

test("a JSON save restores its checkpoint and a live quarry battle without browser globals", () => {
  const { executeCommand, makeDeveloperCheckpoint, snapshotGame, restoreSaveSlot, restoreGame } = persistence;
  const game = makeDeveloperCheckpoint("quarryFight");
  game.metal = 15;
  assert.equal(executeCommand(game, { type: "fight" }).ok, true);
  game.battle.health -= 2;
  const slot = {
    current: snapshotGame(game),
    checkpoint: { label: "Деревня", game: snapshotGame(makeDeveloperCheckpoint("equipped")) }
  };

  const serialized = JSON.stringify(slot);
  const decoded = restoreSaveSlot(serialized);
  assert.deepEqual(JSON.parse(JSON.stringify(decoded)), JSON.parse(serialized));
  const restored = restoreGame(decoded.current);
  assert.equal(restored.explored.has("fight"), true);
  assert.equal(restored.battle.heroHex, game.battle.heroHex);
  assert.equal(restored.battle.enemyHex, game.battle.enemyHex);
  assert.equal(restored.battle.health, game.battle.health);
  restored.resolved.add("fight");
  restored.expedition.visited.push("shaft");
  restored.battle.health -= 1;
  assert.equal(game.resolved.has("fight"), false);
  assert.equal(game.expedition.visited.includes("shaft"), false);
  assert.equal(decoded.current.battle.health, game.battle.health);
});

test("restoring older data keeps the existing view, stamina and journal migrations", () => {
  const { createGameState, snapshotGame, restoreGame } = persistence;
  const legacy = { ...snapshotGame(createGameState()), view: "world", selected: "forest", journal: ["Уже был в деревне."] };
  delete legacy.stamina;
  delete legacy.lastResult;

  const restored = restoreGame(JSON.parse(JSON.stringify(legacy)));
  assert.equal(restored.view, "location-map");
  assert.equal(restored.stamina, createGameState().stamina);
  assert.equal(restored.lastResult, "Уже был в деревне.");
});

test("progress keeps separate slots and refuses to overwrite a newer save from another tab", () => {
  const { createProgressSession, createProgressStorage, makeDeveloperCheckpoint, PROGRESS_KEY } = persistence;
  const items = new Map();
  const storage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value)
  };
  const openTab = () => createProgressSession(createProgressStorage(() => storage));
  const playerKey = PROGRESS_KEY + ".player";
  const developerKey = PROGRESS_KEY + ".developer";
  const progress = openTab();
  const player = makeDeveloperCheckpoint("equipped");
  player.metal = 15;
  progress.save(player, true);

  const developer = progress.switchMode("developer", player);
  developer.metal = 9;
  progress.save(developer);
  assert.equal(JSON.parse(items.get(playerKey)).current.metal, 15);
  assert.equal(JSON.parse(items.get(developerKey)).current.metal, 9);
  const otherTab = openTab();
  assert.equal(otherTab.mode, "developer");
  assert.equal(otherTab.checkpointLabel, progress.checkpointLabel);

  developer.metal = 12;
  progress.save(developer);
  otherTab.save(otherTab.restoreRun());
  assert.equal(otherTab.warning, "save-conflict");
  assert.equal(JSON.parse(items.get(developerKey)).current.metal, 12);
});
