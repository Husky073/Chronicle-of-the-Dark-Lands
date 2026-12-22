(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { createGameState } = require("../core/state.js");
  const {
    campCheckpoint, DEVELOPER_CHECKPOINTS, makeDeveloperCheckpoint, describeCheckpointLabel
  } = require("./checkpoints.js");
  const { restoreSaveSlot, snapshotGame, restoreGame } = require("./save.js");

  function newSlot() {
    return { current: snapshotGame(createGameState()), checkpoint: null };
  }

  function createProgressSession(storage) {
    let mode = "player";

    function readSlot(key) {
      const record = { slot: null, recovery: null, storageWarning: null, backup: null, reloadFailed: false };
      let raw;
      try {
        raw = storage.readSlot(key);
        storage.acceptSlot(key, raw);
      } catch {
        record.storageWarning = "storage-blocked";
        return record;
      }
      if (raw === null) return record;

      const { slot, recovery } = restoreSaveSlot(raw);
      record.slot = slot ?? newSlot();
      record.recovery = recovery;
      if (recovery) record.backup = raw;
      return record;
    }

    const records = { player: readSlot("player"), developer: readSlot("developer") };
    records.player.slot ??= newSlot();
    try {
      const savedMode = storage.readMode();
      if (Object.hasOwn(records, savedMode) && records[savedMode].slot) mode = savedMode;
    } catch {
      records.player.storageWarning = "storage-blocked";
    }

    function save(game, captureCamp = false) {
      const active = records[mode];
      const { slot, backup } = active;
      const current = snapshotGame(game);
      slot.current = current;
      if (captureCamp && current.view === "camp") slot.checkpoint = campCheckpoint(current);
      if (active.storageWarning === "save-conflict") return;

      try {
        if (storage.writeSlot(mode, JSON.stringify(slot), { backup })) {
          active.backup = null;
          active.storageWarning = null;
        } else {
          active.storageWarning = "save-conflict";
        }
      } catch (error) {
        active.storageWarning = error?.name === "SecurityError" ? "storage-blocked" : "save-unavailable";
      }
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

      const { slot, recovery } = restoreSaveSlot(raw);
      if (!slot || recovery) {
        active.reloadFailed = true;
        return null;
      }
      const game = restoreGame(slot.current);
      if (!game) {
        active.reloadFailed = true;
        return null;
      }

      storage.acceptSlot(mode, raw);
      active.slot = slot;
      active.storageWarning = null;
      active.recovery = null;
      active.backup = null;
      active.reloadFailed = false;
      return game;
    }

    function restoreRun() {
      return restoreGame(records[mode].slot.current);
    }

    function switchMode(nextMode, game) {
      if (nextMode === mode || !Object.hasOwn(records, nextMode)) return null;
      save(game);
      records[nextMode].slot ??= { ...records.player.slot };
      mode = nextMode;
      const run = restoreRun();
      save(run);
      return run;
    }

    function loadCheckpoint(key) {
      const { slot } = records[mode];
      let game;
      if (key === "latest") {
        if (!slot.checkpoint) return null;
        game = restoreGame(slot.checkpoint.game);
      } else {
        if (mode !== "developer" || !Object.hasOwn(DEVELOPER_CHECKPOINTS, key)) return null;
        game = makeDeveloperCheckpoint(key);
        const label = DEVELOPER_CHECKPOINTS[key];
        game.lastResult = "Загружена контрольная точка — " + label + ".";
        slot.checkpoint = { label, game: snapshotGame(game) };
      }
      save(game);
      return game;
    }

    function restart() {
      const game = createGameState();
      const active = records[mode];
      active.slot.checkpoint = null;
      active.recovery = null;
      save(game);
      return game;
    }

    return {
      get mode() { return mode; },
      get warning() { return records[mode].storageWarning ?? records[mode].recovery; },
      get checkpointLabel() { return describeCheckpointLabel(records[mode].slot.checkpoint); },
      get reloadFailed() { return records[mode].reloadFailed; },
      reloadActive,
      restoreRun,
      save,
      switchMode,
      loadCheckpoint,
      restart
    };
  }

  module.exports = { createProgressSession };
});
