"use strict";

const UPGRADE_COST = 2;
const BRIDGE_COST = 4;
const EQUIPMENT = {
  hook: { name: "Крюк", detail: "Короткий спуск из штольни за 1 свет" },
  oil: { name: "Маслёнка", detail: "+2 света один раз за вылазку" }
};

function hasLens(game) {
  return game.maxLight === UPGRADED_LIGHT;
}

function needsHubRest(game) {
  return game.health < MAX_HEALTH || game.light < game.maxLight || game.stamina < MAX_STAMINA;
}

function restAtHub(game) {
  if (game.view !== "camp" || game.campSection !== "fire" || !needsHubRest(game)) return false;
  game.health = MAX_HEALTH;
  game.light = game.maxLight;
  game.stamina = MAX_STAMINA;
  game.lastResult = `${hubForRegion(game.region).restPlace} восстановлены здоровье, свет и запас сил.`;
}

function applyUpgrade(game) {
  const hub = hubForRegion(game.region);
  if (game.view !== "camp" || game.campSection !== hub.lensSection ||
      !game.recovered || hasLens(game) || game.metal < UPGRADE_COST) return false;
  game.metal -= UPGRADE_COST;
  game.maxLight = UPGRADED_LIGHT;
  game.lastResult = `Линза установлена. Ёмкость фонаря выросла с ${BASE_LIGHT} до ${UPGRADED_LIGHT}. ${hub.restPlace} можно пополнить свет.`;
}

function restoreBridge(game) {
  if (game.view !== "camp" || game.campSection !== hubForRegion(game.region).bridgeSection ||
      game.bridgeRestored || game.metal < BRIDGE_COST) return false;
  game.metal -= BRIDGE_COST;
  game.bridgeRestored = true;
  game.lastResult = "Мост в Сумеречном лесу восстановлен. Между Опушкой и Просекой открыт прямой переход.";
}

function craftHook(game) {
  if (game.view !== "camp" || game.campSection !== "workshop" || !game.storedRope || game.hookCrafted) return false;
  game.storedRope = false;
  game.hookCrafted = true;
  game.lastResult = "Крюк собран.";
}

function equip(game, item) {
  if (game.view !== "camp" || !game.hookCrafted || !Object.hasOwn(EQUIPMENT, item)) return false;
  game.equipment = item;
}

function equipAmulet(game) {
  if (game.view !== "camp" || game.amulet !== "stored") return false;
  game.amulet = "equipped";
  game.lastResult = `Экипирован ${AMULET_NAME.toLowerCase()}.`;
}
