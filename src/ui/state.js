(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  function createUIState() {
    return {
      heroOpen: false,
      selectedHeroSlot: null,
      worldMapOpen: false,
      quarryAnimationPlaying: false,
      questJournal: { run: null, tab: "current", tracked: null }
    };
  }

  function updateUIForRun(ui, run, { showWorldMap = false, showHero = false } = {}) {
    if (ui.questJournal.run !== run) {
      ui.questJournal = { run, tab: "current", tracked: null };
    }
    ui.heroOpen = showHero;
    ui.worldMapOpen = showWorldMap;
  }

  module.exports = { createUIState, updateUIForRun };
});
