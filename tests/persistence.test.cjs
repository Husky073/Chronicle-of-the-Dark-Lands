"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const legacy = require("./fixtures/chronicle-legacy-saves.json");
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
    saveVersion: 1,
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
  assert.equal(reloaded.loadCheckpoint("latest"), null);
  assert.equal(reloaded.restoreRun().metal, 16);
  reloaded.switchMode("developer", reloaded.restoreRun());
  assert.equal(reloaded.loadCheckpoint("latest").metal, 15);
  assert.equal(JSON.parse(items.get(playerKey)).current.metal, 16);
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
  const player = JSON.stringify({ saveVersion: 1, current: snapshotGame(makeDeveloperCheckpoint("equipped")), checkpoint: null });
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

test("TECH-5.0 M01 новая игра пишет один слот версии 1 после первого действия", () => {
  const { items, openTab, storage } = memoryStorage();
  const progress = openTab();
  const game = progress.restoreRun();
  const writes = [];
  storage.setItem = (key, value) => {
    writes.push(key);
    items.set(key, value);
  };
  assert.equal(executeCommand(game, { type: "move", value: "fork" }).ok, true);
  assert.equal(progress.save(game), true);
  assert.deepEqual(writes.filter(key => key !== modeKey), [playerKey]);
  const slot = JSON.parse(items.get(playerKey));
  assert.equal(slot.saveVersion, 1);
  assert.equal(slot.current.point, "fork");
  assert.equal(slot.checkpoint, null);
  assert.equal(openTab().restoreRun().point, "fork");
});

test("TECH-5.0 M02 M03 M12 M17 старый слот мигрирует при первой записи, копия сохраняется", () => {
  for (const version of [undefined, 0]) {
    const old = JSON.parse(legacy.midbattle);
    const raw = "  \n" + JSON.stringify({ checkpoint: old.checkpoint, saveVersion: version, current: old.current }, null, 2);
    const { items, openTab } = memoryStorage([[playerKey, raw]]);
    const progress = openTab();
    const game = progress.restoreRun();
    assert.equal(items.get(playerKey), raw);
    assert.equal(items.has(playerKey + ".migration-backup"), false);
    assert.deepEqual(snapshotGame(game), snapshotGame(openTab().restoreRun()));
    assert.equal(executeCommand(game, { type: "flare" }).ok, true);
    assert.equal(progress.save(game), true);
    const saved = items.get(playerKey);
    assert.equal(JSON.parse(saved).saveVersion, 1);
    assert.equal(items.get(playerKey + ".migration-backup"), raw);
    for (let i = 0; i < 2; i++) {
      const reloaded = openTab().restoreRun();
      assert.deepEqual(snapshotGame(reloaded), snapshotGame(game));
      assert.equal(items.get(playerKey), saved);
    }
    assert.equal(executeCommand(game, { type: "strike" }).ok, true);
    assert.equal(progress.save(game), true);
    assert.equal(items.get(playerKey + ".migration-backup"), raw);
    assert.equal(items.has(playerKey + ".corrupt-backup"), false);
  }
});

test("TECH-5.0 M05 M06 M16 несовместимая версия защищена от записи, сброса, отката и смены режима", () => {
  for (const version of [999, null, "1", -1, 1.5, true]) {
    const raw = JSON.stringify({ ...JSON.parse(legacy.midbattle), saveVersion: version });
    for (const mode of ["player", "developer"]) {
      const other = mode === "player" ? "developer" : "player";
      const key = PROGRESS_KEY + "." + mode;
      const { items, openTab } = memoryStorage([
        [key, raw], [PROGRESS_KEY + "." + other, legacy.equipped], [modeKey, mode]
      ]);
      const progress = openTab();
      assert.equal(progress.mode, mode);
      assert.equal(progress.warning, version === 999 ? "save-too-new" : "invalid-save-version");
      assert.equal(progress.restoreRun(), null);
      assert.equal(progress.save(createGameState()), false);
      assert.equal(progress.restart(), null);
      assert.equal(progress.loadCheckpoint("latest"), null);
      assert.equal(progress.loadCheckpoint("patrol"), null);
      const healthy = progress.switchMode(other, createGameState());
      assert.equal(healthy.equipment, "hook");
      assert.equal(progress.switchMode(mode, healthy), null);
      assert.equal(progress.mode, other);
      assert.equal(items.get(key), raw);
      assert.equal(items.has(key + ".corrupt-backup"), false);
      assert.equal(items.has(key + ".migration-backup"), false);
    }
  }
});

