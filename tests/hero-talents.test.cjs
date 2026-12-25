"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { BASE_HERO_ATTRIBUTES, createBaseHeroAttributes } = require("../src/core/hero-attributes.js");
const {
  generateStartingTalentBook,
  validateStartingTalentPage,
  validateStartingTalentBook
} = require("../src/core/hero-talents.js");

const attributes = Object.keys(BASE_HERO_ATTRIBUTES);

function referenceBook() {
  const empty = Object.fromEntries(attributes.map(attribute => [attribute, 0]));
  return [
    { ...empty, physicalStrength: 3, maxHealth: 2, meleeDefense: 1 },
    { ...empty, meleeSkill: 3, maxStamina: 2, physicalStrength: 1 },
    { ...empty, rangedSkill: 3, rangedDefense: 2, meleeSkill: 1 },
    { ...empty, resolve: 3, maxHealth: 2, rangedSkill: 1 },
    { ...empty, initiative: 3, maxStamina: 2, resolve: 1 },
    { ...empty, meleeDefense: 3, rangedDefense: 2, initiative: 1 }
  ];
}

function checkDistribution(pages) {
  assert.equal(pages.length, 6);
  for (const page of pages) {
    assert.deepEqual(Object.keys(page), attributes);
    assert.deepEqual(Object.values(page).sort(), [0, 0, 0, 0, 0, 0, 1, 2, 3]);
    assert.deepEqual(validateStartingTalentPage(page), { ok: true });
  }
  let total = 0;
  for (const attribute of attributes) {
    const ranks = pages.map(page => page[attribute]).filter(rank => rank > 0);
    assert.equal(ranks.length, 2, attribute);
    assert.equal(ranks[0] + ranks[1], 4, attribute);
    total += ranks[0] + ranks[1];
  }
  assert.equal(total, 36);
  assert.deepEqual(validateStartingTalentBook(pages), { ok: true });
}

function expectPageError(page, error) {
  const before = Object.getOwnPropertyDescriptors(Object(page));
  assert.deepEqual(validateStartingTalentPage(page), { ok: false, ...error });
  const pages = referenceBook();
  pages[0] = page;
  assert.deepEqual(validateStartingTalentBook(pages), { ok: false, ...error, page: 1 });
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object(page)), before);
}

test("TECH-5.1.1.3 контрольная книга содержит 36 звёзд и две отметки каждой характеристики", () => {
  const pages = referenceBook();
  const before = structuredClone(pages);
  checkDistribution(Object.freeze(pages.map(page => Object.freeze(page))));
  assert.deepEqual(pages, before);
});

test("TECH-5.1.1.3 страница отклоняет 2/2/2 и пропуск ранга", () => {
  const [page] = referenceBook();
  expectPageError(
    { ...page, physicalStrength: 2, meleeDefense: 2 },
    {
      reason: "duplicate-rank",
      attribute: "meleeDefense"
    }
  );
  expectPageError({ ...page, physicalStrength: 0 }, { reason: "missing-rank" });
});

test("TECH-5.1.1.3 обмен 3 и 1 на первой странице нарушает суммы по книге", () => {
  const pages = referenceBook();
  pages[0].physicalStrength = 1;
  pages[0].meleeDefense = 3;
  const before = structuredClone(pages);
  for (const page of pages) assert.deepEqual(validateStartingTalentPage(page), { ok: true });
  assert.equal(pages[0].physicalStrength + pages[1].physicalStrength, 2);
  assert.equal(pages[0].meleeDefense + pages[5].meleeDefense, 6);
  assert.deepEqual(validateStartingTalentBook(pages), {
    ok: false,
    reason: "invalid-attribute-sum",
    attribute: "meleeDefense"
  });
  assert.deepEqual(pages, before);
});

test("TECH-5.1.1.3 книга отклоняет одну и три отметки вместо двух", () => {
  const pages = referenceBook();
  pages[0].physicalStrength = 0;
  pages[0].initiative = 3;
  assert.deepEqual(validateStartingTalentPage(pages[0]), { ok: true });
  assert.deepEqual(validateStartingTalentBook(pages), {
    ok: false,
    reason: "invalid-attribute-count",
    attribute: "initiative"
  });
});

test("TECH-5.1.1.3 отклоняются неверная форма, длина и пропуск страницы", () => {
  const pages = referenceBook();
  for (const book of [null, undefined, {}, "book", pages.slice(1), [...pages, pages[0]]]) {
    assert.deepEqual(validateStartingTalentBook(book), { ok: false, reason: "invalid-book" });
  }
  delete pages[3];
  assert.deepEqual(validateStartingTalentBook(pages), { ok: false, reason: "invalid-page", page: 4 });
  for (const page of [undefined, null, 1, "page", [], Object.assign([], pages[0])]) {
    expectPageError(page, { reason: "invalid-page" });
  }
});

test("TECH-5.1.1.3 каждая характеристика обязательна даже при нуле, лишние ключи запрещены", () => {
  const [page] = referenceBook();
  for (const attribute of attributes) {
    const incomplete = { ...page };
    delete incomplete[attribute];
    expectPageError(incomplete, { reason: "missing-attribute", attribute });
    const inherited = Object.assign(Object.create({ [attribute]: page[attribute] }), incomplete);
    expectPageError(inherited, { reason: "missing-attribute", attribute });
  }
  for (const attribute of ["health", "toString", "__proto__", Symbol("talent")]) {
    expectPageError({ ...page, [attribute]: 0 }, { reason: "unknown-attribute", attribute });
  }
  const hidden = Object.defineProperty({ ...page }, "bonus", { value: 1 });
  expectPageError(hidden, { reason: "unknown-attribute", attribute: "bonus" });
});

