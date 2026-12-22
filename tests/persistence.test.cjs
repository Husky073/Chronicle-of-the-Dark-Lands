"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { executeCommand } = require("../src/core/commands.js");
const { createGameState } = require("../src/core/state.js");
const { makeDeveloperCheckpoint } = require("../src/persistence/checkpoints.js");
const { createProgressSession } = require("../src/persistence/progress.js");
const { snapshotGame, restoreGame, restoreSaveSlot } = require("../src/persistence/save.js");
const { createProgressStorage, PROGRESS_KEY } = require("../src/persistence/storage.js");

const playerKey = PROGRESS_KEY + ".player";
const developerKey = PROGRESS_KEY + ".developer";
const modeKey = PROGRESS_KEY + ".mode";

function memoryStorage(entries = []) {
  const items = new Map(entries);
  const storage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value)
  };
  return { items, storage, openTab: () => createProgressSession(createProgressStorage(() => storage)) };
}

test("a JSON save restores its checkpoint and a live quarry battle without browser globals", () => {
  const game = makeDeveloperCheckpoint("quarryFight");
  game.metal = 15;
  assert.equal(executeCommand(game, { type: "fight" }).ok, true);
  game.battle.health -= 2;
  const slot = {
    current: snapshotGame(game),
    checkpoint: { label: "Деревня", game: snapshotGame(makeDeveloperCheckpoint("equipped")) }
  };

  const serialized = JSON.stringify(slot);
  const { slot: decoded, recovery } = restoreSaveSlot(serialized);
  assert.equal(recovery, null);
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
  const legacy = { ...snapshotGame(createGameState()), view: "world", selected: "forest", journal: ["Уже был в деревне."] };
  delete legacy.stamina;
  delete legacy.lastResult;

  const restored = restoreGame(JSON.parse(JSON.stringify(legacy)));
  assert.equal(restored.view, "location-map");
  assert.equal(restored.stamina, createGameState().stamina);
  assert.equal(restored.lastResult, "Уже был в деревне.");
});

test("progress keeps separate slots and refuses to overwrite a newer save from another tab", () => {
  const { items, openTab } = memoryStorage();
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

test("invalid JSON and snapshots with malformed gameplay values fail without throwing", () => {
  for (const serialized of ["", "{", "null", "[]", "42", "{}", '{"current":[]}']) {
    assert.deepEqual(restoreSaveSlot(serialized), { slot: null, recovery: "save-unreadable" });
  }

  const camp = snapshotGame(makeDeveloperCheckpoint("equipped"));
  const quarry = snapshotGame(makeDeveloperCheckpoint("quarryFight"));
  for (const snapshot of [
    { ...camp, region: ["forest"] },
    { ...camp, equipment: { toString: null } },
    { ...camp, bridgeRestored: "false" },
    { ...camp, view: "location-map", selected: ["forest"] },
    { ...quarry, expedition: null, previousPoint: { toString: null } },
    { ...quarry, expedition: { ...quarry.expedition, events: { fight: ["amulet"] } } },
    { ...quarry, expedition: { ...quarry.expedition, visited: ["fight", ["fork"]] } },
    { ...quarry, battle: { intent: { toString: null }, health: 5, from: "fork" } }
  ]) assert.equal(restoreGame(snapshot), null);
});

test("a usable checkpoint recovers a damaged current save and the first write backs up the original", () => {
  const checkpoint = snapshotGame(makeDeveloperCheckpoint("equipped"));
  checkpoint.metal = 15;
  const damaged = JSON.stringify({ current: { ...checkpoint, metal: -1 }, checkpoint: { label: "Деревня", game: checkpoint } });
  const { items, openTab } = memoryStorage([[playerKey, damaged]]);
  const progress = openTab();
  const restored = progress.restoreRun();
  assert.equal(progress.warning, "checkpoint-recovered");
  assert.equal(progress.checkpointLabel, "Деревня");
  assert.equal(restored.metal, 15);
  assert.equal(restored.equipment, "hook");
  assert.equal(restored.bridgeRestored, true);
  assert.equal(items.get(playerKey), damaged);
  assert.equal(openTab().restoreRun().metal, 15);

  restored.metal += 1;
  progress.save(restored);
  assert.equal(items.get(playerKey + ".corrupt-backup"), damaged);
  const reloaded = openTab();
  assert.equal(reloaded.restoreRun().metal, 16);
  assert.equal(reloaded.warning, null);
  assert.equal(reloaded.loadCheckpoint("latest").metal, 15);
});

test("an invalid checkpoint keeps a usable current snapshot and does not block later saves", () => {
  const current = snapshotGame(makeDeveloperCheckpoint("equipped"));
  current.metal = 15;
  const damaged = JSON.stringify({ current, checkpoint: { game: { ...current, region: { toString: null } } } });
  const { items, openTab } = memoryStorage([[playerKey, damaged]]);
  const progress = openTab();
  assert.equal(progress.warning, "checkpoint-unreadable");
  assert.equal(progress.checkpointLabel, undefined);
  assert.equal(progress.loadCheckpoint("latest"), null);
  assert.equal(progress.restoreRun().metal, 15);
  progress.save(progress.restoreRun());
  assert.equal(items.get(playerKey + ".corrupt-backup"), damaged);
  assert.equal(JSON.parse(items.get(playerKey)).checkpoint, null);
  assert.equal(openTab().restoreRun().metal, 15);
});

test("an unreadable developer slot restarts in that mode and leaves the player slot intact", () => {
  const player = JSON.stringify({ current: snapshotGame(makeDeveloperCheckpoint("equipped")), checkpoint: null });
  const { items, openTab } = memoryStorage([[playerKey, player], [developerKey, ""], [modeKey, "developer"]]);
  const progress = openTab();
  assert.equal(progress.mode, "developer");
  assert.equal(progress.warning, "save-unreadable");
  const fresh = progress.restoreRun();
  assert.equal(fresh.view, "prologue");
  assert.equal(items.get(developerKey), "");
  const restoredPlayer = progress.switchMode("player", fresh);
  assert.equal(restoredPlayer.view, "camp");
  assert.equal(progress.warning, null);
  assert.equal(items.get(playerKey), player);
  assert.equal(items.get(developerKey + ".corrupt-backup"), "");
  assert.equal(JSON.parse(items.get(developerKey)).current.view, "prologue");
});

test("a failed backup preserves the damaged slot and a conflicting tab cannot overwrite it", () => {
  const damaged = '{"current":';
  const { items, openTab, storage } = memoryStorage([[playerKey, damaged]]);
  const first = openTab();
  const stale = openTab();
  const backupKey = playerKey + ".corrupt-backup";
  const setItem = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === backupKey) throw new Error("Storage quota");
    setItem(key, value);
  };
  first.save(first.restoreRun());
  assert.equal(first.warning, "save-unavailable");
  assert.equal(items.get(playerKey), damaged);
  assert.equal(items.has(backupKey), false);

  storage.setItem = setItem;
  const newer = makeDeveloperCheckpoint("equipped");
  first.save(newer);
  stale.save(stale.restoreRun());
  assert.equal(stale.warning, "save-conflict");
  assert.equal(items.get(backupKey), damaged);
  assert.equal(openTab().restoreRun().view, "camp");
});

