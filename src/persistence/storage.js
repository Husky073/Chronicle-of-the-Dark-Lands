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
      writeSlot(mode, serialized, { backup = null, migrationBackup = null } = {}) {
        const storage = getStorage();
        const key = PROGRESS_KEY + "." + mode;
        const previous = lastWrittenSave[mode];
        for (const [suffix, raw] of [
          [".migration-backup", migrationBackup],
          [".corrupt-backup", backup]
        ]) {
          if (raw === null) continue;
          if (storage.getItem(key) !== previous) return false;
          const backupKey = key + suffix;
          if (storage.getItem(backupKey) !== raw) storage.setItem(backupKey, raw);
        }
        const modeKey = PROGRESS_KEY + ".mode";
        if (storage.getItem(modeKey) !== mode) {
          if (storage.getItem(key) !== previous) return false;
          storage.setItem(modeKey, mode);
        }
        if (storage.getItem(key) !== previous) return false;
        storage.setItem(key, serialized);
        lastWrittenSave[mode] = serialized;
        return true;
      }
    };
  }

  module.exports = { PROGRESS_KEY, createProgressStorage };
});
