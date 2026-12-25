(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { BASE_HERO_ATTRIBUTES, createBaseHeroAttributes } = require("./hero-attributes.js");
  const ATTRIBUTES = Object.keys(BASE_HERO_ATTRIBUTES);
  const SCALES = {
    maxHealth: [60, 5],
    maxStamina: [80, 10],
    resolve: [30, 5],
    initiative: [80, 10],
    meleeSkill: [55, 5],
    rangedSkill: [55, 5],
    meleeDefense: [4, 4],
    rangedDefense: [4, 4],
    physicalStrength: [30, 5]
  };

  function validateSteps(steps) {
    let budget = 0;
    let minimums = 0;
    let maximums = 0;
    for (const attribute of ATTRIBUTES) {
      const step = steps[attribute];
      if (!Number.isInteger(step) || step < 0 || step > 4) {
        return { ok: false, reason: "invalid-step", attribute };
      }
      budget += step;
      if (step === 0) minimums++;
      if (step === 4) maximums++;
    }
    if (budget !== 18) return { ok: false, reason: "invalid-budget" };
    if (minimums > 2 || maximums > 2) return { ok: false, reason: "too-many-extremes" };
    const attack = Math.max(steps.meleeSkill, steps.rangedSkill);
    if (attack < 2) return { ok: false, reason: "insufficient-attack" };
    if (Math.max(attack, steps.meleeDefense, steps.rangedDefense) < 3) {
      return { ok: false, reason: "missing-specialization" };
    }
    return { ok: true };
  }

  function createStartingAttributes(values) {
    const result = createBaseHeroAttributes(values);
    if (!result.ok) return result;
    const steps = result.attributes;
    const check = validateSteps(steps);
    if (!check.ok) return check;
    const attributes = {};
    for (const attribute of ATTRIBUTES) {
      const [minimum, increment] = SCALES[attribute];
      attributes[attribute] = minimum + steps[attribute] * increment;
    }
    return { ok: true, attributes };
  }

  function copyStartingAttributes(values) {
    const result = createBaseHeroAttributes(values);
    if (!result.ok) return result;
    const steps = {};
    for (const attribute of ATTRIBUTES) {
      const [minimum, increment] = SCALES[attribute];
      const step = (result.attributes[attribute] - minimum) / increment;
      if (!Number.isInteger(step) || step < 0 || step > 4) {
        return { ok: false, reason: "off-scale", attribute };
      }
      steps[attribute] = step;
    }
    const check = validateSteps(steps);
    return check.ok ? result : check;
  }

  function validateStartingAttributes(values) {
    const result = copyStartingAttributes(values);
    return result.ok ? { ok: true } : result;
  }

  module.exports = { createStartingAttributes, copyStartingAttributes, validateStartingAttributes };
});
