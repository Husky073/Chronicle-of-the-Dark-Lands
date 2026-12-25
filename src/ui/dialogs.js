(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { MAX_STAMINA } = require("../core/state.js");

  const progressUI = Object.fromEntries([
    "progress-button", "progress-dialog", "progress-close", "mode-player", "mode-developer",
    "save-status", "checkpoint-form", "checkpoint-select", "checkpoint-load", "developer-form",
    "progress-reset", "save-notice", "save-notice-message", "save-reload", "save-retry"
  ].map(id => [id, document.getElementById(id)]));

  const EDITABLE_RESOURCES = ["metal", "cargo", "health", "light", "stamina"];
  const PROGRESS_WARNINGS = {
    "save-too-new": "Сохранение создано более новой версией. Обновите игру, чтобы продолжить. Запись этого режима заблокирована.",
    "invalid-save-version": "Версия сохранения некорректна. Запись этого режима заблокирована.",
    "migration-failed": "Не удалось преобразовать сохранение. Запись этого режима заблокирована.",
    "storage-blocked": "Браузер заблокировал сохранения. Прогресс доступен в этой вкладке.",
    "save-unreadable": "Сохранение этого режима повреждено. Начато новое прохождение.",
    "checkpoint-recovered": "Текущее сохранение повреждено. Игра продолжена с последней контрольной точки.",
    "checkpoint-unreadable": "Последняя контрольная точка повреждена. Текущее прохождение загружено.",
    "save-conflict": "Сохранение обновилось в другой вкладке. Изменения пока остаются в этой вкладке.",
    "save-unavailable": "Автосохранение недоступно. Изменения останутся в этой вкладке.",
    "patrol-cargo-required": "Для боя с патрулём нужен металл на руках или переносимый ящик.",
    "invalid-developer-values": "Эти значения несовместимы с текущим прохождением."
  };

  function renderProgressButton(mode) {
    const developer = mode === "developer";
    const button = progressUI["progress-button"];
    button.textContent = developer ? "DEV" : "↺";
    button.classList.toggle("developer", developer);
    button.setAttribute("aria-label", "Прогресс и контрольные точки. Режим " + (developer ? "разработчика" : "игрока"));
  }

  function updateSaveStatus(warning, message = "") {
    const status = progressUI["save-status"];
    status.dataset.warning = Boolean(warning);
    status.textContent = PROGRESS_WARNINGS[warning] || message || "Автосохранение включено. У каждого режима своё прохождение.";
  }

  function renderSaveNotice({ mode, warning, reloadFailed }) {
    const message = PROGRESS_WARNINGS[warning];
    progressUI["save-notice"].hidden = !message;
    progressUI["save-reload"].hidden = warning !== "save-conflict";
    progressUI["save-retry"].hidden = !["storage-blocked", "save-unavailable"].includes(warning);
    const label = mode === "developer" ? "Разработчик" : "Игрок";
    const detail = reloadFailed ? " Не удалось загрузить актуальное прохождение." : "";
    const text = message ? `${label}. ${message}${detail}` : "";
    const status = progressUI["save-notice-message"];
    if (status.textContent !== text) status.textContent = text;
  }

  function bindSaveNotice(reload, retry) {
    progressUI["save-retry"].addEventListener("click", retry);
    progressUI["save-reload"].addEventListener("click", () => {
      if (window.confirm("Загрузить актуальное прохождение? Несохранённые действия в этой вкладке будут потеряны.")) reload();
    });
  }

  function renderProgressDialog({ mode, checkpointLabel, checkpoints, game, healthMin, warning, blocked }) {
    const developer = mode === "developer" && !blocked;
    progressUI["checkpoint-form"].hidden = !developer;
    progressUI["progress-reset"].disabled = blocked;
    progressUI["mode-player"].setAttribute("aria-pressed", mode === "player");
    progressUI["mode-developer"].setAttribute("aria-pressed", mode === "developer");

    const select = progressUI["checkpoint-select"];
    const options = [];
    if (developer && checkpointLabel !== undefined) {
      options.push(new Option(checkpointLabel, "latest"));
    }
    if (developer) {
      for (const [key, label] of Object.entries(checkpoints)) options.push(new Option(label, key));
    }
    select.replaceChildren(...options);
    select.disabled = !options.length;
    progressUI["checkpoint-load"].disabled = !options.length;

    const resources = progressUI["developer-form"];
    resources.hidden = !developer;
    if (developer) {
      for (const field of EDITABLE_RESOURCES) resources.elements.namedItem(field).value = game[field];
      resources.elements.namedItem("light").max = game.maxLight;
      resources.elements.namedItem("health").min = healthMin;
      resources.elements.namedItem("stamina").max = MAX_STAMINA;
      resources.elements.namedItem("metal").max = Math.max(9999, game.metal);
      resources.elements.namedItem("cargo").max = Math.max(9999, game.cargo);
    }
    updateSaveStatus(warning);
  }

  function bindProgressControls({ openMenu, readMode, switchMode, loadCheckpoint, applyValues, restart }) {
    const dialog = progressUI["progress-dialog"];
    progressUI["progress-button"].addEventListener("click", () => {
      openMenu();
      dialog.showModal();
    });
    progressUI["progress-close"].addEventListener("click", () => dialog.close());
    progressUI["mode-player"].addEventListener("click", () => switchMode("player"));
    progressUI["mode-developer"].addEventListener("click", () => switchMode("developer"));
    progressUI["checkpoint-form"].addEventListener("submit", event => {
      event.preventDefault();
      const key = progressUI["checkpoint-select"].value;
      if (!key || readMode() !== "developer") return;
      if (loadCheckpoint(key)) dialog.close();
    });
    progressUI["developer-form"].addEventListener("submit", event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (readMode() !== "developer" || !form.checkValidity()) return;
      const values = Object.fromEntries(EDITABLE_RESOURCES.map(field => [field, form.elements.namedItem(field).valueAsNumber]));
      applyValues(values);
    });
    progressUI["progress-reset"].addEventListener("click", () => {
      if (!window.confirm("Начать заново в текущем режиме? Его прогресс и последняя контрольная точка будут сброшены.")) return;
      restart();
      dialog.close();
    });
  }

  function renderExpeditionDialog(elements, stage, notice) {
    const dialog = elements["expedition-event-dialog"];
    if (!stage) {
      if (dialog.open) dialog.close();
      return;
    }
    if (progressUI["progress-dialog"].open) return;

    const { title, description } = notice;
    dialog.dataset.stage = stage;
    elements["expedition-event-title"].textContent = title;
    elements["expedition-event-description"].textContent = description;
    if (!dialog.open) dialog.showModal();
  }

  function bindExpeditionDialog(elements, { refreshDialog, confirmEvent }) {
    const dialog = elements["expedition-event-dialog"];
    progressUI["progress-dialog"].addEventListener("close", refreshDialog);
    dialog.addEventListener("cancel", event => event.preventDefault());
    dialog.addEventListener("close", refreshDialog);
    dialog.addEventListener("submit", event => {
      event.preventDefault();
      confirmEvent();
    });
  }

  function renderDepartureWarning(elements, game, hub, { lightLow, staminaLow }) {
    const light = lightLow
      ? `<p>Запас света — <strong>${game.light} / ${game.maxLight}</strong>. Фонаря может не хватить на обратный путь.</p>` : "";
    const stamina = staminaLow
      ? `<p>Запас сил — <strong>${game.stamina} / ${MAX_STAMINA}</strong>. Сил может не хватить в бою.</p>` : "";
    if (!light && !stamina) return false;
    elements["departure-warning"].innerHTML = light + stamina;
    const dialog = elements["departure-dialog"];
    const to = hub.to;
    dialog.querySelector('[value="camp"]').textContent = to[0].toUpperCase() + to.slice(1);
    dialog.showModal();
    return true;
  }

  function bindDepartureDialog(elements, { canChooseDeparture, performAction }) {
    elements["departure-dialog"].addEventListener("submit", async event => {
      event.preventDefault();
      const action = event.submitter?.value;
      event.currentTarget.close();
      if (!canChooseDeparture() || (action !== "camp" && action !== "enter")) return;
      if (!await performAction(action)) return;
      const next = action === "camp" ? elements["nav-camp"] : elements["details-body"].querySelector(".action.primary:enabled");
      next?.focus({ preventScroll: true });
    });
  }

  module.exports = {
    renderProgressButton,
    updateSaveStatus,
    renderSaveNotice,
    bindSaveNotice,
    renderProgressDialog,
    bindProgressControls,
    renderExpeditionDialog,
    bindExpeditionDialog,
    renderDepartureWarning,
    bindDepartureDialog
  };
});
