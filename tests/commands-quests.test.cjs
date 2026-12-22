"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createContext, runInContext } = require("node:vm");

const root = path.join(__dirname, "..");
const context = createContext();
const scripts = readFileSync(path.join(root, "index.html"), "utf8").matchAll(/<script src="([^"]+)" defer>/g);
for (const [, file] of scripts) {
  if (!file.startsWith("src/") || file.startsWith("src/ui/") || file.endsWith("/view.js")) continue;
  runInContext(readFileSync(path.join(root, file), "utf8"), context, { filename: file });
}
const { createGameState, executeCommand, describeQuests, questHintPoints, resolveQuestHints } = runInContext(
  "({ createGameState, executeCommand, describeQuests, questHintPoints, resolveQuestHints })", context
);

test("rest and the campfire command use the same settlement rule", () => {
  const village = { ...createGameState(), view: "camp", campSection: "fire", health: 3, light: 1, stamina: 1 };
  const camp = { ...createGameState(), region: "frontier", view: "camp", health: 3, light: 1, stamina: 1 };

  assert.equal(executeCommand(village, { type: "rest" }).ok, true);
  const fire = executeCommand(camp, { type: "hubSpot", value: "fire" });
  assert.equal(fire.ok, true);
  assert.equal(fire.captureCamp, true);
  assert.deepEqual([village.health, village.light, village.stamina], [8, 5, 6]);
  assert.deepEqual([camp.health, camp.light, camp.stamina], [village.health, village.light, village.stamina]);

  const close = executeCommand(camp, { type: "hubSpot", value: "fire" });
  assert.equal(close.closedHubSection, true);
  assert.equal(close.captureCamp, false);
  assert.equal(camp.campSection, null);
});

test("the dispatcher rejects invalid actions and gates decisions behind acknowledgement", () => {
  const game = createGameState();
  assert.equal(executeCommand(game, { type: "rest" }).reason, "action-unavailable");
  assert.equal(executeCommand(game, { type: "move", value: "warehouse" }).reason, "action-unavailable");
  assert.equal(executeCommand(game, { type: "worldMap" }).reason, "unknown-command");
  assert.equal(game.point, "trail");
  assert.equal(game.light, 5);

  Object.assign(game, {
    view: "region", point: "fork", selected: "fork",
    expedition: { events: { fork: "cache" }, visited: ["entry", "fork"], guards: null, acknowledgedCache: false }
  });
  game.explored.add("fork");
  assert.equal(executeCommand(game, { type: "skipCache" }).reason, "pending-event");
  assert.equal(game.resolved.has("fork"), false);
  assert.equal(executeCommand(game, { type: "acknowledgeEvent" }).ok, true);
  assert.equal(executeCommand(game, { type: "skipCache" }).ok, true);
  assert.equal(game.resolved.has("fork"), true);
});

test("quest completion is derived from gameplay and excludes incomplete prerequisites", () => {
  const game = createGameState();
  const quest = id => describeQuests(game).find(item => item.id === id);
  assert.deepEqual(Array.from(describeQuests(game), item => item.id), ["trail"]);
  assert.equal(quest("trail").done, false);

  Object.assign(game, { view: "camp", recovered: true, metal: 2, campSection: "alchemist" });
  assert.equal(quest("trail").done, true);
  assert.equal(quest("lens").target.action, "upgrade");
  assert.equal(executeCommand(game, { type: "upgrade" }).ok, true);
  assert.equal(quest("lens").done, true);
  assert.equal(quest("rope").done, false);
  assert.deepEqual(Array.from(quest("rope").target.sites.quarry), ["shaft"]);

  game.bridgeRestored = true;
  assert.equal(quest("supplies").done, false);
  game.crateDelivered = true;
  assert.equal(quest("supplies").done, true);
});

test("hints select a reachable route and a specific workshop action from plain data", () => {
  const game = { ...createGameState(), view: "region", point: "fork", selected: "fork", bridgeRestored: true, light: 3 };
  const supplies = describeQuests(game).find(quest => quest.id === "supplies");
  const move = { action: "move", value: "resource", primary: true };
  const pin = { action: "select", value: "warehouse" };
  const routeHint = resolveQuestHints(game, "region", supplies.target, { actions: [move], pins: [pin], spots: [] });
  assert.equal(routeHint.next, move);
  assert.deepEqual(Array.from(routeHint.marked), [pin]);

  game.light = 1;
  const oil = { action: "oil" };
  const lowLight = resolveQuestHints(game, "region", supplies.target, { actions: [move, oil], pins: [pin], spots: [] });
  assert.equal(lowLight.next, oil);

  Object.assign(game, { view: "camp", campSection: "alchemist", recovered: true, metal: 2 });
  const lens = describeQuests(game).find(quest => quest.id === "lens");
  const upgrade = { action: "upgrade", primary: true };
  const alchemist = { campSection: "alchemist" };
  const workshop = resolveQuestHints(game, "camp", lens.target, { actions: [upgrade], pins: [], spots: [alchemist] });
  assert.equal(workshop.next, upgrade);
  assert.deepEqual(Array.from(workshop.marked), [alchemist, upgrade]);
  assert.deepEqual(Array.from(questHintPoints(game, { campSection: "storage" })), ["workshop", "storage"]);
});
