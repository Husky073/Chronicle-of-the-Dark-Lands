const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { copyFileSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");

test("Prettier в PR отличает новый сбой от прежних расхождений", t => {
  const cwd = mkdtempSync(path.join(tmpdir(), "chronicle-pr-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const write = (file, text) => writeFileSync(path.join(cwd, file), text);
  function commit() {
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-qm", "test", "--no-gpg-sign");
    return git("rev-parse", "HEAD");
  }
  function check(base, expected) {
    const result = spawnSync(process.execPath, [require.resolve("../scripts/check-pr-format.cjs")], {
      cwd,
      env: { ...process.env, BASE_SHA: base },
      encoding: "utf8"
    });
    assert.equal(result.status, expected, result.stdout + result.stderr);
    return result;
  }

  git("init", "-q");
  git("config", "core.autocrlf", "false");
  for (const file of [".prettierignore", ".prettierrc.json", ".editorconfig"]) {
    copyFileSync(path.join(__dirname, "..", file), path.join(cwd, file));
  }
  write("старый файл.js", "const n=1\n");
  write("clean.mjs", "const n = 1;\n");
  const base = commit();

  write("старый файл.js", "const n=2\n");
  write("notes.md", "#   test\n");
  commit();
  assert.match(check(base, 0).stdout, /старый файл\.js/);

  write("старый файл.js", "const n = 2;\n");
  const fixed = commit();
  assert.doesNotMatch(check(base, 0).stdout, /старый файл\.js/);

  write("старый файл.js", "const n=3\n");
  write("clean.mjs", "const n=2\n");
  write("new.cjs", "const n=1\n");
  commit();
  const { stderr } = check(fixed, 1);
  for (const file of ["старый файл.js", "clean.mjs", "new.cjs"]) assert.ok(stderr.includes(file), stderr);
});
