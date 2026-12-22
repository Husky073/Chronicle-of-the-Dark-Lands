"use strict";

function describeBattle(game, route, { retreat, guardDetour }) {
  const { battle } = game;
  const patrol = Boolean(battle.crossing);
  const guarding = battle.intent === "guard";
  const amplified = isAmuletStrike(game);
  const strike = damageToEnemy(battle, STRIKE_DAMAGE, amplified);
  const amuletStatus = amplified ? "Следующий удар мечом ×2" : battle.swordStrikes === 0 ? "Сработает на втором ударе" : "Уже сработал в этом бою";
  const flare = damageToEnemy(battle, FLARE_DAMAGE);
  return {
    label: "Пошаговый бой",
    title: "Ваш ход",
    text: guarding
      ? "Противник тратит ход на защиту. Кнопки показывают урон с её учётом."
      : "Если противник выживет, он ударит в ответ. Вспышка фонаря сорвёт атаку.",
    rows: [
      ["Запас сил", `${game.stamina} / ${MAX_STAMINA}`],
      ...(game.amulet === "equipped" ? [["Амулет", amuletStatus, amplified ? "good" : ""]] : []),
      ["До выхода", lightAmount(route.light), game.light < route.light ? "danger" : ""]
    ],
    buttons: [
      button(amplified ? "Ударить с амулетом" : "Ударить", "strike", {
        detail: `Урон ${strike} · Силы −${STRIKE_STAMINA}`, primary: true, disabled: game.stamina < STRIKE_STAMINA
      }),
      button("Ослепить фонарём", "flare", {
        detail: `Урон ${flare} · Силы −${FLARE_STAMINA}`, disabled: game.stamina < FLARE_STAMINA
      }),
      button("Перевести дух", "recoverStamina", {
        detail: game.stamina === MAX_STAMINA ? "Полный запас" : `Силы +${Math.min(REST_STAMINA, MAX_STAMINA - game.stamina)}`,
        disabled: game.stamina === MAX_STAMINA
      }),
      battle.roadGuards ? button("Обойти стражу", "withdraw", {
        detail: `Свет −${guardDetour.light}`, disabled: !guardDetour.allowed
      }) : button("Отступить", "withdraw", {
        detail: patrol ? "На Просеку" : retreat ? `Свет −${retreat.light}` : "",
        disabled: !patrol && (!retreat || game.light < retreat.light)
      })
    ]
  };
}

function renderCombatEncounter(encounter, battle) {
  const intent = battle && ENEMY_INTENTS[battle.intent];
  encounter.hidden = !battle;
  encounter.innerHTML = battle ? `<span class="enemy-glyph" aria-hidden="true">⚔︎</span>
    <h2>${battle.name}</h2>
    <div class="health-track" aria-hidden="true"><span style="width:${battle.health / ENEMY_HEALTH * 100}%"></span></div>
    <small>Здоровье противника ${battle.health} / ${ENEMY_HEALTH}</small>
    <div class="enemy-intent ${battle.intent}">
      <span class="intent-label">Намерение противника</span>
      <span class="intent-title">${intent.title}</span>
      <span class="intent-detail">${intent.detail}</span>
    </div>` : "";
}

function combatAnnouncement(game) {
  const intent = game.battle && ENEMY_INTENTS[game.battle.intent];
  const intentDetail = isQuarryBattle(game) && game.battle.intent === "attack"
    ? `Удар на ${ENEMY_DAMAGE} урона по отмеченным клеткам` : intent?.detail;
  return intent ? `Намерение противника — ${intent.title.toLowerCase()}. ${intentDetail}.` : "";
}

function quarryPosition(hex) {
  return `--x:${hex.x / QUARRY_ART_WIDTH * 100}%;--y:${hex.y / QUARRY_ART_HEIGHT * 100}%`;
}

function quarryHexStyle(hex) {
  const points = hex.points.map(([x, y]) => [(x - hex.left) / hex.width * 100, (y - hex.top) / hex.height * 100]);
  const polygon = coords => coords.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(", ");
  const inset = points.map(([x, y]) => [50 + (x - 50) * .96, 50 + (y - 50) * .94]);
  return `--x:${hex.left / QUARRY_ART_WIDTH * 100}%;--y:${hex.top / QUARRY_ART_HEIGHT * 100}%;
    --width:${hex.width / QUARRY_ART_WIDTH * 100}%;--height:${hex.height / QUARRY_ART_HEIGHT * 100}%;
    --shape:polygon(${polygon(points)});
    --outline:polygon(evenodd,${polygon([...points, points[0], inset[0], ...inset.slice(1).reverse(), inset[0]])})`;
}

