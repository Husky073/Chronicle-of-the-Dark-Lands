(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { endBattle } = require("../combat/battle.js");
  const { createGameState } = require("../core/state.js");

  function enterHub(game, message) {
    // Keep the saved view shared by villages and camps.
    game.view = "camp";
    game.campSection = null;
    game.point = null;
    endBattle(game);
    game.cargo = 0;
    game.crateLocation = null;
    game.carriedRope = false;
    game.expedition = null;
    if (game.amulet === "carried") game.amulet = null;
    game.explored.clear();
    game.resolved.clear();
    game.lastResult = message;
  }

  function failTrip(game, reason) {
    if (game.view === "prologue") {
      return { nextRun: createGameState(`${reason} Вы снова на тракте с полным фонарём.`) };
    }
    enterHub(game, `${reason} Добыча вылазки потеряна. Подготовьтесь к новой вылазке.`);
  }

  module.exports = { enterHub, failTrip };
});
