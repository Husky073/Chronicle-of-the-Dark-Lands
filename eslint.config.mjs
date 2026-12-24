import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["playwright-report/**", "test-results/**"]),
  js.configs.recommended,
  { rules: { "no-var": "error" } },

  // Обычные скрипты из index.html. Общие модули также загружаются через require в Node.js.
  {
    files: ["game.js", "src/**/*.js"],
    languageOptions: { sourceType: "script" }
  },
  {
    files: ["game.js", "src/**/*.js"],
    ignores: ["src/browser-modules.js"],
    languageOptions: { globals: { ChronicleModules: "readonly" } }
  },
  {
    files: ["src/**/*.js"],
    ignores: ["src/browser-modules.js"],
    languageOptions: { globals: { require: "readonly", module: "readonly" } }
  },
  {
    files: ["game.js", "src/browser-modules.js", "src/**/view.js", "src/ui/**/*.js"],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ["src/persistence/storage.js"],
    languageOptions: { globals: { localStorage: "readonly" } }
  },
  // Эту переменную читают последующие скрипты страницы.
  {
    files: ["src/browser-modules.js"],
    rules: { "no-unused-vars": ["error", { varsIgnorePattern: "^ChronicleModules$" }] }
  },

  {
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs", globals: globals.node }
  },
  // Часть функций в тестах выполняется внутри страницы Playwright.
  {
    files: ["e2e/*.spec.cjs", "e2e/fixtures.cjs"],
    languageOptions: { globals: globals.browser }
  }
]);
