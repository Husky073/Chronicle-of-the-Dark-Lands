"use strict";

const { execFile } = require("node:child_process");
const { constants } = require("node:fs");
const { copyFile, mkdir, mkdtemp, realpath, rm, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");
const { releaseAt } = require("./serve-game.cjs");

const run = promisify(execFile);
const TITLE = "Chronicle-of-the-Dark-Lands";
const LAUNCHER = "Chronicle.exe";
const WORKSPACE = __dirname;
const GAME_FILES = ["index.html", "styles.css", "game.js", "assets"];

const DOWNLOADS_REPO = "Husky073/Chronicle-of-the-Dark-Lands-Downloads";
const DOWNLOAD_NAME = "Chronicle-Windows-x64.zip";

async function publishArchive(build, archive) {
  const tag = build.version + "-" + build.revision.slice(0, 7);
  const repository = ["--repo", DOWNLOADS_REPO];
  let existing;
  try {
    const { stdout } = await run("gh", ["release", "view", tag, ...repository, "--json", "assets,isDraft"]);
    existing = JSON.parse(stdout);
  } catch (error) {
    if (!/release not found/i.test(error.stderr ?? "")) throw error;
  }

  if (!existing) {
    const { stdout: position } = await run("git", ["rev-list", "--first-parent", "--count", build.revision], { cwd: WORKSPACE });
    const notes = path.join(path.dirname(archive), "release-notes.md");
    await writeFile(notes, [
      "PROD " + build.version + " (" + build.revision.slice(0, 7) + ") для Windows x64.",
      "",
      "Распакуйте " + DOWNLOAD_NAME + " целиком и дважды щёлкните Chronicle.exe.",
      "Игра откроется в браузере и будет работать офлайн.",
      "Сохранения доступны в том же профиле браузера по адресу http://127.0.0.1:4273/.",
      "",
      "<!-- chronicle-prod-order: " + position.trim() + " -->",
      ""
    ].join("\n"));
    await run("gh", [
      "release", "create", tag, archive, ...repository,
      "--title", "Chronicle of the Dark Lands " + build.version, "--notes-file", notes, "--latest"
    ]);
  } else {
    if (!existing.assets.some(asset => asset.name === DOWNLOAD_NAME)) {
      await run("gh", ["release", "upload", tag, archive, ...repository]);
    }
    if (existing.isDraft) await run("gh", ["release", "edit", tag, ...repository, "--draft=false", "--latest"]);
  }

  console.log("https://github.com/" + DOWNLOADS_REPO + "/releases/latest/download/" + DOWNLOAD_NAME);
}

async function buildPortable(publish) {
  if (process.platform !== "win32" || process.arch !== "x64") {
    throw new Error("Для сборки этого архива запустите скрипт через Node.js для Windows x64.");
  }

  if (publish) {
    await run("git", ["fetch", "--no-tags", "origin", "refs/heads/prod:refs/remotes/origin/prod"], { cwd: WORKSPACE });
  }
  const build = await releaseAt("origin/prod");
  const version = `${build.version}-${build.revision.slice(0, 7)}`;
  const outputName = publish ? DOWNLOAD_NAME : `${TITLE}-${version}-Windows-x64-EXE.zip`;
  const compiler = path.join(process.env.SystemRoot, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");
  const licenseUrl = `https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`;
  const license = await fetch(licenseUrl, { signal: AbortSignal.timeout(20000) });
  if (!license.ok) throw new Error(`Не удалось загрузить лицензию Node.js (${license.status}).`);
  const licenseText = await license.text();

  const tempRoot = await realpath(os.tmpdir());
  const temporary = await mkdtemp(path.join(tempRoot, "chronicle-portable-"));
  try {
    const folder = path.join(temporary, TITLE);
    const game = path.join(folder, "game");
    const runtime = path.join(game, "runtime");
    const sourceArchive = path.join(temporary, "source.tar");
    const zip = path.join(temporary, outputName);
    await mkdir(runtime, { recursive: true });
    const { stdout: optionalPaths } = await run("git", [
      "ls-tree", "--name-only", build.revision, "--", "src", "progress.js"
    ], { cwd: WORKSPACE });
    const gameFiles = [...GAME_FILES, ...optionalPaths.trim().split(/\r?\n/).filter(Boolean)];
    await run("git", ["archive", "--format=tar", "-o", sourceArchive, build.revision, ...gameFiles], { cwd: WORKSPACE });
    await run("tar.exe", ["-xf", sourceArchive, "-C", game]);
    await run(compiler, [
      "/nologo", "/target:exe", "/platform:x64", "/optimize+", "/codepage:65001",
      `/out:${path.join(folder, LAUNCHER)}`, path.join(WORKSPACE, "portable", "ChronicleLauncher.cs")
    ]);

    await Promise.all([
      copyFile(path.join(WORKSPACE, "serve-game.cjs"), path.join(game, "serve-game.cjs")),
      copyFile(process.execPath, path.join(runtime, "node.exe")),
      writeFile(path.join(runtime, "LICENSE.txt"), licenseText),
      writeFile(path.join(game, "portable-build.json"), JSON.stringify(build) + "\n"),
      writeFile(path.join(folder, "START.txt"), [
        `Chronicle of the Dark Lands ${build.version} (${build.revision.slice(0, 7)})`,
        "Сборка для Windows x64.",
        "",
        "1. Распакуйте архив целиком в одну папку.",
        `2. Дважды щёлкните ${LAUNCHER}. Игра откроется в браузере.`,
        "3. Оставьте окно лаунчера открытым на время игры.",
        "",
        "Игра работает офлайн. Прогресс сохраняется в профиле браузера по адресу http://127.0.0.1:4273/.",
        "Чтобы продолжить прохождение в следующей версии, запустите её в том же профиле браузера.",
        ""
      ].join("\r\n"))
    ]);

    await run("tar.exe", ["-a", "-cf", zip, "-C", temporary, TITLE]);
    if (publish) {
      await publishArchive(build, zip);
    } else {
      const outputPath = path.join(path.dirname(WORKSPACE), outputName);
      await copyFile(zip, outputPath, constants.COPYFILE_EXCL);
      console.log(outputPath);
    }
  } finally {
    const resolved = await realpath(temporary);
    if (path.relative(tempRoot, path.dirname(resolved)) === "" && path.basename(resolved).startsWith("chronicle-portable-")) {
      await rm(resolved, { recursive: true, force: true });
    }
  }
}

const args = process.argv.slice(2);
const publish = args.length === 1 && args[0] === "--publish";
if (args.length && !publish) {
  console.error("Использование: node build-portable.cjs [--publish]");
  process.exitCode = 1;
} else {
  buildPortable(publish).catch(error => {
    console.error(error.stderr || error.stdout || error.message);
    process.exitCode = 1;
  });
}
