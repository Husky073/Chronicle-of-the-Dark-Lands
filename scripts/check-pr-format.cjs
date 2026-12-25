const { execFileSync } = require("node:child_process");
const prettier = require("prettier");

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

async function inScope(file) {
  if (!/\.[cm]?js$/.test(file)) return false;
  const { ignored } = await prettier.getFileInfo(file, { ignorePath: ".prettierignore" });
  return !ignored;
}

async function isFormatted(ref, filepath) {
  const source = git("cat-file", "blob", ref + ":" + filepath);
  const options = await prettier.resolveConfig(filepath, { editorconfig: true });
  return prettier.check(source, { ...options, filepath });
}

async function main() {
  const target = process.env.BASE_SHA || "origin/dev";
  const base = git("merge-base", "HEAD", target).trim();
  // Разделитель NUL сохраняет пробелы, переводы строк и кириллицу в путях.
  const diff = git("diff", "--name-status", "-z", "--find-renames", "--diff-filter=AMRT", base, "HEAD", "--");
  const fields = diff.split("\0");
  let checked = 0;
  let warnings = 0;
  let errors = 0;
  for (let i = 0; i < fields.length - 1;) {
    const status = fields[i++];
    const from = fields[i++];
    const file = status.startsWith("R") ? fields[i++] : from;
    if (!(await inScope(file))) continue;
    checked++;
    if (await isFormatted("HEAD", file)) continue;

    // Сравниваем файлы целиком. В старых файлах изменённые строки проверяем на ревью.
    if (status !== "A" && (await inScope(from)) && !(await isFormatted(base, from))) {
      console.log("Проверьте изменённые строки вручную —", JSON.stringify(file));
      warnings++;
    } else {
      console.error("Нужно исправить форматирование —", JSON.stringify(file));
      errors++;
    }
  }
  if (warnings && process.env.GITHUB_ACTIONS === "true") {
    console.log("::warning::Файлов с прежними расхождениями — " + warnings + ". Проверьте изменённые строки в PR.");
  }
  console.log("Проверено файлов —", checked, "· предупреждений —", warnings, "· ошибок —", errors);
  if (errors) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 2;
});
