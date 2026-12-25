(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { migrateV0 } = require("./migrations/v0-to-v1.js");

  const SAVE_VERSION = 1;
  const migrations = [migrateV0];

  function migrateSlot(source, { steps = migrations, target = SAVE_VERSION, raw } = {}) {
    const version = Object.hasOwn(source, "saveVersion") ? source.saveVersion : 0;
    if (!Number.isInteger(version) || version < 0) return { slot: null, error: "invalid-save-version" };
    if (version > target) return { slot: null, error: "save-too-new" };
    if (version === target) return { slot: source, migrated: false };

    try {
      const original = raw ?? JSON.stringify(source);
      let slot = JSON.parse(original);
      for (let from = version; from < target; from++) {
        slot = steps[from](slot, original);
        slot.saveVersion = from + 1;
      }
      return { slot, migrated: true };
    } catch {
      return { slot: null, error: "migration-failed" };
    }
  }

  module.exports = { SAVE_VERSION, migrateSlot };
});
