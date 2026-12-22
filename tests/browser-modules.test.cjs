"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");
const { createContext, runInContext } = require("node:vm");

test("classic scripts register in any order and resolve modules from a file URL without globals", () => {
  const root = path.join(__dirname, "..");
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  const scripts = Array.from(html.matchAll(/<script src="([^"]+)" defer>/g), ([, file]) => file);
  assert.equal(scripts.shift(), "src/browser-modules.js");
  assert.equal(scripts.pop(), "game.js");

  const document = { currentScript: null };
  const context = createContext({ document, URL });
  function register(file) {
    const filename = path.join(root, file);
    document.currentScript = { src: pathToFileURL(filename).href };
    runInContext(readFileSync(filename, "utf8"), context, { filename });
  }
  register("src/browser-modules.js");
  for (const file of scripts.reverse()) register(file);
  document.currentScript = { src: pathToFileURL(path.join(root, "game.js")).href };

  const result = runInContext(`(() => {
    let outcome;
    ChronicleModules.start(require => {
      const { createGameState } = require("./src/core/state.js");
      const { executeCommand } = require("./src/core/commands.js");
      const { restoreGame, snapshotGame } = require("./src/persistence/save.js");
      const game = createGameState();
      const moved = executeCommand(game, { type: "move", value: "fork" });
      const restored = restoreGame(JSON.parse(JSON.stringify(snapshotGame(game))));
      outcome = [moved.ok, restored.point, typeof snapshotGame];
    });
    return outcome.join(",");
  })()`, context);
  assert.equal(result, "true,fork,function");
  assert.equal(runInContext("typeof createGameState", context), "undefined");
  assert.equal(runInContext("typeof executeCommand", context), "undefined");
});