test("TECH-5.0 M08 оба снимка версии 1 проверяются независимо, null допустим", () => {
  const good = snapshotGame(makeDeveloperCheckpoint("quarryFight"));
  const bad = { ...good, health: -1 };
  for (const [current, point, expected] of [
    [good, bad, "checkpoint-unreadable"], [bad, good, "checkpoint-recovered"],
    [bad, bad, "save-unreadable"], [good, null, null]
  ]) {
    const raw = JSON.stringify({ saveVersion: 1, current, checkpoint: point && { label: "КТ", game: point } });
    const { items, openTab } = memoryStorage([[playerKey, raw]]);
    const progress = openTab();
    assert.equal(progress.warning, expected);
    const game = progress.restoreRun();
    assert.equal(game.view, expected === "save-unreadable" ? "prologue" : "region");
    assert.equal(items.get(playerKey), raw);
    progress.save(game);
    assert.equal(items.get(playerKey + ".corrupt-backup"), expected ? raw : undefined);
    assert.equal(items.has(playerKey + ".migration-backup"), false);
  }
});

test("TECH-5.0 M13 M14 обе копии предшествуют записи, отказ любой операции допускает повтор", () => {
  const old = JSON.parse(legacy.equipped);
  const raw = JSON.stringify({ ...old, current: { ...old.current, health: -1 } }, null, 2);
  const copies = [playerKey + ".migration-backup", playerKey + ".corrupt-backup"];
  for (const blocked of [null, ...copies, playerKey]) {
    const { items, openTab, storage } = memoryStorage([[playerKey, raw]]);
    const progress = openTab();
    assert.equal(progress.warning, "checkpoint-recovered");
    const game = progress.restoreRun();
    assert.equal(executeCommand(game, { type: "locationMap" }).ok, true);
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === blocked) throw new Error("Storage quota");
      write(key, value);
    };
    if (blocked) {
      assert.equal(progress.save(game), false);
      assert.equal(progress.warning, "save-unavailable");
      assert.equal(items.get(playerKey), raw);
      storage.setItem = write;
    }
    assert.equal(progress.save(game), true);
    assert.equal(progress.warning, null);
    for (const key of copies) assert.equal(items.get(key), raw);
    assert.equal(openTab().restoreRun().view, "location-map");
    assert.equal(openTab().restoreRun().metal, 4);
  }
});

test("TECH-5.0 M15 смена слота между копиями и перед основной записью блокирует устаревшую вкладку", () => {
  const original = JSON.parse(legacy.equipped);
  const raw = JSON.stringify({ ...original, current: null });
  const copies = [playerKey + ".migration-backup", playerKey + ".corrupt-backup"];
  for (const changedAfter of copies) {
    const { items, openTab, storage } = memoryStorage([[playerKey, raw]]);
    const progress = openTab();
    const write = storage.setItem;
    storage.setItem = (key, value) => {
      write(key, value);
      if (key === changedAfter) {
        items.set(playerKey, legacy.midbattle);
        for (const copy of copies) items.set(copy, "другая вкладка");
      }
    };
    assert.equal(progress.save(progress.restoreRun()), false);
    assert.equal(progress.warning, "save-conflict");
    assert.equal(items.get(playerKey), legacy.midbattle);
    for (const copy of copies) assert.equal(items.get(copy), "другая вкладка");
    assert.equal(progress.reloadActive().battle.health, 8);
    assert.equal(progress.warning, null);
  }
});

