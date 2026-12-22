"use strict";

const { execFile, spawn } = require("node:child_process");
const { readFile, realpath } = require("node:fs/promises");
const { createServer } = require("node:http");
const path = require("node:path");
const { promisify } = require("node:util");

const run = promisify(execFile);
const WORKSPACE = __dirname;
const HOST = "127.0.0.1";
const PORTS = { dev: 5173, prod: 4173, portable: 4273 };
const PROD_REF = "refs/chronicle/prod-main";
const PROD_SOURCE = "+refs/heads/prod:" + PROD_REF;
const APP_ID = "chronicle-of-the-dark-lands";
const FILES = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml"
};
const PAGE_TYPE = "text/html; charset=utf-8";
const NO_CACHE = "no-store";
const RELEASE_CACHE = "public, max-age=31536000, immutable";
const BADGE_STYLE = `<style>
  .chronicle-build {
    position: fixed; z-index: 60;
    bottom: max(8px, env(safe-area-inset-bottom)); left: max(8px, env(safe-area-inset-left));
    max-width: calc(100vw - 16px); padding: 4px 8px;
    border: 1px solid var(--edge, #9a805a); border-radius: var(--radius, 4px);
    background: #201a14ed; color: var(--text, #f1dfbb);
    font: 700 var(--type-caption, .75rem)/1.35 var(--font-ui, Georgia, serif);
    overflow-wrap: anywhere; pointer-events: none;
  }
  .chronicle-build[data-mode="dev"], .chronicle-build[data-offline] {
    border-color: #c99755; color: var(--gold-bright, #f8ce88);
  }
  @media (max-width: 740px), (max-height: 500px) {
    .chronicle-build {
      position: static; align-self: flex-start;
      margin: 8px 8px max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
    }
  }
</style>`;

async function git(args, encoding = "utf8") {
  const { stdout } = await run("git", args, {
    cwd: WORKSPACE,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    encoding,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 15000,
    windowsHide: true
  });
  return stdout;
}

async function versionAt(revision) {
  const subject = await git([
    "log", "--first-parent", "-1", "--format=%s", "--extended-regexp",
    "--grep=^Merge pull request #[0-9]+( |$)", "--grep=\\(#[0-9]+\\)$", revision
  ]);
  const match = subject.trim().match(/^Merge pull request #(\d+)\b|\(#(\d+)\)$/);
  return "v0." + (match?.[1] ?? match?.[2] ?? "0") + ".0";
}

async function devBuild() {
  const [head, status] = await Promise.all([
    git(["rev-parse", "HEAD"]),
    git(["status", "--porcelain", "--untracked-files=normal"])
  ]);
  const revision = head.trim();
  return { revision, version: await versionAt(revision), dirty: Boolean(status.trim()) };
}

async function releaseAt(ref) {
  const revision = (await git(["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"])).trim();
  return { revision, version: await versionAt(revision) };
}

async function prodBuild() {
  let offline = false;
  try {
    await git(["fetch", "--no-tags", "--no-write-fetch-head", "origin", PROD_SOURCE]);
  } catch {
    offline = true;
    console.warn("Не удалось проверить обновления PROD на GitHub.");
  }
  return { ...await releaseAt(PROD_REF), offline };
}

async function portableBuild() {
  const { revision, version } = JSON.parse(await readLocalFile("portable-build.json"));
  if (typeof version !== "string" || !/^v0\.[0-9]+\.0$/.test(version) ||
      typeof revision !== "string" || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(revision)) {
    throw new Error("Не удалось прочитать версию игры из архива.");
  }
  return { revision, version };
}

function gamePage(source, build, mode) {
  const label = [
    mode.toUpperCase(), build.version, build.revision.slice(0, 7),
    build.dirty && "локальные правки",
    build.offline && "последняя копия"
  ].filter(Boolean).join(" · ");
  const offline = build.offline ? " data-offline" : "";
  const badge = '<aside class="chronicle-build" aria-label="Версия игры" data-mode="' + mode + '"' + offline + '>' + label + '</aside>';
  const base = mode === "prod" ? '<base href="/build/' + build.revision + '/">' : "";
  return source.replace(/<head\b[^>]*>/i, head => head + base + BADGE_STYLE)
    .replace(/<\/body>/i, closing => badge + closing);
}

function publicFile(file) {
  if (["styles.css", "progress.js", "game.js"].includes(file)) return true;
  if (/^src\/(?:[a-z\d_-]+\/)*[a-z\d][a-z\d._-]*\.(?:js|css)$/i.test(file)) return true;
  return /^assets\/(?:[a-z\d_-]+\/)*[a-z\d][a-z\d._-]*\.(?:png|jpe?g|webp|gif|avif|svg)$/i.test(file);
}

async function readLocalFile(file) {
  const resolved = await realpath(path.join(WORKSPACE, file));
  const relative = path.relative(WORKSPACE, resolved);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    throw new Error("Файл вне папки игры.");
  }
  return readFile(resolved);
}

