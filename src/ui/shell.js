(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { MAX_HEALTH, MAX_STAMINA } = require("../core/state.js");

  const elements = Object.fromEntries([
    "hud", "scene-title", "objective", "scene", "scene-content", "hero-panel", "map-plot", "routes", "pins",
    "scene-tag", "legend", "details", "details-body", "announcement", "encounter",
    "quarry-combat", "quarry-title", "quarry-hexes", "quarry-hero", "quarry-guard", "quarry-hero-ring", "quarry-swing", "quarry-actions",
    "quarry-order-list", "quarry-meters", "quarry-status",
    "camp-spots", "village-spots", "settlement-spots", "village-region-exit", "village-region-name",
    "regional-world-map", "departure-dialog", "departure-warning",
    "expedition-event-dialog", "expedition-event-title", "expedition-event-description",
    "nav-camp", "nav-hero", "map-world", "map-location", "fullscreen-button",
    "journal-panel", "quest-list", "completed-quest-list",
    "quests-current-tab", "quests-current-panel", "quests-current-empty",
    "quests-completed-tab", "quests-completed-panel", "quests-completed-empty"
  ].map(id => [id, document.getElementById(id)]));

  function renderNavigation(elements, game, hub, { heroOpen, worldMapOpen }, canReturn) {
    const inPrologue = game.view === "prologue";
    const inRegion = game.view === "region";
    const camp = elements["nav-camp"];
    camp.disabled = inPrologue || (inRegion && !canReturn);
    camp.title = inPrologue ? "Откроется после пролога" : camp.disabled ? "Вернитесь к выходу из региона" : hub.title;
    camp.firstElementChild.className = `nav-icon nav-icon-${hub.id}`;
    camp.lastElementChild.textContent = hub.title;
    const world = elements["map-world"];
    world.disabled = inPrologue;
    world.title = inPrologue ? "Откроется после пролога" : "Карта мира";

    camp.setAttribute("aria-pressed", !heroOpen && !worldMapOpen && game.view === "camp");
    elements["nav-hero"].setAttribute("aria-pressed", heroOpen);
    world.setAttribute("aria-pressed", !heroOpen && worldMapOpen);
    elements["map-location"].setAttribute("aria-pressed", !heroOpen && !worldMapOpen && game.view !== "camp");
  }

  function renderHud(hud, game, { lightLow, carried }) {
    const resources = [
      { id: "light", label: "Свет", value: game.light, max: game.maxLight, low: lightLow },
      { id: "health", label: "Здоровье", value: game.health, max: MAX_HEALTH },
      { id: "stamina", label: "Запас сил", value: game.stamina, max: MAX_STAMINA },
      { id: "metal", label: "Металл", value: game.metal, carried: carried }
    ];
    hud.innerHTML = resources.map(({ id, label, value, max, low, carried }) => `
    <div class="stat${low ? " low" : ""}" data-resource="${id}">
      <span class="stat-icon"><img src="assets/resources/${id}.png" alt="" width="96" height="96"></span>
      <div class="stat-reading">
        <span class="stat-label">${label}</span>
        <span class="stat-value"><strong>${value}</strong>${max !== undefined ? ` <small>/ ${max}</small>` : ""}</span>
        ${max !== undefined ? `<span class="stat-meter" style="--fill:${value / max * 100}%" aria-hidden="true"></span>`
            : carried ? `<small class="stat-carried"><span aria-hidden="true">(+${carried})</span><span class="sr-only">На руках: ${carried}</span></small>` : ""}
      </div>
    </div>`).join("");
  }

  function bindActionControls(elements, { performAction, readGame, pendingEvent, warnBeforeDeparture }) {
    document.addEventListener("click", async event => {
      const target = event.target.closest("button[data-action]");
      if (!target || target.disabled) return;
      const { action, value } = target.dataset;
      if (action === "enter" && readGame().view === "location-map" && warnBeforeDeparture()) return;
      const wasFocused = document.activeElement === target;
      const choosingRoute = action === "select" && elements.details.contains(target);
      const quarryWasOpen = !elements["quarry-combat"].hidden;
      const leavingSettlement = readGame().view === "settlement" && action === "locationMap";
      if (!await performAction(action, value)) return;
      if (wasFocused && action === "visitSettlement" && readGame().view === "settlement") {
        elements["settlement-spots"].querySelector("button")?.focus({ preventScroll: true });
        return;
      }
      if (wasFocused && leavingSettlement && readGame().view === "location-map") {
        elements.pins.querySelector('[data-action="visitSettlement"][aria-pressed="true"]')?.focus({ preventScroll: true });
        return;
      }
      if (quarryWasOpen !== !elements["quarry-combat"].hidden || (wasFocused && quarryWasOpen)) {
        const quarry = elements["quarry-combat"];
        const next = quarry.hidden ? elements.details.querySelector(".action:enabled") ?? elements.details
          : quarry.querySelector(`button[data-action="${action}"][data-value="${value ?? ""}"]:enabled`)
            ?? quarry.querySelector('[data-step="true"][data-threat="false"]') ?? elements["quarry-title"];
        next.focus({ preventScroll: true });
        return;
      }
      if (wasFocused && (target === elements["village-region-exit"] || target === elements["regional-world-map"])) {
        elements[action === "worldMap" ? "map-world" : "map-location"].focus({ preventScroll: true });
        return;
      }
      if (wasFocused && !target.isConnected && !pendingEvent()) {
        const buttons = [...document.querySelectorAll("button[data-action]:enabled:not([hidden])")];
        const equivalent = buttons.find(button => button.dataset.action === action && button.dataset.value === value);
        const primary = elements.details.querySelector(".action.primary:enabled");
        const nextControl = (choosingRoute ? primary : equivalent) ?? primary ?? equivalent
          ?? buttons.find(button => button.dataset.action === "select" && button.dataset.value === readGame().selected);
        nextControl?.focus({ preventScroll: true });
      }
    });
  }

  function bindFullscreenControl(elements) {
    const fullscreenButton = elements["fullscreen-button"];
    fullscreenButton.hidden = !document.fullscreenEnabled;
    fullscreenButton.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        elements.announcement.textContent = "Браузер не разрешил переключить полноэкранный режим.";
      }
    });
    document.addEventListener("fullscreenchange", () => {
      const active = Boolean(document.fullscreenElement);
      fullscreenButton.setAttribute("aria-pressed", active);
      fullscreenButton.title = active ? "В оконный режим" : "На весь экран";
    });
  }

  module.exports = { elements, renderNavigation, renderHud, bindActionControls, bindFullscreenControl };
});
