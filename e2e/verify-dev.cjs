"use strict";

const { realpath } = require("node:fs/promises");
const path = require("node:path");

module.exports = async function verifyDev({ projects }) {
  const url = new URL("/__chronicle", projects[0].use.baseURL);
  const failure = "Порт 5173 занят сервером, который не обслуживает DEV из этой рабочей копии.";
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(failure);
  const identity = await response.json().catch(() => null);
  if (identity?.app !== "chronicle-of-the-dark-lands" || identity.mode !== "dev" || typeof identity.workspace !== "string") {
    throw new Error(failure);
  }
  const [expected, actual] = await Promise.all([realpath(path.join(__dirname, "..")), realpath(identity.workspace)]);
  if (path.relative(expected, actual)) throw new Error(failure);
};
