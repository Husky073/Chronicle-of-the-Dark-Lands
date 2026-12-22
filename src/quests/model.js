(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { UPGRADED_LIGHT } = require("../core/state.js");
  const { ropeQuestActive } = require("../expedition/events.js");
  const { carriedMetal, carryingCrate } = require("../expedition/loot.js");
  const { prologue, regions } = require("../map/data.js");
  const { hubForRegion } = require("../settlements/model.js");
  const { hasLens, UPGRADE_COST, BRIDGE_COST } = require("../settlements/services.js");

  function describeQuests(state) {
    const hub = hubForRegion(state.region);
    const village = hub.id === "village";
    const onTrail = state.view === "prologue";
    const trail = {
      id: "trail",
      title: "Северный тракт",
      done: !onTrail,
      status: onTrail ? "В пути" : "Выполнено",
      text: onTrail ? "Доберитесь до деревни по Северному тракту." : "Вы добрались до деревни.",
      target: { sites: { prologue: [prologue.exit] } }
    };
    if (!trail.done) return [trail];

    const metal = carriedMetal(state);
    const lensInstalled = hasLens(state);
    const lensReady = state.recovered && state.metal >= UPGRADE_COST;
    const lensDelivery = metal > 0 && state.metal + metal >= UPGRADE_COST;
    const lensTarget = lensReady || lensDelivery ? { campSection: hub.lensSection, action: "upgrade" } : { explore: true };
    const bridgeReady = state.metal >= BRIDGE_COST;
    const bridgeDelivery = metal > 0 && state.metal + metal >= BRIDGE_COST;
    const bridgeTarget = bridgeReady || bridgeDelivery ? { campSection: hub.bridgeSection, action: "bridge" } : { explore: true };
    const crateTarget = { sites: { forest: [state.crateLocation ?? "warehouse"] } };
    const droppedCrate = state.crateLocation !== "warehouse" && regions.forest.points[state.crateLocation];

    return [
      trail,
      {
        id: "lens", title: "Линза фонаря", done: lensInstalled,
        status: lensInstalled ? "Выполнено" : lensReady ? "К установке" : lensDelivery ? "Доставка металла" : "Сбор металла",
        text: lensInstalled ? `Ёмкость фонаря выросла до ${UPGRADED_LIGHT} единиц света.`
          : lensReady ? `Установите линзу ${village ? "у алхимика" : "в мастерской"}.`
            : lensDelivery ? `Донесите собранный металл до ${hub.genitive}.`
              : `Принесите ${hub.to} ${UPGRADE_COST} металла для линзы.`,
        target: lensTarget
      },
      {
        id: "rope", title: "Трос из штольни", done: state.hookCrafted,
        status: state.hookCrafted ? "Выполнено" : state.storedRope ? "К сборке"
          : state.carriedRope ? "Доставка троса" : lensInstalled ? "В работе" : "После линзы",
        text: state.hookCrafted ? "Крюк собран. Возьмите его в вылазку для короткого спуска из штольни."
          : state.storedRope ? `Трос в кладовой. Соберите крюк ${village ? "у ремесленника" : "в мастерской"}.`
            : state.carriedRope ? `Донесите трос до ${hub.genitive}.`
              : lensInstalled ? `Возьмите трос в нижней штольне Седого карьера и вернитесь ${hub.to}.`
                : "Сначала установите линзу для вылазки в нижнюю штольню.",
        target: state.storedRope || state.carriedRope ? { campSection: "workshop", action: "craft" }
          : lensInstalled ? { sites: { quarry: ["shaft"] } } : lensTarget
      },
      {
        id: "supplies", title: "Дорога снабжения", done: state.crateDelivered,
        status: state.crateDelivered ? "Выполнено" : carryingCrate(state) ? "Доставка ящика"
          : droppedCrate || state.bridgeRestored ? "Поиск ящика" : "Подготовка",
        text: state.crateDelivered ? `Первый ящик доставлен ${hub.to}. Теперь мост охраняет патруль.`
          : carryingCrate(state) ? `Донесите ящик до выхода и вернитесь ${hub.to}.`
            : droppedCrate ? `Заберите оставленный ящик в точке «${droppedCrate.name}».`
              : state.bridgeRestored ? `Доставьте ящик с Дальнего склада ${hub.to}.`
                : `Восстановите мост к Просеке ${village ? "у кузнеца " : ""}за ${BRIDGE_COST} металла, затем доставьте ящик с Дальнего склада.`,
        target: carryingCrate(state) ? { campSection: "storage" } : droppedCrate || state.bridgeRestored ? crateTarget : bridgeTarget
      }
    ];
  }

  function describeObjective(game) {
    const hub = hubForRegion(game.region);
    const lookingForRope = ropeQuestActive(game);
    let campObjective = "Добудьте металл для линзы";
    if (game.hookCrafted) campObjective = "Подготовьтесь к следующей вылазке";
    else if (game.storedRope) campObjective = "Соберите крюк из троса";
    else if (lookingForRope) campObjective = "Отправляйтесь в Седой карьер";
    else if (game.recovered) campObjective = game.metal >= UPGRADE_COST ? `Установите линзу ${hub.at}` : "Соберите металл для линзы";

    let regionObjective = "Соберите металл или победите в бою";
    if (carryingCrate(game)) regionObjective = `Донесите ящик до ${hub.genitive}`;
    else if (game.carriedRope) regionObjective = `Донесите трос до ${hub.genitive}`;
    else if (lookingForRope && game.region === "quarry") regionObjective = "Возьмите трос в нижней штольне";
    else if (game.cargo) regionObjective = `Донесите добычу до ${hub.genitive}`;

    const objectives = {
      prologue: "Доберитесь до деревни",
      camp: campObjective,
      "location-map": lookingForRope ? "Выберите Седой карьер для поиска троса" : "Выберите локацию для вылазки",
      settlement: "Осмотрите поселение",
      region: regionObjective
    };
    return game.battle ? "Победите или отступите" : objectives[game.view];
  }

  module.exports = { describeQuests, describeObjective };
});