test("TECH-5.0 B04 B05 B09 бой имеет собственный ID, F5 сохраняет рану, отход восстанавливает врага", () => {
  const { items, openTab } = memoryStorage();
  const progress = openTab();
  const game = makeDeveloperCheckpoint("quarryFight");
  const act = type => {
    assert.equal(executeCommand(game, { type }).ok, true);
    progress.save(game);
  };
  progress.save(game);
  act("fight");
  const initial = JSON.parse(items.get(playerKey));
  const id = game.battle.encounterId;
  assert.ok(id);
  assert.equal(initial.checkpoint.game.battle.encounterId, id);
  const profile = initial.current.expedition.encounters.fight.loot;
  assert.deepEqual(profile, { metal: 3 });
  act("flare");
  assert.equal(openTab().restoreRun().battle.health, 4);
  assert.deepEqual(JSON.parse(items.get(playerKey)).checkpoint, initial.checkpoint);
  const before = [game.health, game.stamina, game.light];
  act("withdraw");
  const after = openTab().restoreRun();
  assert.deepEqual([after.health, after.stamina, after.light], [before[0], before[1], before[2] - 1]);
  assert.equal(after.battle, null);
  assert.equal(after.cargo, 0);
  assert.deepEqual(JSON.parse(items.get(playerKey)).checkpoint.game, snapshotGame(after));
  assert.equal(executeCommand(after, { type: "move", value: "fight" }).ok, true);
  assert.equal(executeCommand(after, { type: "fight" }).ok, true);
  assert.equal(after.battle.encounterId, id);
  assert.equal(after.battle.health, 8);
  assert.deepEqual(after.expedition.encounters.fight.loot, profile);
  const other = makeDeveloperCheckpoint("quarryFight");
  executeCommand(other, { type: "fight" });
  assert.notEqual(other.battle.encounterId, id);
});

test("TECH-5.0 M04 M07 цепочка миграций последовательна и атомарна", () => {
  const { migrateSlot, SAVE_VERSION } = require("../src/persistence/migrations.js");
  assert.equal(SAVE_VERSION, 1);
  const steps = [0, 1, 2].map(version => slot => {
    slot.current.steps.push(version);
    return slot;
  });
  for (const saveVersion of [0, 1]) {
    const source = { saveVersion, current: { steps: [] } };
    const { slot } = migrateSlot(source, { steps, target: 3 });
    assert.equal(slot.saveVersion, 3);
    assert.deepEqual(slot.current.steps, [0, 1, 2].slice(saveVersion));
    assert.deepEqual(source.current.steps, []);
  }
  const source = { current: { steps: [] } };
  for (const broken of [[steps[0]], [steps[0], () => { throw Error("broken"); }]]) {
    const result = migrateSlot(source, { steps: broken, target: 3 });
    assert.equal(result.slot, null);
    assert.equal(result.error, "migration-failed");
    assert.deepEqual(source, { current: { steps: [] } });
  }
});

const historicalActions = {
  camp: ["locationMap", undefined, "location-map"],
  lens: ["locationMap", undefined, "location-map"],
  equipped: ["equip", "oil", "camp"],
  warehouse: ["explore", undefined, "region"],
  patrol: ["move", "entry", "region"],
  quarryFight: ["fight", undefined, "region"],
  midbattle: ["flare", undefined, "region"]
};

