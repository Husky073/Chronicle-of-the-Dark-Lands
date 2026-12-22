(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { resolveQuestHints } = require("../quests/hints.js");

  function renderObjective(element, objective) {
    element.innerHTML = `<small>Цель</small>${objective}`;
  }

  function showQuestTab(elements, journal, tab) {
    journal.tab = tab;
    for (const name of ["current", "completed"]) {
      const selected = name === tab;
      const control = elements[`quests-${name}-tab`];
      control.setAttribute("aria-selected", selected);
      control.tabIndex = selected ? 0 : -1;
      elements[`quests-${name}-panel`].hidden = !selected;
    }
  }

  function findTrackedQuest(quests, journal) {
    return quests.find(quest => !quest.done && quest.id === journal.tracked);
  }

  function renderQuestList(elements, journal, quests) {
    const tracked = findTrackedQuest(quests, journal);
    if (!tracked) journal.tracked = null;

    const current = quests.filter(quest => !quest.done);
    const completed = quests.filter(quest => quest.done);
    elements["quest-list"].innerHTML = current.map(quest => {
      const selected = quest.id === journal.tracked;
      return `<li>
      <button class="quest-select" type="button" data-track-quest="${quest.id}" aria-pressed="${selected}"
        title="${selected ? "Снять подсказку" : "Отметить на карте"}">
        <span class="quest-title">${quest.title}</span><span class="quest-pin-icon" aria-hidden="true"></span>
        <span class="quest-status">${quest.status}</span>
        <span class="quest-text">${quest.text}</span>
      </button>
    </li>`;
    }).join("");
    elements["completed-quest-list"].innerHTML = completed.map(quest => `<li class="done">
    <h3 class="quest-title">${quest.title}</h3><span class="quest-status">${quest.status}</span><p class="quest-text">${quest.text}</p>
  </li>`).join("");
    elements["quests-current-empty"].hidden = current.length > 0;
    elements["quests-completed-empty"].hidden = completed.length > 0;
    showQuestTab(elements, journal, journal.tab);
    return tracked?.target ?? null;
  }

  function bindQuestJournal(elements, { readJournal, readQuests, refreshJournal }) {
    for (const tab of ["current", "completed"]) {
      const control = elements[`quests-${tab}-tab`];
      const other = tab === "current" ? "completed" : "current";
      control.addEventListener("click", () => showQuestTab(elements, readJournal(), tab));
      control.addEventListener("keydown", event => {
        const tabs = { ArrowLeft: other, ArrowRight: other, Home: "current", End: "completed" };
        if (!Object.hasOwn(tabs, event.key)) return;
        event.preventDefault();
        const next = tabs[event.key];
        showQuestTab(elements, readJournal(), next);
        elements[`quests-${next}-tab`].focus();
      });
    }

    elements["journal-panel"].addEventListener("click", event => {
      const control = event.target.closest("button[data-track-quest]");
      if (!control) return;
      const id = control.dataset.trackQuest;
      if (!readQuests().some(quest => quest.id === id && !quest.done)) return;
      const wasFocused = document.activeElement === control;
      const journal = readJournal();
      journal.tracked = journal.tracked === id ? null : id;
      refreshJournal();
      if (wasFocused) elements["quest-list"].querySelector(`[data-track-quest="${id}"]`)?.focus({ preventScroll: true });
    });
  }

  function renderQuestMarkers(elements, game, target, { spots, showVillageExit }) {
    const controls = new Map();
    const describe = element => {
      const { action, value, campSection } = element.dataset;
      const control = { action, value, campSection, disabled: element.disabled, primary: element.classList.contains("primary") };
      controls.set(control, element);
      return control;
    };
    const villageExit = elements["village-region-exit"];
    const pins = [...elements.pins.querySelectorAll("button")].map(describe);
    const actions = [...elements["details-body"].querySelectorAll("button[data-action]")].map(describe);
    if (showVillageExit && !elements["village-spots"].hidden) actions.push(describe(villageExit));

    const { marked, next } = resolveQuestHints(game, elements.scene.dataset.scene, target, {
      pins, spots: [...spots.querySelectorAll("[data-camp-section]")].map(describe), actions
    });
    for (const [control, element] of controls) {
      const marker = element === villageExit ? villageExit.lastElementChild : element;
      const hasTarget = marked.includes(control);
      marker.toggleAttribute("data-quest-target", hasTarget);
      marker.toggleAttribute("data-next-step", control === next);
      if (hasTarget) element.setAttribute("aria-describedby", "quest-marker-label");
      else element.removeAttribute("aria-describedby");
    }
  }

  module.exports = { renderObjective, findTrackedQuest, renderQuestList, bindQuestJournal, renderQuestMarkers };
});
