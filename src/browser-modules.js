"use strict";

const ChronicleModules = (() => {
  const modules = new Map();

  function requireFrom(importer) {
    return request => {
      const url = new URL(request, importer).href;
      const entry = modules.get(url);
      if (!entry) throw new Error(`Module ${request} required by ${importer} was not registered`);
      if (Object.hasOwn(entry, "exports")) return entry.exports;
      if (entry.loading) throw new Error(`Circular module dependency: ${importer} requires ${url}`);

      const module = { exports: {} };
      entry.loading = true;
      try {
        entry.factory(requireFrom(url), module);
        entry.exports = module.exports;
        return entry.exports;
      } finally {
        entry.loading = false;
      }
    };
  }

  return {
    register(factory) {
      const { src } = document.currentScript;
      if (modules.has(src)) throw new Error(`Module already registered: ${src}`);
      modules.set(src, { factory });
    },
    start(entry) {
      entry(requireFrom(document.currentScript.src));
    }
  };
})();