for (const [name, [type, value, view]] of Object.entries(historicalActions)) {
  test("TECH-5.0 M18 " + name + " продолжает старый слот после первого действия и F5", () => {
    const raw = legacy[name];
    const original = JSON.parse(raw);
    const { items, openTab } = memoryStorage([[playerKey, raw]]);
    const session = openTab();
    const game = session.restoreRun();
    assert.equal(session.warning, null);
    assert.equal(game.view, original.current.view);
    assert.equal(game.point, original.current.point);
    assert.equal(session.checkpointLabel, original.checkpoint.label);
    assert.equal(items.get(playerKey), raw);
    assert.equal(executeCommand(game, { type, value }).ok, true);
    assert.equal(session.save(game), true);
    const stored = JSON.parse(items.get(playerKey));
    assert.equal(stored.saveVersion, 1);
    assert.equal(stored.current.view, view);
    assert.ok(stored.checkpoint);
    assert.equal(items.get(playerKey + ".migration-backup"), raw);
    assert.deepEqual(snapshotGame(openTab().restoreRun()), stored.current);
    assert.equal(openTab().warning, null);
    if (name === "patrol") assert.equal(stored.current.battle.crossing, "entry");
    if (name === "warehouse") assert.ok(stored.current.explored.includes("warehouse"));
    if (name === "equipped") assert.equal(stored.current.equipment, "oil");
    if (name === "midbattle") {
      assert.deepEqual([game.health, game.stamina, game.battle.health], [8, 3, 6]);
      assert.equal(game.battle.heroHex, "floor:4,5");
      assert.equal(game.battle.intent, "attack");
    }
  });
}

test("TECH-5.0 M10 миграция сохраняет предметы, цели, груз, события и известные ID", () => {
  const forest = JSON.parse(legacy.warehouse).current;
  Object.assign(forest, { crateLocation: "carried", metal: 15, cargo: 4, equipment: "hook", amulet: "equipped" });
  forest.resolved = ["resource"];
  forest.explored = ["warehouse", "resource"];
  const quarry = JSON.parse(legacy.quarryFight).current;
  Object.assign(quarry, { carriedRope: true, amulet: "carried", cargo: 6, metal: 2 });
  quarry.resolved = ["shaft", "fight"];
  const mid = JSON.parse(legacy.midbattle).current;
  mid.battle.encounterId = "known-id";
  for (const current of [forest, quarry, mid]) {
    const { slot, recovery } = restoreSaveSlot(JSON.stringify({ current, checkpoint: null }));
    assert.equal(recovery, null);
    const loaded = slot.current;
    for (const field of ["equipment", "carriedRope", "storedRope", "crateLocation", "amulet", "metal", "cargo",
      "recovered", "bridgeRestored", "hookCrafted", "crateDelivered", "resolved", "explored", "point"]) {
      assert.deepEqual(loaded[field], current[field], field);
    }
    assert.deepEqual(loaded.expedition.events, current.expedition.events);
    if (current.battle) assert.deepEqual(loaded.battle, current.battle);
  }
});

test("TECH-5.0 M03 B02 старый тайник воспроизводим, известный результат и ID сохраняются без броска", t => {
  const current = JSON.parse(legacy.warehouse).current;
  current.expedition.events.resource = "cache";
  const raw = JSON.stringify({ current, checkpoint: { label: "КТ", game: current } });
  t.mock.method(Math, "random", () => assert.fail("Бросок при чтении"));
  const first = restoreSaveSlot(raw).slot;
  const second = restoreSaveSlot(raw).slot;
  assert.deepEqual(first, second);
  const cache = first.current.expedition.encounters.resource;
  assert.deepEqual(cache, first.checkpoint.game.expedition.encounters.resource);
  assert.equal(cache.awarded, false);
  assert.equal(first.current.cargo, 0);
  assert.deepEqual(restoreSaveSlot(JSON.stringify(first)).slot, first);
  cache.loot.metal = 99;
  assert.notEqual(first.checkpoint.game.expedition.encounters.resource.loot.metal, 99);
});

