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

  function createProgressSession(storage) {
    let mode = "player";
    let warning = null;

    function readSlot(key) {
      let raw;
      try {
        raw = storage.readSlot(key);
      } catch {
        warning = "storage-blocked";
        return null;
      }
      if (!raw) return null;

      try {
        return restoreSaveSlot(raw);
      } catch {
        warning = "save-unreadable";
        return null;
      }
    }

    const slots = {
      player: readSlot("player") ?? { current: snapshotGame(createGameState()), checkpoint: null },
      developer: readSlot("developer")
    };
    try {
      const savedMode = storage.readMode();
      if (Object.hasOwn(slots, savedMode) && slots[savedMode]) mode = savedMode;
    } catch {
      warning = "storage-blocked";
    }

    function save(game, captureCamp = false) {
      const slot = slots[mode];
      const current = snapshotGame(game);
      slot.current = current;
      if (captureCamp && current.view === "camp") slot.checkpoint = campCheckpoint(current);

      try {
        warning = storage.writeSlot(mode, JSON.stringify(slot)) ? null : "save-conflict";
      } catch {
        warning = "save-unavailable";
      }
    }

    function restoreRun() {
      return restoreGame(slots[mode].current);
    }

    function switchMode(nextMode, game) {
      if (nextMode === mode || !Object.hasOwn(slots, nextMode)) return null;
      save(game);
      slots[nextMode] ??= { ...slots.player };
      mode = nextMode;
      const run = restoreRun();
      save(run);
      return run;
    }

    function loadCheckpoint(key) {
      const slot = slots[mode];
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
      slots[mode].checkpoint = null;
      save(game);
      return game;
    }

    return {
      get mode() { return mode; },
      get warning() { return warning; },
      get checkpointLabel() { return describeCheckpointLabel(slots[mode].checkpoint); },
      restoreRun,
      save,
      switchMode,
      loadCheckpoint,
      restart
    };
  }

  module.exports = { createProgressSession };
});
