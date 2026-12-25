(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const BASE_HERO_ATTRIBUTES = Object.freeze({
    maxHealth: "Здоровье",
    maxStamina: "Выносливость",
    resolve: "Решимость",
    initiative: "Инициатива",
    meleeSkill: "Навык ближнего боя",
    rangedSkill: "Навык дальнего боя",
    meleeDefense: "Защита в ближнем бою",
    rangedDefense: "Защита в дальнем бою",
    physicalStrength: "Физическая сила"
  });

  function validateBaseHeroAttributes(values) {
    if (values === null || typeof values !== "object" || Array.isArray(values)) {
      return { ok: false, reason: "invalid-attributes" };
    }
    for (const attribute of Object.keys(BASE_HERO_ATTRIBUTES)) {
      if (!Object.hasOwn(values, attribute)) return { ok: false, reason: "missing-attribute", attribute };
      if (!Number.isFinite(values[attribute])) return { ok: false, reason: "invalid-attribute-value", attribute };
    }
    for (const attribute of Reflect.ownKeys(values)) {
      if (!Object.hasOwn(BASE_HERO_ATTRIBUTES, attribute)) return { ok: false, reason: "unknown-attribute", attribute };
    }
    return { ok: true };
  }

  function createBaseHeroAttributes(values) {
    const result = validateBaseHeroAttributes(values);
    if (!result.ok) return result;
    const attributes = Object.fromEntries(Object.keys(BASE_HERO_ATTRIBUTES).map(id => [id, values[id]]));
    return { ok: true, attributes };
  }

  module.exports = { BASE_HERO_ATTRIBUTES, validateBaseHeroAttributes, createBaseHeroAttributes };
});