test("TECH-5.0 M08 B04 повреждённые ID, профиль добычи и отметка выдачи отклоняются отдельно", () => {
  const game = makeDeveloperCheckpoint("quarryFight");
  executeCommand(game, { type: "fight" });
  const good = snapshotGame(game);
  for (const corrupt of [
    state => { delete state.expedition.encounters.fight; },
    state => { state.battle.encounterId = "wrong"; },
    state => { state.expedition.encounters.fight.loot.metal = 300; },
    state => { state.expedition.encounters.fight.awarded = true; },
    state => { state.expedition.encounters.fight.encounterId = ""; }
  ]) {
    const bad = structuredClone(good);
    corrupt(bad);
    const { slot, recovery } = restoreSaveSlot(JSON.stringify({
      saveVersion: 1, current: bad, checkpoint: { label: "КТ", game: good }
    }));
    assert.equal(recovery, "checkpoint-recovered");
    assert.deepEqual(slot.current, good);
    slot.current.expedition.encounters.fight.loot.metal = 99;
    assert.equal(slot.checkpoint.game.expedition.encounters.fight.loot.metal, 3);
  }
});

test("TECH-5.0 M15 M16 две вкладки старого слота и отдельные резервы режимов", () => {
  const { items, openTab } = memoryStorage([[playerKey, legacy.midbattle], [developerKey, legacy.patrol]]);
  const a = openTab();
  const b = openTab();
  const game = a.restoreRun();
  executeCommand(game, { type: "flare" });
  a.save(game);
  const current = items.get(playerKey);
  assert.equal(b.save(b.restoreRun()), false);
  assert.equal(b.warning, "save-conflict");
  assert.equal(items.get(playerKey), current);
  assert.equal(items.get(playerKey + ".migration-backup"), legacy.midbattle);
  assert.equal(b.reloadActive().battle.health, 6);
  const dev = a.switchMode("developer", game);
  assert.equal(dev.cargo, 4);
  assert.equal(items.get(developerKey + ".migration-backup"), legacy.patrol);
  assert.equal(items.get(playerKey + ".migration-backup"), legacy.midbattle);
  assert.equal(JSON.parse(items.get(playerKey)).current.battle.health, 6);
});

test("TECH-5.0 M08 повреждение старых данных встречи не блокирует чтение исправной КТ", () => {
  const source = JSON.parse(legacy.midbattle);
  const bad = structuredClone(source);
  bad.current.expedition.encounters = { fight: null };
  const { slot, recovery } = restoreSaveSlot(JSON.stringify(bad));
  assert.equal(recovery, "checkpoint-recovered");
  assert.equal(slot.current.point, "fight");
  assert.equal(slot.current.battle, null);
});

test("TECH-5.0 M14 отказ записи режима сохраняет прежний основной слот", () => {
  const { items, openTab, storage } = memoryStorage([[playerKey, legacy.midbattle]]);
  const session = openTab();
  const game = session.restoreRun();
  executeCommand(game, { type: "flare" });
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === modeKey) throw new Error("Quota");
    write(key, value);
  };
  assert.equal(session.save(game), false);
  assert.equal(session.warning, "save-unavailable");
  assert.equal(items.get(playerKey), legacy.midbattle);
  storage.setItem = write;
  assert.equal(session.retrySave(), true);
  assert.equal(openTab().restoreRun().battle.health, 6);
});

test("TECH-5.0 M16 смена режима не перезаписывает недоступный слот и сохраняет независимые снимки", () => {
  const { items, openTab } = memoryStorage([[playerKey, legacy.midbattle]]);
  const session = openTab();
  const player = session.restoreRun();
  const dev = session.switchMode("developer", player);
  assert.deepEqual(snapshotGame(dev), snapshotGame(player));
  dev.battle.health = 5;
  dev.expedition.encounters.fight.loot.metal = 99;
  assert.equal(player.expedition.encounters.fight.loot.metal, 3);
  dev.expedition.encounters.fight.loot.metal = 3;
  session.save(dev);
  assert.equal(session.switchMode("player", dev).battle.health, 8);
  assert.equal(JSON.parse(items.get(developerKey)).current.battle.health, 5);
  assert.equal(items.has(developerKey + ".migration-backup"), false);
  assert.equal(items.get(playerKey + ".migration-backup"), legacy.midbattle);
});
