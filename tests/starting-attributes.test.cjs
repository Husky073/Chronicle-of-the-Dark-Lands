"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createStartingAttributes, validateStartingAttributes } = require("../src/core/starting-attributes.js");
const { validateBaseHeroAttributes } = require("../src/core/hero-attributes.js");
const { keys, proposal, proposals } = require("./fixtures/hero-candidates.cjs");

const expected = {
  A: [75, 110, 40, 90, 65, 55, 20, 8, 40],
  B: [70, 100, 40, 100, 70, 60, 12, 12, 40],
  C: [70, 100, 40, 100, 65, 60, 16, 12, 40],
  D: [80, 120, 40, 90, 70, 55, 12, 4, 40],
  E: [70, 100, 40, 100, 60, 70, 12, 12, 40],
  F: [70, 100, 40, 100, 70, 65, 12, 12, 35]
};

function expectError(check, input, error) {
  const before = Object.getOwnPropertyDescriptors(input);
  assert.deepEqual(check(input), { ok: false, ...error });
  assert.deepEqual(Object.getOwnPropertyDescriptors(input), before);
}

test("TECH-5.1.1.2 наборы A–F преобразуются по ключам независимо от исходного порядка", () => {
  for (const { id, steps } of proposals()) {
    const input = Object.freeze(Object.fromEntries(Object.entries(steps).reverse()));
    const result = createStartingAttributes(input);
    assert.equal(result.ok, true, id);
    assert.deepEqual(Object.keys(result.attributes), keys);
    assert.deepEqual(Object.values(result.attributes), expected[id], id);
    assert.deepEqual(validateStartingAttributes(Object.freeze(result.attributes)), { ok: true });
    const reversed = Object.fromEntries(Object.entries(result.attributes).reverse());
    assert.deepEqual(validateStartingAttributes(reversed), { ok: true });
    assert.deepEqual(createStartingAttributes(steps), result);
  }
});

test("TECH-5.1.1.2 X1–X4 отклоняются по соответствующему условию и для ступеней, и для значений", () => {
  const cases = [
    ["X1", "insufficient-attack", [70, 100, 40, 100, 60, 60, 20, 12, 40]],
    ["X2", "missing-specialization", [70, 100, 40, 100, 65, 65, 12, 12, 40]],
    ["X3", "too-many-extremes", [80, 120, 40, 90, 75, 55, 12, 4, 35]],
    ["X4", "too-many-extremes", [75, 110, 45, 110, 75, 55, 4, 4, 40]]
  ];
  for (const [id, reason, values] of cases) {
    expectError(createStartingAttributes, proposal(id).steps, { reason });
    const attributes = Object.fromEntries(keys.map((key, index) => [key, values[index]]));
    expectError(validateStartingAttributes, attributes, { reason });
  }
});

test("TECH-5.1.1.2 бюджеты 17 и 19 отклоняются при корректных боевых ступенях", () => {
  const { steps } = proposal("B");
  const { attributes } = createStartingAttributes(steps);
  for (const step of [1, 3]) {
    expectError(createStartingAttributes, { ...steps, resolve: step }, { reason: "invalid-budget" });
    expectError(validateStartingAttributes, { ...attributes, resolve: 30 + 5 * step }, { reason: "invalid-budget" });
  }
});

test("TECH-5.1.1.2 проверка структуры использует правила базовой модели", () => {
  const { steps } = proposal("A");
  const { attributes } = createStartingAttributes(steps);
  for (const [check, input] of [
    [createStartingAttributes, steps],
    [validateStartingAttributes, attributes]
  ]) {
    for (const attribute of keys) {
      const incomplete = { ...input };
      delete incomplete[attribute];
      expectError(check, incomplete, { reason: "missing-attribute", attribute });
      expectError(
        check,
        { ...input, [attribute]: String(input[attribute]) },
        { reason: "invalid-attribute-value", attribute }
      );
    }
    for (const attribute of ["health", Symbol("extra")]) {
      expectError(check, { ...input, [attribute]: 2 }, { reason: "unknown-attribute", attribute });
    }
    assert.deepEqual(check(null), { ok: false, reason: "invalid-attributes" });
    assert.deepEqual(check([]), { ok: false, reason: "invalid-attributes" });
  }
});

test("TECH-5.1.1.2 дроби и выход за границы отклоняются без округления, включая навык 67", () => {
  const { steps } = proposal("B");
  const { attributes } = createStartingAttributes(steps);
  for (const attribute of keys) {
    for (const step of [-1, 1.5, 5]) {
      expectError(createStartingAttributes, { ...steps, [attribute]: step }, { reason: "invalid-step", attribute });
    }
    for (const value of [attributes[attribute] + 1, 0, 200]) {
      expectError(
        validateStartingAttributes,
        { ...attributes, [attribute]: value },
        { reason: "off-scale", attribute }
      );
    }
  }
  expectError(
    validateStartingAttributes,
    { ...attributes, meleeSkill: 67 },
    { reason: "off-scale", attribute: "meleeSkill" }
  );
});

test("TECH-5.1.1.2 ограничения старта не распространяются на базовую модель", () => {
  const { attributes } = createStartingAttributes(proposal("D").steps);
  const developed = { ...attributes, maxHealth: 85, meleeSkill: 82.5 };
  assert.deepEqual(validateBaseHeroAttributes(developed), { ok: true });
  assert.equal(validateStartingAttributes(developed).reason, "off-scale");
});

test("TECH-5.1.1.2 проверка и преобразование читают каждое исходное значение однократно", () => {
  const { steps } = proposal("A");
  const { attributes } = createStartingAttributes(steps);
  for (const [check, input] of [
    [createStartingAttributes, steps],
    [validateStartingAttributes, attributes]
  ]) {
    let reads = 0;
    const source = {
      ...input,
      get meleeSkill() {
        return ++reads === 1 ? input.meleeSkill : NaN;
      }
    };
    assert.equal(check(source).ok, true);
    assert.equal(reads, 1);
  }
});
