"use strict";

function renderObjective(element, game, hub, { lookingForRope, carryingCrate }) {
  let campObjective = "Добудьте металл для линзы";
  if (game.hookCrafted) campObjective = "Подготовьтесь к следующей вылазке";
  else if (game.storedRope) campObjective = "Соберите крюк из троса";
  else if (lookingForRope) campObjective = "Отправляйтесь в Седой карьер";
  else if (game.recovered) campObjective = game.metal >= UPGRADE_COST ? `Установите линзу ${hub.at}` : "Соберите металл для линзы";

  let regionObjective = "Соберите металл или победите в бою";
  if (carryingCrate) regionObjective = `Донесите ящик до ${hub.genitive}`;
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
  element.innerHTML = `<small>Цель</small>${game.battle ? "Победите или отступите" : objectives[game.view]}`;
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