test("TECH-5.1.1.3 ранг проверяется без преобразования и частичного результата", () => {
  const [page] = referenceBook();
  for (const attribute of attributes) {
    for (const rank of [-1, 1.5, 4, "3", null, NaN, Infinity, -Infinity, undefined, true, 3n]) {
      expectPageError({ ...page, [attribute]: rank }, { reason: "invalid-rank", attribute });
    }
  }
});

test("TECH-5.1.1.3 книга учитывает только проверенный ранг при однократном чтении", () => {
  const pages = referenceBook();
  let reads = 0;
  Object.defineProperty(pages[0], "physicalStrength", {
    get() {
      return ++reads === 1 ? 3 : NaN;
    }
  });
  assert.deepEqual(validateStartingTalentBook(pages), { ok: true });
  assert.equal(reads, 1);
});

test("TECH-5.1.1.3 одинаковый поток даёт одну раскладку при любом порядке чтения", t => {
  t.mock.method(Math, "random", () => assert.fail("Нужен переданный источник случайности"));
  const rolls = [0.1, 0.9, 0.5, 0.3, 0.7, 0.6, 0.2, 0.8, 0.4, 0, 0.9, 0.1, 0.2, 0.5];
  let draws = 0;
  const random = () => rolls[draws++ % rolls.length];
  const first = generateStartingTalentBook(random);
  assert.equal(first.ok, true);
  assert.equal(draws, rolls.length);
  const before = structuredClone(first.pages);
  const second = generateStartingTalentBook(random);
  assert.deepEqual(first, second);
  for (const index of [5, 0, 4, 2, 1, 3, 5]) {
    assert.deepEqual(first.pages[index], second.pages[index]);
    assert.deepEqual(validateStartingTalentPage(first.pages[index]), { ok: true });
  }
  checkDistribution(first.pages);
  assert.deepEqual(first.pages, before);
  assert.equal(draws, rolls.length * 2);
});

test("TECH-5.1.1.3 базовые значения не влияют на ранги, страницы и книги независимы", () => {
  const base = Object.fromEntries(attributes.map((attribute, index) => [attribute, index + 10]));
  const firstHero = createBaseHeroAttributes(base).attributes;
  const first = generateStartingTalentBook(() => 0.25);
  base.maxHealth = 99;
  const secondHero = createBaseHeroAttributes(base).attributes;
  const second = generateStartingTalentBook(() => 0.25);
  assert.deepEqual(first, second);
  const before = structuredClone(second.pages);
  first.pages[0].maxHealth = 4;
  assert.deepEqual(first.pages.slice(1), before.slice(1));
  assert.deepEqual(second.pages, before);
  assert.equal(firstHero.maxHealth, 10);
  assert.deepEqual(secondHero, base);
  assert.deepEqual(Object.keys(BASE_HERO_ATTRIBUTES), attributes);
});

test("TECH-5.1.1.3 постоянный источник завершает раскладку за 14 выборов", () => {
  for (const value of [0, 0.5, 1 - Number.EPSILON]) {
    let draws = 0;
    const result = generateStartingTalentBook(() => {
      assert.ok(++draws <= 14);
      return value;
    });
    assert.equal(draws, 14);
    assert.equal(result.ok, true);
    checkDistribution(result.pages);
  }
});

test("TECH-5.1.1.3 девятый выбор охватывает все 265 перестановок без совпадений", () => {
  const orders = new Set();
  for (let index = 0; index < 265; index++) {
    let draws = 0;
    const { pages } = generateStartingTalentBook(() => (++draws === 9 ? (index + 0.5) / 265 : 0));
    assert.deepEqual(validateStartingTalentBook(pages), { ok: true });
    const order = pages.map(page => attributes.find(attribute => page[attribute] === 1));
    orders.add(order.join(","));
  }
  assert.equal(orders.size, 265);
});

test("TECH-5.1.1.3 разные последовательности меняют распределение рангов по ключам и страницам", () => {
  const seen = Array.from({ length: 6 }, () => Object.fromEntries(attributes.map(attribute => [attribute, new Set()])));
  let state = 0x51a113;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  }
  for (let book = 0; book < 128; book++) {
    const result = generateStartingTalentBook(random);
    assert.equal(result.ok, true);
    checkDistribution(result.pages);
    for (const [index, page] of result.pages.entries()) {
      for (const attribute of attributes) seen[index][attribute].add(page[attribute]);
    }
  }
  for (const page of seen) {
    for (const attribute of attributes) assert.deepEqual(page[attribute], new Set([0, 1, 2, 3]), attribute);
  }
});

test("TECH-5.1.1.3 неверный источник или бросок прерывает генерацию без повторов", () => {
  for (const source of [undefined, null, 0, {}]) {
    assert.deepEqual(generateStartingTalentBook(source), { ok: false, reason: "invalid-random-source" });
  }
  for (const value of [-1, 1, NaN, Infinity, "0.5", null]) {
    for (const position of [1, 9, 14]) {
      let draws = 0;
      const result = generateStartingTalentBook(() => (++draws === position ? value : 0.5));
      assert.deepEqual(result, { ok: false, reason: "invalid-random-value" });
      assert.equal(draws, position);
    }
  }
});
