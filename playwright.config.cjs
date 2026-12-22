"use strict";

const { defineConfig, devices } = require("@playwright/test");
const baseURL = "http://127.0.0.1:5173";

module.exports = defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/verify-dev.cjs",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: "chromium" } }],
  webServer: {
    command: "node serve-game.cjs dev --no-open",
    url: baseURL,
    reuseExistingServer: true
  }
});
