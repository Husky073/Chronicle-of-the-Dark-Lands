"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  BASE_HERO_ATTRIBUTES,
  validateBaseHeroAttributes,
  createBaseHeroAttributes
} = require("../src/core/hero-attributes.js");

const expected = [
  ["maxHealth", "Здоровье"],
  ["maxStamina", "Выносливость"],
  ["resolve", "Решимость"],
  ["initiative", "Инициатива"],
  ["meleeSkill", "Навык ближнего боя"],
  ["rangedSkill", "Навык дальнего боя"],
  ["meleeDefense", "Защита в ближнем бою"],
  ["rangedDefense", "Защита в дальнем бою"],
  ["physicalStrength", "Физическая сила"]
];

const values = Object.freeze({
  maxHealth: 17,
  maxStamina: 12,
  resolve: 0,
  initiative: -3,
  meleeSkill: 1.25,
  rangedSkill: 9,
  meleeDefense: 6,
  rangedDefense: 28,
  physicalStrength: 42
});

function expectRejection(input, reason, attribute) {
  const before = Object.getOwnPropertyDescriptors(input);
  const error = { ok: false, reason, attribute };
  assert.deepEqual(validateBaseHeroAttributes(input), error);
  assert.deepEqual(createBaseHeroAttributes(input), error);
  assert.deepEqual(Object.getOwnPropertyDescriptors(input), before);
}

test("TECH-5.1.1.1 перечень содержит девять уникальных характеристик в утверждённом порядке", () => {
  assert.deepEqual(Object.entries(BASE_HERO_ATTRIBUTES), expected);
  assert.equal(Object.isFrozen(BASE_HERO_ATTRIBUTES), true);
});

test("TECH-5.1.1.1 создание сохраняет точные значения независимо от порядка входных ключей", () => {
  const input = Object.fromEntries(Object.entries(values).reverse());
  const before = { ...input };
  assert.deepEqual(validateBaseHeroAttributes(input), { ok: true });
  const result = createBaseHeroAttributes(input);
  assert.deepEqual(result, { ok: true, attributes: values });
  assert.deepEqual(
    Object.keys(result.attributes),
    expected.map(([id]) => id)
  );
  assert.deepEqual(input, before);
  assert.notEqual(result.attributes, input);
});

test("TECH-5.1.1.1 фабрика читает каждую характеристику один раз и копирует проверенное значение", () => {
  for (const [id] of expected) {
    let reads = 0;
    const input = Object.freeze({
      ...values,
      get [id]() {
        return ++reads === 1 ? values[id] : NaN;
      }
    });
    const result = createBaseHeroAttributes(input);
    assert.equal(reads, 1, id);
    assert.equal(result.ok, true, id);
    assert.equal(result.attributes[id], values[id], id);
    assert.deepEqual(validateBaseHeroAttributes(result.attributes), { ok: true }, id);
  }
});

test("TECH-5.1.1.1 первое невалидное значение отклоняется без повторного чтения и частичной копии", () => {
  for (const check of [createBaseHeroAttributes, validateBaseHeroAttributes]) {
    let reads = 0;
    const input = Object.freeze({
      ...values,
      get maxHealth() {
        return ++reads === 1 ? NaN : 17;
      }
    });
    const before = Object.getOwnPropertyDescriptors(input);
    const result = check(input);
    assert.equal(reads, 1, check.name);
    assert.deepEqual(result, { ok: false, reason: "invalid-attribute-value", attribute: "maxHealth" });
    assert.deepEqual(Object.getOwnPropertyDescriptors(input), before);
  }
});

test("TECH-5.1.1.1 валидатор читает каждую характеристику один раз и возвращает только статус", () => {
  const input = {};
  const reads = {};
  for (const [id] of expected) {
    reads[id] = 0;
    Object.defineProperty(input, id, {
      enumerable: true,
      get() {
        reads[id] += 1;
        return reads[id] === 1 ? values[id] : NaN;
      }
    });
  }

  assert.deepEqual(validateBaseHeroAttributes(Object.freeze(input)), { ok: true });
  for (const [id] of expected) {
    assert.equal(reads[id], 1, id);
  }
});

test("TECH-5.1.1.1 каждое из девяти полей обязательно и должно принадлежать самому набору", () => {
  for (const [id] of expected) {
    const input = { ...values };
    delete input[id];
    expectRejection(input, "missing-attribute", id);
    expectRejection(
      Object.create({ [id]: values[id] }, Object.getOwnPropertyDescriptors(input)),
      "missing-attribute",
      id
    );
  }
});

test("TECH-5.1.1.1 посторонние поля отклоняются внутри набора и сохраняются снаружи", () => {
  const hero = { health: 3, stamina: 2, equipment: "hook", baseAttributes: { ...values } };
  const before = structuredClone(hero);
  assert.equal(createBaseHeroAttributes(hero.baseAttributes).ok, true);
  assert.deepEqual(hero, before);
  for (const id of ["health", "stamina", "morale", "actionPoints", "weaponMastery", "toString", "__proto__"]) {
    expectRejection({ ...values, [id]: 7 }, "unknown-attribute", id);
  }
  const hidden = Object.defineProperty({ ...values }, "bonus", { value: 4 });
  expectRejection(hidden, "unknown-attribute", "bonus");
  const key = Symbol("effect");
  expectRejection({ ...values, [key]: 3 }, "unknown-attribute", key);
});

test("TECH-5.1.1.1 каждое поле принимает только конечное число без приведения типов", () => {
  for (const [id] of expected) {
    for (const value of ["12", null, NaN, Infinity, -Infinity, undefined, true, {}, [1], 1n]) {
      expectRejection({ ...values, [id]: value }, "invalid-attribute-value", id);
    }
  }
});

test("TECH-5.1.1.1 некорректная форма входа возвращает ошибку без частичного результата", () => {
  for (const input of [undefined, null, 1, "hero", [], Object.assign([], values)]) {
    const error = { ok: false, reason: "invalid-attributes" };
    assert.deepEqual(validateBaseHeroAttributes(input), error);
    assert.deepEqual(createBaseHeroAttributes(input), error);
  }
});

test("TECH-5.1.1.1 два героя из одного набора изменяются независимо", () => {
  const input = { ...values };
  const first = createBaseHeroAttributes(input).attributes;
  const second = createBaseHeroAttributes(input).attributes;
  assert.notEqual(first, second);
  first.maxHealth = 22;
  assert.deepEqual(second, values);
  assert.deepEqual(input, values);
  input.initiative = 5;
  assert.equal(first.initiative, values.initiative);
  assert.equal(second.initiative, values.initiative);
});

test("TECH-5.1.1.1 повторное создание в Node.js воспроизводимо без случайных чисел", t => {
  t.mock.method(Math, "random", () => assert.fail("Модель вызвала генератор случайных чисел"));
  const first = createBaseHeroAttributes(values);
  const second = createBaseHeroAttributes(values);
  assert.deepEqual(first, second);
  assert.notEqual(first.attributes, second.attributes);
});