test("recovery detects a newer save written while the backup is being stored", () => {
  const damaged = '{"current":';
  const { items, openTab, storage } = memoryStorage([[playerKey, damaged]]);
  const progress = openTab();
  const newer = JSON.stringify({ current: snapshotGame(makeDeveloperCheckpoint("equipped")), checkpoint: null });
  const backupKey = playerKey + ".corrupt-backup";
  storage.setItem = (key, value) => {
    items.set(key, value);
    if (key === backupKey) items.set(playerKey, newer);
  };
  progress.save(progress.restoreRun());
  assert.equal(progress.warning, "save-conflict");
  assert.equal(items.get(playerKey), newer);
  assert.equal(items.get(backupKey), damaged);
});

test("BUG-02 reloads the active snapshot and checkpoint without switching mode or writing", () => {
  const { items, openTab } = memoryStorage();
  const first = openTab();
  const stale = openTab();
  const village = makeDeveloperCheckpoint("equipped");
  village.metal = 15;
  first.save(village, true);
  const newer = items.get(playerKey);
  const staleRun = stale.restoreRun();
  stale.save(staleRun);
  assert.equal(stale.warning, "save-conflict");
  items.set(modeKey, "developer");

  const run = stale.reloadActive();
  assert.equal(run.metal, 15);
  assert.equal(stale.mode, "player");
  assert.equal(stale.checkpointLabel, "Деревня");
  assert.equal(items.get(modeKey), "developer");
  assert.equal(items.get(playerKey), newer);
  assert.equal(stale.warning, null);
  run.metal += 1;
  stale.save(run);
  assert.equal(openTab().restoreRun().metal, 16);
});

test("BUG-02 keeps the local run and conflict lock when the new slot is missing, damaged or unreadable", () => {
  const { items, openTab, storage } = memoryStorage();
  const stale = openTab();
  const first = openTab();
  const local = stale.restoreRun();
  local.metal = 2;
  first.save(makeDeveloperCheckpoint("equipped"), true);
  stale.save(local);
  assert.equal(stale.warning, "save-conflict");

  for (const bad of [null, "{", JSON.stringify({ current: {}, checkpoint: { game: snapshotGame(makeDeveloperCheckpoint("equipped")) } })]) {
    if (bad === null) items.delete(playerKey);
    else items.set(playerKey, bad);
    assert.equal(stale.reloadActive(), null);
    assert.equal(stale.restoreRun().metal, 2);
    assert.equal(stale.warning, "save-conflict");
    stale.save(local);
    assert.equal(items.get(playerKey) ?? null, bad);
  }

  const read = storage.getItem;
  storage.getItem = () => { throw new Error("Read failed"); };
  assert.equal(stale.reloadActive(), null);
  assert.equal(stale.restoreRun().metal, 2);
  assert.equal(stale.warning, "save-conflict");
  storage.getItem = read;
  items.delete(playerKey);
  stale.save(local);
  assert.equal(items.has(playerKey), false);
});