function readPublishedFile(revision, file) {
  return git(["cat-file", "blob", revision + ":" + file], "buffer");
}

function send(request, response, status, type, data, cache = NO_CACHE) {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": cache,
    "X-Content-Type-Options": "nosniff"
  });
  response.end(request.method === "HEAD" ? undefined : data);
}

function showBrowser(url) {
  const command = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  const browser = spawn(command, [url], { detached: true, stdio: "ignore", windowsHide: true });
  browser.on("error", () => console.warn("Откройте игру в браузере по адресу " + url));
  browser.unref();
}

function start(mode, noOpen) {
  const url = new URL("http://" + HOST + ":" + PORTS[mode] + "/");
  const identity = { app: APP_ID, mode, workspace: WORKSPACE };
  const revisions = new Set();
  let fetching;

  function currentProdBuild() {
    fetching ??= prodBuild().finally(() => { fetching = undefined; });
    return fetching;
  }

  const builds = { dev: devBuild, prod: currentProdBuild, portable: portableBuild };
  const unavailable = {
    dev: "Не удалось открыть DEV. Запустите лаунчер из рабочей папки игры с доступом к Git.",
    prod: "Не удалось открыть PROD. Проверьте доступ к origin/prod и обновите страницу.",
    portable: "Не удалось открыть игру. Распакуйте весь архив и снова запустите Chronicle.exe."
  };

  function ready() {
    console.log(mode.toUpperCase() + " · " + url.href);
    if (!noOpen) showBrowser(url.href);
  }

  const server = createServer(async (request, response) => {
    const reply = (status, data, type = "text/plain; charset=utf-8", cache) =>
      send(request, response, status, type, data, cache);
    if (request.headers.host !== url.host) return reply(400, "Откройте " + url.href);
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.setHeader("Allow", "GET, HEAD");
      return reply(405, "Метод запроса не поддерживается.");
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, url).pathname);
    } catch {
      return reply(400, "Некорректный адрес.");
    }

    if (pathname === "/__chronicle") return reply(200, JSON.stringify(identity), "application/json; charset=utf-8");
    if (pathname === "/favicon.ico") return reply(204, "");
    if (pathname === "/" || pathname === "/index.html") {
      try {
        const build = await builds[mode]();
        const source = mode === "prod"
          ? await readPublishedFile(build.revision, "index.html") : await readLocalFile("index.html");
        if (mode === "prod") revisions.add(build.revision);
        return reply(200, gamePage(source.toString("utf8"), build, mode), PAGE_TYPE);
      } catch {
        return reply(503, unavailable[mode]);
      }
    }

    let revision;
    let file = pathname.slice(1);
    if (mode === "prod") {
      const asset = pathname.match(/^\/build\/([0-9a-f]+)\/(.+)$/);
      if (!asset || !revisions.has(asset[1])) return reply(404, "Файл не найден.");
      [, revision, file] = asset;
    }
    if (!publicFile(file)) return reply(404, "Файл не найден.");
    try {
      const data = mode === "prod" ? await readPublishedFile(revision, file) : await readLocalFile(file);
      return reply(200, data, FILES[path.extname(file).toLowerCase()], mode === "prod" ? RELEASE_CACHE : NO_CACHE);
    } catch {
      return reply(404, "Файл не найден.");
    }
  });

  server.once("error", async error => {
    if (error.code === "EADDRINUSE") {
      try {
        const response = await fetch(new URL("/__chronicle", url), { signal: AbortSignal.timeout(1500) });
        const running = await response.json();
        if (response.ok && running.app === APP_ID && running.mode === mode && typeof running.workspace === "string") {
          if (path.relative(WORKSPACE, running.workspace) === "") {
            ready();
            return;
          }
          console.error(mode.toUpperCase() + " уже запущен из папки «" + running.workspace + "». Папка этого лаунчера — «" + WORKSPACE + "».");
          process.exitCode = 1;
          return;
        }
      } catch {
        // The occupied port belongs to a different service.
      }
    }
    console.error("Не удалось запустить " + mode.toUpperCase() + " на " + url.href + " (" + error.code + ").");
    process.exitCode = 1;
  });
  server.listen(PORTS[mode], HOST, ready);
}

if (require.main === module) {
  const [mode, ...args] = process.argv.slice(2);
  if (!Object.hasOwn(PORTS, mode) || args.some(arg => arg !== "--no-open")) {
    console.error("Использование: node serve-game.cjs dev|prod|portable [--no-open]");
    process.exitCode = 1;
  } else {
    start(mode, args.includes("--no-open"));
  }
}

module.exports = { releaseAt };
