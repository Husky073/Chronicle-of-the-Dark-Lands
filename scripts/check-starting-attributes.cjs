"use strict";

const assert = require("node:assert/strict");
const { BASE_HERO_ATTRIBUTES } = require("../src/core/hero-attributes.js");
const { createStartingAttributes, validateStartingAttributes } = require("../src/core/starting-attributes.js");

const keys = Object.keys(BASE_HERO_ATTRIBUTES);
const steps = {};
const total = 5 ** keys.length;
const rejections = {
  "invalid-budget": 0,
  "too-many-extremes": 0,
  "insufficient-attack": 0,
  "missing-specialization": 0
};
let accepted = 0;

for (let code = 0; code < total; code++) {
  let digits = code;
  for (const key of keys) {
    steps[key] = digits % 5;
    digits = Math.floor(digits / 5);
  }
  const result = createStartingAttributes(steps);
  if (result.ok) {
    assert.equal(validateStartingAttributes(result.attributes).ok, true);
    accepted++;
  } else {
    assert.ok(Object.hasOwn(rejections, result.reason), result.reason);
    rejections[result.reason]++;
  }
}

const counts = [total];
for (const rejected of Object.values(rejections)) counts.push(counts.at(-1) - rejected);
console.log("TECH-5.1.1.2", counts.join(" → "));
assert.deepEqual(counts, [1953125, 180325, 135007, 118529, 109037]);
assert.equal(accepted, counts.at(-1));
