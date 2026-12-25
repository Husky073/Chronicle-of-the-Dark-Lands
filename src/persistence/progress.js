(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { createGameState } = require("../core/state.js");
  const { checkpointAfterAction, DEVELOPER_CHECKPOINTS, makeDeveloperCheckpoint, describeCheckpointLabel } =
    require("./checkpoints.js");
  const { SAVE_VERSION } = require("./migrations.js");
  const { restoreSaveSlot, snapshotGame, restoreGame } = require("./save.js");

  function newSlot() {
    return { saveVersion: SAVE_VERSION, current: snapshotGame(createGameState()), checkpoint: null };
  }

  function createProgressSession(storage) {
    let mode = "player";

    function readSlot(key) {
      const record = { slot: null, recovery: null, storageWarning: null, blocked: false, reloadFailed: false };
      let raw;
      try {
        raw = storage.readSlot(key);
        storage.acceptSlot(key, raw);
      } catch {
        record.storageWarning = "storage-blocked";
        return record;
      }
      if (raw === null) return record;

      const { slot, recovery, blocked, migrated } = restoreSaveSlot(raw);
      record.blocked = Boolean(blocked);
      record.slot = blocked ? null : slot ?? newSlot();
      record.recovery = recovery;
      if (recovery && !blocked) record.backup = raw;
      if (migrated) record.migrationBackup = raw;
      return record;
    }

    const records = { player: readSlot("player"), developer: readSlot("developer") };
    if (!records.player.blocked) records.player.slot ??= newSlot();
    try {
      const savedMode = storage.readMode();
      if (Object.hasOwn(records, savedMode) && (records[savedMode].slot || records[savedMode].blocked)) mode = savedMode;
    } catch {
      if (!records.player.blocked) records.player.storageWarning = "storage-blocked";
    }

    function writeActive() {
      const active = records[mode];
      if (active.blocked || active.storageWarning === "save-conflict") return false;
      try {
        if (!storage.writeSlot(mode, JSON.stringify(active.slot), active)) {
          active.storageWarning = "save-conflict";
          return false;
        }
        active.backup = null;
        active.migrationBackup = null;
        active.storageWarning = null;
        active.recovery = null;
        return true;
      } catch (error) {
        active.storageWarning = error?.name === "SecurityError" ? "storage-blocked" : "save-unavailable";
        return false;
      }
    }

    function save(game, captureCamp = false) {
      const active = records[mode];
      if (active.blocked) return false;
      const { slot } = active;
      const current = snapshotGame(game);
      slot.checkpoint = checkpointAfterAction(slot.current, current, captureCamp) ?? slot.checkpoint;
      slot.current = current;
      return writeActive();
    }

    function reloadActive() {
      const active = records[mode];
      if (active.storageWarning !== "save-conflict") return null;
      let raw;
      try {
        raw = storage.readSlot(mode);
      } catch {
        active.reloadFailed = true;
        return null;
      }

      const { slot, recovery, migrated } = restoreSaveSlot(raw);
      const game = slot && !recovery && restoreGame(slot.current);
      if (!game) {
        active.reloadFailed = true;
        return null;
      }

      storage.acceptSlot(mode, raw);
      active.slot = slot;
      active.storageWarning = null;
      active.recovery = null;
      active.backup = null;
      active.migrationBackup = migrated ? raw : null;
      active.reloadFailed = false;
      return game;
    }

    function restoreRun() {
      const { slot } = records[mode];
      return slot ? restoreGame(slot.current) : null;
    }

    function switchMode(nextMode, game) {
      if (nextMode === mode || !Object.hasOwn(records, nextMode)) return null;
      const target = records[nextMode];
      if (target.blocked) return null;
      if (!records[mode].blocked) save(game);
      target.slot ??= records.player.slot ? globalThis.structuredClone(records.player.slot) : newSlot();
      mode = nextMode;
      writeActive();
      return restoreRun();
    }

    function loadCheckpoint(key) {
      const active = records[mode];
      if (mode !== "developer" || active.blocked) return null;
      const { slot } = active;
      let game;
      if (key === "latest") {
        if (!slot.checkpoint) return null;
        game = restoreGame(slot.checkpoint.game);
      } else {
        if (!Object.hasOwn(DEVELOPER_CHECKPOINTS, key)) return null;
        game = makeDeveloperCheckpoint(key);
        const label = DEVELOPER_CHECKPOINTS[key];
        game.lastResult = "Загружена контрольная точка — " + label + ".";
        slot.checkpoint = { label, game: snapshotGame(game) };
      }
      slot.current = snapshotGame(game);
      writeActive();
      return game;
    }

    function restart() {
      const active = records[mode];
      if (active.blocked) return null;
      active.slot = newSlot();
      writeActive();
      return restoreRun();
    }

    return {
      get mode() { return mode; },
      get blocked() { return records[mode].blocked; },
      blockedWarning(key) { return records[key]?.blocked ? records[key].recovery : null; },
      get warning() { return records[mode].storageWarning ?? records[mode].recovery; },
      get checkpointLabel() { return describeCheckpointLabel(records[mode].slot?.checkpoint); },
      get reloadFailed() { return records[mode].reloadFailed; },
      reloadActive,
      restoreRun,
      save,
      retrySave: writeActive,
      switchMode,
      loadCheckpoint,
      restart
    };
  }

  module.exports = { createProgressSession };
});
