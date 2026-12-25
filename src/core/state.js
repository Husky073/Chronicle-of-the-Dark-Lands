(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const BASE_LIGHT = 5;
  const UPGRADED_LIGHT = 7;
  const MAX_HEALTH = 8;
  const MAX_STAMINA = 6;

  function createGameState(message = "") {
    return {
      view: "prologue",
      campSection: null,
      point: "trail",
      selected: "trail",
      region: "forest",
      light: BASE_LIGHT,
      maxLight: BASE_LIGHT,
      health: MAX_HEALTH,
      stamina: MAX_STAMINA,
      metal: 0,
      cargo: 0,
      crateLocation: null,
      recovered: false,
      carriedRope: false,
      storedRope: false,
      amulet: null,
      hookCrafted: false,
      equipment: null,
      oilUsed: false,
      bridgeRestored: false,
      crateDelivered: false,
      expedition: null,
      explored: new Set(),
      resolved: new Set(),
      battle: null,
      lastEncounter: null,
      previousPoint: null,
      lastResult: message
    };
  }

  function createGameSession() {
    let run = createGameState();
    return {
      get run() { return run; },
      replaceRun(nextRun) { run = nextRun; }
    };
  }

  module.exports = { BASE_LIGHT, UPGRADED_LIGHT, MAX_HEALTH, MAX_STAMINA, createGameState, createGameSession };
});