function quarryMeter(resource, label, current, max) {
  return `<div class="quarry-meter" data-meter="${resource}" role="meter"
    aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${current}">
    <span>${label}</span><span>${current} / ${max}</span>
    <span class="quarry-meter-track" aria-hidden="true"><i style="--fill:${current / max * 100}%"></i></span>
  </div>`;
}

function quarryAction(label, action, art, detail, disabled) {
  return `<button class="quarry-action quarry-frame" type="button" data-action="${action}" data-value=""
    title="${detail}"${disabled ? " disabled" : ""}>
    <span class="quarry-art" data-art="${art}" aria-hidden="true"></span>
    <span>${label}<span class="sr-only">. ${detail}</span></span>
  </button>`;
}

function renderQuarryCombat(elements, game, { retreat, guardDetour, oilAction }) {
  const { battle } = game;
  const hero = QUARRY_HEX_BY_ID.get(battle.heroHex);
  const guard = QUARRY_HEX_BY_ID.get(battle.enemyHex);
  const threat = quarryThreat(battle);
  const steps = quarryNeighbors(hero.id).filter(id => id !== guard.id);
  const canStrike = quarryAdjacent(hero, guard);
  const flareInRange = quarryLine(hero.id, guard.id, QUARRY_ATTACK_RANGE).includes(guard.id);
  const grid = elements["quarry-hexes"];
  grid.innerHTML = QUARRY_HEXES.map(hex => {
    const dangerous = threat.includes(hex.id);
    const canStep = steps.includes(hex.id);
    const tile = hex.id === hero.id ? "hero" : hex.id === guard.id ? "guard" : "";
    const label = `${QUARRY_LEVEL_NAMES[hex.level]}, клетка ${hex.col + 1}, ${hex.row + 1}${canStep ? dangerous ? ". Шаг в зону удара" : ". Доступный шаг" : ""}`;
    return `<button type="button" class="quarry-hex" style="${quarryHexStyle(hex)}"
      data-action="quarryStep" data-value="${hex.id}" data-terrain="${hex.level}" data-tile="${tile}" data-threat="${dangerous}" data-step="${canStep}"
      aria-label="${label}"${canStep ? "" : " disabled"}><span aria-hidden="true"></span></button>`;
  }).join("");

  const flipped = hero.x > guard.x;
  for (const [key, hex] of [["hero", hero], ["guard", guard]]) {
    const figure = elements[`quarry-${key}`];
    figure.style.cssText = `${quarryPosition(hex)};--figure-height:${10 + hex.y / QUARRY_ART_HEIGHT * 10}%;`;
    figure.dataset.flipped = flipped;
    figure.style.zIndex = Math.round(hex.y) + 4;
  }
  elements["quarry-hero-ring"].style.cssText = `${quarryPosition(hero)};
    --ring-width:${hero.width / QUARRY_ART_WIDTH * 65}%;--ring-height:${hero.height / QUARRY_ART_HEIGHT * 53}%`;
  elements["quarry-swing"].hidden = threat.length < 2;
  if (threat.length >= 2) {
    const arrow = QUARRY_HEX_BY_ID.get(threat[1]);
    const previous = QUARRY_HEX_BY_ID.get(threat[0]);
    const angle = Math.atan2(arrow.y - previous.y, arrow.x - previous.x) * 180 / Math.PI;
    elements["quarry-swing"].style.cssText = `${quarryPosition(arrow)};--angle:${angle}deg`;
  }

  const amplified = isAmuletStrike(game);
  const rest = Math.min(REST_STAMINA, MAX_STAMINA - game.stamina);
  const leaveText = battle.roadGuards ? `Обойти стражу · −${guardDetour.light} свет` : retreat
    ? `Отступить · −${retreat.light} свет` : "Отступить";
  const canLeave = battle.roadGuards ? guardDetour.allowed : retreat && game.light >= retreat.light;
  const enemyIntent = ENEMY_INTENTS[battle.intent].title;
  elements["quarry-order-list"].innerHTML = `
    <li class="quarry-order-card quarry-frame" aria-current="step" title="Герой · Ваш ход">
      <span class="quarry-art" data-art="hero" aria-hidden="true"></span>
      <span class="sr-only">Герой. Ваш ход</span>
    </li>
    <li class="quarry-order-card quarry-frame" title="${battle.name} · ${enemyIntent} · ХП ${battle.health} / ${ENEMY_HEALTH}">
      <span class="quarry-art" data-art="guard" aria-hidden="true"></span>
      <span class="quarry-enemy-health" aria-hidden="true"><i style="--fill:${battle.health / ENEMY_HEALTH * 100}%"></i></span>
      <span class="sr-only">${battle.name}. ${enemyIntent}. ХП ${battle.health} / ${ENEMY_HEALTH}</span>
    </li>`;
  elements["quarry-meters"].innerHTML = `
    ${quarryMeter("health", "ХП", game.health, MAX_HEALTH)}
    ${quarryMeter("stamina", "Запас сил", game.stamina, MAX_STAMINA)}`;
  elements["quarry-actions"].innerHTML = `
    ${quarryAction("Удар", "strike", "strike", canStrike ?
      `Урон ${damageToEnemy(battle, STRIKE_DAMAGE, amplified)} · Силы −${STRIKE_STAMINA}` : "Подойдите вплотную", !canStrike || game.stamina < STRIKE_STAMINA)}
    ${quarryAction("Вспышка", "flare", "flare", flareInRange ?
      `Урон ${damageToEnemy(battle, FLARE_DAMAGE)} · Силы −${FLARE_STAMINA}` : "Нужна прямая видимость в пределах 3 клеток",
      !flareInRange || game.stamina < FLARE_STAMINA)}
    ${quarryAction("Перевести дух", "recoverStamina", "rest", rest ? `Силы +${rest}` : "Полный запас", !rest)}`;
  const status = elements["quarry-status"];
  status.innerHTML = `
    <p class="quarry-intent" data-intent="${battle.intent}">${enemyIntent}</p>
    <p class="quarry-result"></p>
    <div class="quarry-secondary">
      <button type="button" data-action="withdraw" data-value=""${canLeave ? "" : " disabled"}>${leaveText}</button>
      ${oilAction}
    </div>`;
  status.querySelector(".quarry-result").textContent = game.lastResult;
}

