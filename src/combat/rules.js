(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { QUARRY_HEX_BY_ID, quarryAdjacent, quarryNeighbors, quarryLine } = require("./quarry-board.js");
  const { MAX_STAMINA } = require("../core/state.js");

  const STRIKE_STAMINA = 1;
  const AMULET_SKILL = "В каждом бою второй удар мечом наносит двойной урон. Вспышка и отдых в счёт не идут.";
  const FLARE_STAMINA = 2;
  const REST_STAMINA = 2;
  const ENEMY_HEALTH = 8;
  const ENEMY_DAMAGE = 4;
  const STRIKE_DAMAGE = 3;
  const FLARE_DAMAGE = 4;
  const STRIKE_RANGE = 1;
  const FLARE_RANGE = 3;
  const QUARRY_ENEMY_ATTACK_RANGE = 3;
  const GUARD_REDUCTION = 2;
  const ENEMY_INTENTS = {
    attack: { title: "Готовит удар", detail: `Нанесёт ${ENEMY_DAMAGE} урона` },
    guard: { title: "Защищается", detail: `Получит на ${GUARD_REDUCTION} урона меньше` }
  };

  function isAmuletStrike(game) {
    return game.amulet === "equipped" && game.battle.swordStrikes === 1;
  }

  function damageToEnemy(battle, baseDamage, doubled = false) {
    const damage = battle.intent === "guard" ? baseDamage - GUARD_REDUCTION : baseDamage;
    return doubled ? damage * 2 : damage;
  }

  function quarryEnemyStep(battle) {
    const { heroHex, enemyHex } = battle;
    const hero = QUARRY_HEX_BY_ID.get(heroHex);
    const queue = [{ id: enemyHex, first: enemyHex }];
    const visited = new Set([enemyHex]);
    for (const { id, first } of queue) {
      if (quarryAdjacent(QUARRY_HEX_BY_ID.get(id), hero)) return first;
      for (const next of quarryNeighbors(id)) {
        if (visited.has(next)) continue;
        visited.add(next);
        queue.push({ id: next, first: id === enemyHex ? next : first });
      }
    }
    return enemyHex;
  }

  function quarryThreat(battle) {
    return battle.intent === "attack" ? quarryLine(battle.enemyHex, battle.heroHex, QUARRY_ENEMY_ATTACK_RANGE) : [];
  }

  function quarryStepTargets(battle) {
    return quarryNeighbors(battle.heroHex).filter(id => id !== battle.enemyHex);
  }

  function combatActionStatus(game, action, destination) {
    const { battle } = game;
    if (!battle) return null;
    const quarry = isQuarryBattle(game);
    if (action === "step") return { allowed: quarry && quarryStepTargets(battle).includes(destination) };
    if (action === "skip") return { allowed: quarry };
    if (action === "rest") {
      const recovered = Math.min(REST_STAMINA, MAX_STAMINA - game.stamina);
      return { allowed: recovered > 0, recovered };
    }
    if (action !== "strike" && action !== "flare") return null;

    const strike = action === "strike";
    const range = quarry ? (strike ? STRIKE_RANGE : FLARE_RANGE) : null;
    const inRange = range === null || quarryLine(battle.heroHex, battle.enemyHex, range).includes(battle.enemyHex);
    const cost = strike ? STRIKE_STAMINA : FLARE_STAMINA;
    const amplified = strike && isAmuletStrike(game);
    const damage = damageToEnemy(battle, strike ? STRIKE_DAMAGE : FLARE_DAMAGE, amplified);
    return { allowed: inRange && game.stamina >= cost, range, inRange, cost, amplified, damage };
  }

  function resolveCombatTurn(game, action, destination) {
    const status = combatActionStatus(game, action, destination);
    if (!status?.allowed) return;
    const battle = game.battle;
    const quarry = isQuarryBattle(game);
    const threatened = quarry ? quarryThreat(battle) : [];
    const guarding = battle.intent === "guard";
    let result;

    if (action === "step") {
      battle.heroHex = destination;
      result = "Вы сделали шаг.";
    } else if (action === "skip") {
      result = "Вы пропустили ход.";
    } else if (action === "rest") {
      game.stamina += status.recovered;
      result = `Вы перевели дух. Силы +${status.recovered}.`;
    } else {
      const { cost, amplified, damage } = status;
      game.stamina -= cost;
      if (action === "strike") battle.swordStrikes += 1;
      const amuletResult = amplified ? `Амулет удвоил урон до ${damage}. ` : "";
      battle.health = Math.max(0, battle.health - damage);
      if (battle.health === 0) return { outcome: "victory", amuletResult };
      result = amplified ? amuletResult.trimEnd() : `Урон противнику — ${damage}.`;
    }

    let response;
    if (guarding) {
      const next = quarry ? quarryEnemyStep(battle) : null;
      if (quarry && next !== battle.enemyHex) {
        battle.enemyHex = next;
        response = "Противник приблизился.";
      } else response = "Противник остался в защите.";
    } else if (action === "flare") {
      response = "Вспышка сорвала атаку противника.";
    } else if (quarry && !threatened.includes(battle.heroHex)) {
      response = "Удар стража прошёл мимо.";
    } else {
      game.health = Math.max(0, game.health - ENEMY_DAMAGE);
      if (!game.health) return { outcome: "defeat" };
      response = `Ответный удар отнял ${ENEMY_DAMAGE} здоровья.`;
    }
    battle.intent = guarding ? "attack" : "guard";
    return { outcome: "continue", message: result + " " + response };
  }

  function isQuarryBattle(game) {
    return game.view === "region" && game.region === "quarry" && Boolean(game.battle);
  }

  module.exports = {
    STRIKE_STAMINA,
    AMULET_SKILL,
    FLARE_STAMINA,
    REST_STAMINA,
    ENEMY_HEALTH,
    ENEMY_DAMAGE,
    STRIKE_DAMAGE,
    FLARE_DAMAGE,
    ENEMY_INTENTS,
    quarryThreat,
    quarryStepTargets,
    combatActionStatus,
    resolveCombatTurn,
    isQuarryBattle
  };
});
