"use strict";

const MAX_HEALTH = 8;
const MAX_STAMINA = 6;
const STRIKE_STAMINA = 1;
const FLARE_STAMINA = 2;
const REST_STAMINA = 2;
const ENEMY_HEALTH = 8;
const ENEMY_DAMAGE = 4;
const STRIKE_DAMAGE = 3;
const FLARE_DAMAGE = 4;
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

function resolveCombatTurn(game, action, destination) {
  const battle = game.battle;
  if (!battle) return;
  const quarry = isQuarryBattle(game);
  const moving = action === "step";
  const skipping = action === "skip";
  if (skipping && !quarry) return;
  if (moving && (!quarry || destination === battle.enemyHex || !quarryNeighbors(battle.heroHex).includes(destination))) return;
  if (quarry && action === "strike" &&
      !quarryAdjacent(QUARRY_HEX_BY_ID.get(battle.heroHex), QUARRY_HEX_BY_ID.get(battle.enemyHex))) return;
  if (quarry && action === "flare" && !quarryLine(battle.heroHex, battle.enemyHex, QUARRY_ATTACK_RANGE).includes(battle.enemyHex)) return;
  const threatened = quarry ? quarryThreat(battle) : [];
  const guarding = battle.intent === "guard";
  const resting = action === "rest";
  const flare = action === "flare";
  let result;

  if (moving) {
    battle.heroHex = destination;
    result = "Вы сделали шаг.";
  } else if (skipping) {
    result = "Вы пропустили ход.";
  } else if (resting) {
    const recovered = Math.min(REST_STAMINA, MAX_STAMINA - game.stamina);
    if (!recovered) return;
    game.stamina += recovered;
    result = `Вы перевели дух. Силы +${recovered}.`;
  } else {
    const cost = flare ? FLARE_STAMINA : STRIKE_STAMINA;
    if (game.stamina < cost) return;
    game.stamina -= cost;
    const amplified = !flare && isAmuletStrike(game);
    const damage = damageToEnemy(battle, flare ? FLARE_DAMAGE : STRIKE_DAMAGE, amplified);
    if (!flare) battle.swordStrikes += 1;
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
  } else if (flare) {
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
