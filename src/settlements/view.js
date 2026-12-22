(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { MAX_HEALTH, MAX_STAMINA, UPGRADED_LIGHT, BASE_LIGHT } = require("../core/state.js");
  const { AMULET_NAME } = require("../expedition/loot.js");
  const { SETTLEMENTS } = require("./model.js");
  const { UPGRADE_COST, BRIDGE_COST } = require("./services.js");
  const { button } = require("../ui/components.js");

  function describeHubSection(game, hub, { needsRest, suppliesQuest, equipmentOptions, lensInstalled }) {
    const village = hub.id === "village";
    const section = game.campSection;
    const title = hub.sections[section];
    if (section === "fire") {
      if (village) {
        const quest = suppliesQuest();
        return {
          title,
          text: "Отдых восстановит здоровье, свет и запас сил.",
          rows: [],
          buttons: [button("Отдохнуть", "rest", { primary: true, disabled: !needsRest })],
          afterActions: `<section class="village-quest">
          <h4>${quest.title}</h4><p class="quest-status${quest.done ? " completed" : ""}">${quest.status}</p>
          <p>${quest.text}</p>
        </section>`
        };
      }
      return {
        title,
        text: "Здесь пополняются здоровье, фонарь и запас сил.",
        rows: [
          ["Здоровье", `${game.health} / ${MAX_HEALTH}`],
          ["Свет", `${game.light} / ${game.maxLight}`],
          ["Запас сил", `${game.stamina} / ${MAX_STAMINA}`]
        ],
        buttons: []
      };
    }
    if (section === "storage") {
      return {
        title,
        text: "Здесь хранятся находки, доставленные из вылазок.",
        rows: [
          ["Металл на складе", game.metal],
          ["Трос для крюка", game.storedRope ? "1" : game.hookCrafted ? "Использован" : "Нет"],
          ["Первый ящик из леса", game.crateDelivered ? "Доставлен" : "Ожидается", game.crateDelivered ? "good" : ""],
          ...(game.amulet ? [[AMULET_NAME, game.amulet === "equipped" ? "Экипирован" : "В кладовой", "good"]] : [])
        ],
        buttons: [equipmentOptions(), village ? button("К ремесленнику", "hubSection", { value: "workshop" }) : ""]
      };
    }
    if (section === "forge") {
      return {
        title,
        text: game.bridgeRestored ? "Мост к Просеке открыт." : "Кузнец поможет восстановить мост к Просеке.",
        rows: [],
        buttons: []
      };
    }
    const storage = village ? button("Кладовая", "hubSection", { value: "storage" }) : "";
    if (section === "workshop" && game.hookCrafted) {
      return {
        title,
        text: "Инструмент для вылазки можно выбрать в кладовой или на вкладке «Герой».",
        rows: [["Крюк", "Собран", "good"]],
        buttons: [storage]
      };
    }
    if (section === "workshop" && game.storedRope) {
      return {
        title,
        text: "Соберите крюк из троса, чтобы открыть короткий спуск из штольни к выходу.",
        rows: [["Трос на складе", "1", "good"], ["Путь от штольни до выхода", "3 → 1 свет"]],
        buttons: [button("Собрать крюк", "craft", { primary: true }), storage]
      };
    }
    if (section === "workshop" && village) {
      return {
        title,
        text: "Для сборки крюка понадобится трос из Нижней штольни.",
        rows: [],
        buttons: [storage]
      };
    }
    const installed = lensInstalled;
    const canUpgrade = game.recovered && game.metal >= UPGRADE_COST;
    const install = installed ? "" : button("Установить линзу", "upgrade", { disabled: !canUpgrade, primary: true });
    const effect = installed ? `Ёмкость · ${UPGRADED_LIGHT} ед. света` : `Ёмкость · ${BASE_LIGHT} → ${UPGRADED_LIGHT}`;
    let text = installed
      ? "За тросом отправляйтесь в нижнюю штольню Седого карьера. Полного фонаря хватит на дорогу туда, сбор и возвращение."
      : canUpgrade ? "" : `Соберите металл в первой вылазке и принесите его ${hub.to}.`;
    if (installed && game.storedRope) text = "Трос уже в кладовой. Соберите крюк у ремесленника.";
    if (installed && game.hookCrafted) text = "Маслёнка пополняет фонарь на 2 света один раз за вылазку. Её можно взять в кладовой или на вкладке «Герой».";
    return {
      title,
      feature: `<article class="camp-upgrade${installed ? " installed" : ""}">
      <img src="assets/lantern-lens.png" alt="" width="90" height="90">
      <div>
        <h3>Линза фонаря</h3>
        <p>${effect}</p>
        <p class="upgrade-status">${installed ? "Установлена" : `Металл · ${game.metal} / ${UPGRADE_COST}`}</p>
      </div>
      ${install}
    </article>`,
      text,
      rows: [],
      buttons: []
    };
  }

  function addHubBridgeDetails(details, game, hub, lensInstalled) {
    if (game.campSection === hub.bridgeSection &&
        (hub.id === "village" || lensInstalled || game.metal >= BRIDGE_COST || game.bridgeRestored)) {
      if (game.crateDelivered) {
        details.rows.push(["Сумеречный лес", "Патруль на мосту", "danger"]);
      }
      details.rows.push(game.bridgeRestored
        ? ["Мост в Сумеречном лесу", "Восстановлен", "good"]
        : ["Мост в Сумеречном лесу", "Опушка ↔ Просека"]);
      if (!game.bridgeRestored) {
        details.buttons.push(button("Восстановить мост", "bridge", {
          detail: `−${BRIDGE_COST} металла`, disabled: game.metal < BRIDGE_COST
        }));
      }
    }
  }

  function renderHubPrompt(hub, needsRest, result, campMap) {
    const prompt = needsRest ? `${hub.restPlace} можно восстановить здоровье, свет и силы.`
      : hub.id === "village" ? "Выберите здание." : "Выберите место на сцене.";
    return `<p class="description">${prompt}</p>
    <div class="camp-footer">${result}${campMap}</div>`;
  }

  function describeSettlementPreview(id, hub) {
    const settlement = SETTLEMENTS[id];
    return {
      preview: id,
      settlement: true,
      title: settlement.title,
      text: settlement.text,
      rows: [],
      buttons: [
        button("Войти в поселение", "visitSettlement", { primary: true, value: id }),
        button(`Назад ${hub.to}`, "camp")
      ]
    };
  }

  function renderSettlementDetails(game, regionName) {
    const spot = SETTLEMENTS[game.selected].spots[game.campSection];
    return `${spot ? `<header class="details-heading">
    <div class="details-title"><h3>${spot.title}</h3>
      <button class="icon-button" type="button" data-close-camp aria-label="Закрыть панель действий">×</button>
    </div>
    <p class="description">Пока здесь нет доступных действий.</p>
  </header>` : '<p class="description">Выберите место на сцене.</p>'}
  <div class="camp-footer">${button(regionName, "locationMap", { primary: true })}</div>`;
  }

  function renderSettlementScene(elements, scene, hub, game, regionName) {
    elements["camp-spots"].hidden = scene !== "camp" || hub.id !== "camp";
    elements["village-spots"].hidden = scene !== "camp" || hub.id !== "village";
    elements["settlement-spots"].hidden = scene !== "settlement";
    elements["village-region-name"].textContent = regionName;
    if (scene === "settlement") renderSettlementSpots(elements["settlement-spots"], game);
  }

  function renderHubSpots(spots, selectedSection, { upgraded, needsLight, lightLow, needsStamina, staminaCritical }) {
    spots.dataset.upgraded = upgraded;
    const lightHint = spots.querySelector('[data-rest-hint="light"]');
    lightHint.hidden = !needsLight;
    lightHint.classList.toggle("low", lightLow);
    const staminaHint = spots.querySelector('[data-rest-hint="stamina"]');
    staminaHint.hidden = !needsStamina;
    staminaHint.classList.toggle("low", staminaCritical);
    for (const hotspot of spots.querySelectorAll("[data-camp-section]")) {
      hotspot.setAttribute("aria-pressed", hotspot.dataset.campSection === selectedSection);
    }
  }

  function renderSettlementSpots(layer, game) {
    if (layer.dataset.settlement !== game.selected) {
      const settlement = SETTLEMENTS[game.selected];
      layer.dataset.settlement = game.selected;
      layer.setAttribute("aria-label", settlement.title);
      layer.innerHTML = Object.entries(settlement.spots).map(([id, spot]) => `
      <div class="camp-hotspot" style="--spot-x:${spot.x}%;--spot-y:${spot.y}%;--spot-area:polygon(${spot.area})">
        <span class="village-spot-highlight" aria-hidden="true"></span>
        <span class="camp-spot-area" aria-hidden="true"></span>
        <button class="camp-spot settlement-spot" type="button" data-camp-section="${id}" aria-controls="details">${spot.title}</button>
      </div>`).join("");
    }
    for (const spot of layer.querySelectorAll("button")) {
      spot.setAttribute("aria-pressed", spot.dataset.campSection === game.campSection);
    }
  }

  module.exports = {
    describeHubSection,
    addHubBridgeDetails,
    renderHubPrompt,
    describeSettlementPreview,
    renderSettlementDetails,
    renderSettlementScene,
    renderHubSpots,
    renderSettlementSpots
  };
});
