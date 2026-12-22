(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { createGameState, UPGRADED_LIGHT, MAX_STAMINA } = require("../core/state.js");
  const { createExpedition } = require("../expedition/expedition.js");
  const { hubForRegion } = require("../settlements/model.js");

  const DEVELOPER_CHECKPOINTS = {
    camp: "Деревня после пролога",
    lens: "Линза установлена",
    equipped: "Крюк и мост готовы",
    warehouse: "Дальний склад перед подъёмом ящика",
    patrol: "Возвращение с добычей перед патрулём",
    quarryFight: "Седой карьер перед боем"
  };

  function campCheckpoint(snapshot) {
    return { label: hubForRegion(snapshot.region).title, game: snapshot };
  }

  function describeCheckpointLabel(checkpoint) {
    return checkpoint?.label === "Последний лагерь" ? hubForRegion(checkpoint.game.region).title : checkpoint?.label;
  }

  function makeDeveloperCheckpoint(key) {
    const camp = { ...createGameState(), view: "camp", point: null, selected: null };
    const lens = { ...camp, recovered: true, light: UPGRADED_LIGHT, maxLight: UPGRADED_LIGHT };
    const equipped = { ...lens, hookCrafted: true, equipment: "hook", bridgeRestored: true, metal: 4 };
    const warehouse = {
      ...equipped, view: "region", point: "warehouse", selected: "warehouse",
      previousPoint: "resource", crateLocation: "warehouse", light: UPGRADED_LIGHT - 2
    };
    const patrol = {
      ...equipped, view: "region", point: "resource", selected: "resource",
      previousPoint: "warehouse", cargo: 4, crateDelivered: true, light: 2
    };

    warehouse.expedition = createExpedition(warehouse, true);
    patrol.expedition = createExpedition(patrol, true);
    const quarryFight = {
      ...lens, view: "region", region: "quarry", point: "fight", selected: "fight", previousPoint: "fork",
      explored: new Set(["fight"]), light: UPGRADED_LIGHT - 2, stamina: MAX_STAMINA - 1
    };
    quarryFight.expedition = createExpedition(quarryFight, true);
    const checkpoints = { camp, lens, equipped, warehouse, patrol, quarryFight };
    return checkpoints[key];
  }

  module.exports = { DEVELOPER_CHECKPOINTS, campCheckpoint, describeCheckpointLabel, makeDeveloperCheckpoint };
});