let quarryAnimationPlaying = false;

function quarryFigureMotion(figure, x, y, duration, delay = 0) {
  const poses = figure.animate([
    { objectPosition: "0% 50%", offset: 0, easing: "steps(1, end)" },
    { objectPosition: "50% 50%", offset: .24, easing: "steps(1, end)" },
    { objectPosition: "100% 50%", offset: .52, easing: "steps(1, end)" },
    { objectPosition: "50% 50%", offset: .77, easing: "steps(1, end)" },
    { objectPosition: "0% 50%", offset: 1 }
  ], { duration, delay });
  const movement = figure.animate([
    { translate: "0px 0px", offset: 0 },
    { translate: `${-x * .24}px ${-y * .24}px`, offset: .24 },
    { translate: `${x}px ${y}px`, offset: .52 },
    { translate: "0px 0px", offset: 1 }
  ], { duration, delay });
  return [poses.finished, movement.finished];
}

async function playQuarryStrike(elements, parry) {
  const hero = elements["quarry-hero"];
  const guard = elements["quarry-guard"];
  if (!hero.naturalWidth || !guard.naturalWidth || typeof hero.animate !== "function" ||
      document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const heroRect = hero.getBoundingClientRect();
  const guardRect = guard.getBoundingClientRect();
  const x = guardRect.left + guardRect.width * .5 - heroRect.left - heroRect.width * .5;
  const y = guardRect.top + guardRect.height * .9 - heroRect.top - heroRect.height * .9;
  const distance = Math.hypot(x, y);
  const reach = distance ? Math.min(.23, 28 / distance) : 0;
  const screen = elements["quarry-combat"];
  quarryAnimationPlaying = true;
  screen.setAttribute("aria-busy", "true");
  try {
    const motion = quarryFigureMotion(hero, x * reach, y * reach, 550);
    if (parry) motion.push(...quarryFigureMotion(guard, x * reach * .36, y * reach * .36, 405, 95));
    await Promise.allSettled(motion);
  } finally {
    quarryAnimationPlaying = false;
    screen.removeAttribute("aria-busy");
  }
}
