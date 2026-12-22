(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const PROGRESS_KEY = "chronicle-of-the-dark-lands.v1";

  function createProgressStorage(getStorage = () => localStorage) {
    const lastWrittenSave = { player: null, developer: null };

    return {
      readSlot(mode) {
        return getStorage().getItem(PROGRESS_KEY + "." + mode);
      },
      acceptSlot(mode, raw) {
        lastWrittenSave[mode] = raw;
      },
      readMode() {
        return getStorage().getItem(PROGRESS_KEY + ".mode");
      },
      writeSlot(mode, serialized, { backup = null } = {}) {
        const storage = getStorage();
        const key = PROGRESS_KEY + "." + mode;
        const previous = lastWrittenSave[mode];
        if (storage.getItem(key) !== previous) return false;
        if (backup !== null) {
          const backupKey = key + ".corrupt-backup";
          if (storage.getItem(backupKey) !== backup) {
            storage.setItem(backupKey, backup);
            if (storage.getItem(key) !== previous) return false;
          }
        }
        storage.setItem(key, serialized);
        lastWrittenSave[mode] = serialized;
        storage.setItem(PROGRESS_KEY + ".mode", mode);
        return true;
      }
    };
  }

  module.exports = { PROGRESS_KEY, createProgressStorage };
});
