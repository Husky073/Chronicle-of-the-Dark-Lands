(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const {
    AMULET_SKILL, STRIKE_DAMAGE, STRIKE_STAMINA, REST_STAMINA, FLARE_DAMAGE, FLARE_STAMINA
  } = require("../combat/rules.js");
  const { MAX_HEALTH, MAX_STAMINA } = require("../core/state.js");
  const { AMULET_NAME } = require("../expedition/loot.js");
  const { EQUIPMENT } = require("../settlements/services.js");
  const { button, statusRow } = require("./components.js");

  function renderEquipmentOptions(game, hub) {
    if (!game.hookCrafted) return "";
    if (game.view !== "camp") return `<p class="description">Сменить инструмент можно ${hub.at}.</p>`;
    const choices = Object.entries(EQUIPMENT).map(([value, item]) =>
      button(item.name, "equip", { detail: item.detail, value, pressed: game.equipment === value })
    ).join("");
    return `<div class="equipment-options" role="group" aria-label="Выбор снаряжения">${choices}</div>`;
  }

  function describeHeroSlots(game, hub, lensInstalled) {
    const tool = EQUIPMENT[game.equipment];
    return {
      head: { label: "Голова", icon: "hood" },
      amulet: {
        label: "Амулет", icon: "amulet", item: game.amulet === "equipped" ? AMULET_NAME : undefined,
        shortItem: game.amulet === "equipped" ? "Второго удара" : undefined,
        text: game.amulet === "carried" ? `Донесите амулет до ${hub.genitive}, чтобы экипировать его.`
          : game.amulet ? AMULET_SKILL : "Артефакт можно найти на Нижнем складе Седого карьера."
      },
      armor: { label: "Броня", icon: "armor" },
      light: {
        label: "Фонарь", item: lensInstalled ? "С линзой" : "Обычный", icon: "lantern",
        rows: [["Запас света", `${game.light} / ${game.maxLight}`]]
      },
      weapon: {
        label: "Оружие", item: "Меч", icon: "sword",
        rows: [["Урон мечом", STRIKE_DAMAGE], ["Расход сил за удар", STRIKE_STAMINA]]
      },
      tool: {
        label: "Инструмент", item: tool?.name, icon: tool ? game.equipment : "tool",
        text: tool?.detail
      }
    };
  }

  function describeHeroSkills(game) {
    const amuletEquipped = game.amulet === "equipped";
    return {
      "second-strike": {
        label: "Пассивное умение", item: "Второй удар", empty: !amuletEquipped,
        text: AMULET_SKILL,
        rows: [[amuletEquipped ? "Источник" : "Требуется", AMULET_NAME, amuletEquipped ? "good" : ""]]
      },
      "empty-passive": {
        label: "Пассивное умение", item: "Свободный слот", empty: true,
        text: "В этом слоте нет пассивного умения."
      },
      strike: {
        label: "Активное умение", item: "Удар мечом",
        rows: [["Базовый урон", STRIKE_DAMAGE], ["Расход сил", STRIKE_STAMINA]]
      },
      "recover-stamina": {
        label: "Активное умение", item: "Перевести дух",
        text: "Даёт противнику сделать ход.",
        rows: [["Восстановление сил", `До ${REST_STAMINA}`]]
      },
      flare: {
        label: "Активное умение", item: "Вспышка фонаря",
        text: "Срывает подготовленный удар противника.",
        rows: [["Базовый урон", FLARE_DAMAGE], ["Расход сил", FLARE_STAMINA]]
      }
    };
  }

  function renderHeroSkills(game, selectedSlot) {
    const skills = describeHeroSkills(game);
    const groups = [
      { label: "Пассивные умения", slots: ["second-strike", "empty-passive"] },
      { label: "Активные умения", slots: ["strike", "recover-stamina", "flare"] }
    ];
    return `<div class="hero-skills" role="group" aria-label="Умения героя">
    ${groups.map(({ label, slots }) => `<section class="hero-skill-group" aria-label="${label}">
      <h3>${label}</h3>
      <div class="hero-skill-list">
        ${slots.map(id => {
            const { item, empty } = skills[id];
            return `<button type="button" class="hero-card hero-skill${empty ? " empty" : ""}" data-slot="${id}"
            aria-label="${item}" title="${item}" aria-pressed="${id === selectedSlot}" aria-controls="details-body">
            <img src="assets/hero/skills/${id}.webp" alt="" width="128" height="128">
          </button>`;
          }).join("")}
      </div>
    </section>`).join("")}
  </div>`;
  }

  function renderHero(game, { hub, lensInstalled, selectedSlot }) {
    const stats = [
      { id: "health", label: "Здоровье", value: game.health, max: MAX_HEALTH, icon: "assets/resources/health.png" },
      { id: "stamina", label: "Запас сил", value: game.stamina, max: MAX_STAMINA, icon: "assets/resources/stamina.png" },
      { id: "damage", label: "Урон мечом", value: STRIKE_DAMAGE, icon: "assets/hero/damage.webp" }
    ];
    return `<div class="hero-sheet">
    <div class="hero-loadout">
      <div class="hero-figure">
        <img class="hero-portrait" src="assets/hero-traveler.png" alt="Путник в походном плаще" width="1024" height="1536">
      </div>
      ${Object.entries(describeHeroSlots(game, hub, lensInstalled)).map(([slot, { label, item, shortItem, icon }]) => `
        <button class="hero-card hero-slot${item ? "" : " empty"}" type="button" data-slot="${slot}"
          aria-pressed="${slot === selectedSlot}" aria-controls="details-body">
          <img class="hero-slot-art" src="assets/hero/${icon}.webp" alt="" width="192" height="192">
          <span class="hero-slot-label"><span>${label}</span><strong>${shortItem ?? item ?? "Пусто"}</strong></span>
        </button>`).join("")}
    </div>
    <div class="hero-stats" role="group" aria-label="Характеристики героя">
      ${stats.map(({ id, label, value, max, icon }) => `<div class="hero-card hero-stat" data-stat="${id}">
        <img class="hero-stat-icon" src="${icon}" alt="" width="48" height="48">
        <span class="hero-stat-label">${label}</span>
        <strong class="hero-stat-value">${max === undefined ? value : `${value} / ${max}`}</strong>
        ${max === undefined ? "" : `<span class="stat-meter" style="--fill:${value / max * 100}%" aria-hidden="true"></span>`}
      </div>`).join("")}
    </div>
    ${renderHeroSkills(game, selectedSlot)}
  </div>`;
  }

  function renderHeroDetails(game, { hub, lensInstalled, selectedSlot, regionName }) {
    const slot = describeHeroSlots(game, hub, lensInstalled)[selectedSlot] ?? describeHeroSkills(game)[selectedSlot];
    const village = hub.id === "village";
    const footer = game.view === "camp"
      ? `<div class="camp-footer">${button(village ? regionName : "На карту", village ? "locationMap" : "worldMap", { primary: true })}</div>` : "";
    if (!slot) return `<p class="description">Выберите слот экипировки или умение.</p>${footer}`;
    const canEquipAmulet = selectedSlot === "amulet" && game.view === "camp" && game.amulet === "stored";
    const options = selectedSlot === "tool" ? renderEquipmentOptions(game, hub) : "";
    const title = slot.item ?? (canEquipAmulet ? AMULET_NAME : "Пусто");
    const text = options && game.view === "camp" ? "" : slot.text ?? (slot.rows ? "" : "В этом слоте нет экипированного предмета.");
    return `<section aria-labelledby="hero-slot-title">
    <header class="details-heading">
      <div class="kicker">${slot.label}</div>
      <div class="details-title"><h3 id="hero-slot-title">${title}</h3></div>
    </header>
    ${text ? `<p class="description">${text}</p>` : ""}
    ${slot.rows ? `<ul class="status-list">${slot.rows.map(statusRow).join("")}</ul>` : ""}
    ${options ? `<div class="hero-equipment-options">${options}</div>` : ""}
    ${canEquipAmulet ? `<div class="hero-equipment-options">${button("Экипировать", "equipAmulet", { primary: true })}</div>` : ""}
  </section>${footer}`;
  }

  function bindHeroControls(elements, { isOpen, setOpen, toggleSlot, refreshDetails }) {
    elements["nav-hero"].addEventListener("click", () => setOpen(!isOpen()));

    elements["hero-panel"].addEventListener("click", event => {
      const control = event.target.closest("button[data-slot]");
      if (!control) return;
      const { slot } = control.dataset;
      const selectedSlot = toggleSlot(slot);
      for (const button of elements["hero-panel"].querySelectorAll("button[data-slot]")) {
        button.setAttribute("aria-pressed", button.dataset.slot === selectedSlot);
      }
      refreshDetails();
      elements["details-body"].scrollTop = 0;
    });

    elements.scene.closest(".playfield").addEventListener("keydown", event => {
      if (isOpen() && event.key === "Escape") setOpen(false);
    });
  }

  module.exports = { renderEquipmentOptions, renderHero, renderHeroDetails, bindHeroControls };
});
