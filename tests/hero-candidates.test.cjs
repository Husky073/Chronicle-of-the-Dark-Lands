"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createCandidateBook, validateCandidateBook, restoreCandidateBook } = require("../src/core/hero-candidates.js");
const { createStartingAttributes } = require("../src/core/starting-attributes.js");
const { proposal, proposals, evaluateEquipment } = require("./fixtures/hero-candidates.cjs");

function createBook(source = proposals(), evaluate = evaluateEquipment) {
  const result = createCandidateBook(source, evaluate);
  assert.equal(result.ok, true);
  return result.book;
}

function candidate({ steps }) {
  const { attributes } = createStartingAttributes(steps);
  return { attributes, equipment: evaluateEquipment(attributes) };
}

function expectBookError(data, reason, page) {
  const before = structuredClone(data);
  const error = { ok: false, reason, page };
  assert.deepEqual(validateCandidateBook(data.candidates), error);
  assert.deepEqual(restoreCandidateBook(data), error);
  assert.deepEqual(structuredClone(data), before);
}

function checkMissingEntry(list, index, kind, check) {
  const entry = list[index];
  delete list[index];
  let reads = 0;
  if (kind !== "missing") {
    const prototype = Object.create(Array.prototype);
    if (kind === "inherited") {
      prototype[index] = entry;
    } else {
      Object.defineProperty(prototype, index, {
        get() {
          reads++;
          return entry;
        }
      });
    }
    Object.setPrototypeOf(list, prototype);
  }
  const prototype = Object.getPrototypeOf(list);
  const prototypeFields = Object.getOwnPropertyDescriptors(prototype);
  const fields = Object.getOwnPropertyDescriptors(list);
  const before = structuredClone(list);
  check();
  assert.equal(reads, 0);
  assert.equal(Object.getPrototypeOf(list), prototype);
  assert.deepEqual(Object.getOwnPropertyDescriptors(prototype), prototypeFields);
  assert.deepEqual(Object.getOwnPropertyDescriptors(list), fields);
  assert.deepEqual(structuredClone(list), before);
}

test("TECH-5.1.1.2 пропуск любой страницы отклоняется даже при записи в прототипе", () => {
  for (const kind of ["missing", "inherited", "getter"]) {
    for (let index = 0; index < 6; index++) {
      const data = createBook().snapshot();
      checkMissingEntry(data.candidates, index, kind, () => {
        expectBookError(data, "invalid-candidate", index + 1);
      });
    }
  }
});

test("TECH-5.1.1.2 пропуск любого комплекта отклоняется на открытой и закрытой страницах", () => {
  for (const kind of ["missing", "inherited", "getter"]) {
    for (const page of [1, 6]) {
      for (let index = 0; index < 3; index++) {
        const data = createBook().snapshot();
        const equipment = data.candidates[page - 1].equipment;
        checkMissingEntry(equipment, index, kind, () => {
          expectBookError(data, "invalid-equipment", page);
        });
      }
    }
  }
});

test("TECH-5.1.1.2 пропуск в оценке указывает исходный номер предложения после отказа", () => {
  const source = [proposal("X1"), ...proposals()];
  const before = structuredClone(source);
  for (const kind of ["missing", "inherited", "getter"]) {
    for (let index = 0; index < 3; index++) {
      const equipment = evaluateEquipment(candidate(proposal("A")).attributes);
      checkMissingEntry(equipment, index, kind, () => {
        assert.deepEqual(
          createCandidateBook(source, () => equipment),
          {
            ok: false,
            reason: "invalid-equipment",
            proposal: 2
          }
        );
      });
    }
  }
  assert.deepEqual(source, before);
});

const charge = { id: "sword", tactic: "charge", available: true };
const counter = { id: "sword", tactic: "counter", available: true };
const shield = { id: "shield", tactic: "charge", available: true };
const unavailable = { id: "bow", tactic: "shoot", available: false, reason: "unavailable" };

test("TECH-5.1.1.2 одна пара должна различаться и комплектом, и тактикой", () => {
  for (const equipment of [
    [charge, counter],
    [charge, shield],
    [charge, counter, unavailable],
    [charge, shield, unavailable]
  ]) {
    assert.deepEqual(
      createCandidateBook(proposals(), () => equipment),
      {
        ok: false,
        reason: "insufficient-candidates",
        found: 0
      }
    );
    for (const page of [1, 6]) {
      const data = createBook().snapshot();
      data.candidates[page - 1].equipment = equipment;
      expectBookError(data, "insufficient-tactics", page);
    }
  }
});

test("TECH-5.1.1.2 подходящая пара работает в обоих порядках и во всех шести перестановках тройки", () => {
  const orders = [
    [counter, shield],
    [shield, counter],
    [charge, counter, shield],
    [charge, shield, counter],
    [counter, charge, shield],
    [counter, shield, charge],
    [shield, charge, counter],
    [shield, counter, charge]
  ];
  for (const order of orders) {
    const equipment = [...order, unavailable];
    const before = structuredClone(equipment);
    const data = createBook(proposals(), () => equipment).snapshot();
    assert.deepEqual(validateCandidateBook(data.candidates), { ok: true });
    const restored = restoreCandidateBook(data).book.snapshot();
    for (const page of [...data.candidates, ...restored.candidates]) assert.deepEqual(page.equipment, before);
    assert.deepEqual(equipment, before);
  }
});

test("TECH-5.1.1.2 пропуск A с двумя тактиками одного комплекта сохраняет пять перебросов", () => {
  const source = proposals();
  const extra = { steps: { ...proposal("B").steps, resolve: 3, initiative: 1 } };
  function evaluate(attributes) {
    const equipment = evaluateEquipment(attributes);
    if (attributes.maxHealth === 75) equipment[1].id = equipment[0].id;
    return equipment;
  }
  assert.deepEqual(createCandidateBook(source, evaluate), { ok: false, reason: "insufficient-candidates", found: 5 });
  const book = createBook([...source, extra], evaluate);
  const expected = [...source.slice(1), extra].map(candidate);
  assert.deepEqual(book.snapshot().candidates, expected);
  assert.deepEqual(book.getView(), { opened: 1, selected: 1, remaining: 5, candidates: [expected[0]] });
});

test("TECH-5.1.1.2 повреждённая запись после подходящей пары отклоняется при всех проверках", () => {
  const data = createBook().snapshot();
  const equipment = data.candidates[5].equipment;
  delete equipment[2].reason;
  const before = structuredClone(data);
  expectBookError(data, "invalid-equipment", 6);
  assert.deepEqual(
    createCandidateBook(proposals(), () => equipment),
    {
      ok: false,
      reason: "invalid-equipment",
      proposal: 1
    }
  );
  assert.deepEqual(data, before);
});

test("TECH-5.1.1.2 пропуск дубликата A и неподходящих наборов сохраняет A–F и пять перебросов", () => {
  const [a, ...rest] = proposals();
  const duplicate = {
    id: "copy",
    steps: Object.fromEntries(Object.entries(a.steps).reverse()),
    talents: { maxHealth: 3 },
    equipment: [{ id: "different" }]
  };
  const source = [proposal("X1"), a, duplicate, proposal("X2"), ...rest, proposal("D")];
  const before = structuredClone(source);
  const evaluated = [];
  const book = createBook(source, attributes => {
    evaluated.push(attributes);
    return evaluateEquipment(attributes);
  });
  const expected = proposals().map(candidate);
  assert.deepEqual(
    evaluated,
    expected.map(item => item.attributes)
  );
  assert.deepEqual(source, before);
  assert.deepEqual(book.getView(), { opened: 1, selected: 1, remaining: 5, candidates: [expected[0]] });
  assert.deepEqual(book.snapshot().candidates, expected);
  assert.deepEqual(validateCandidateBook(book.snapshot().candidates), { ok: true });
});

test("TECH-5.1.1.2 порядок предложений задаёт порядок страниц, совпадение отдельных значений допустимо", () => {
  const source = proposals().reverse();
  const book = createBook(source);
  assert.deepEqual(book.snapshot().candidates, source.map(candidate));
  assert.deepEqual(book.getView().candidates, [candidate(proposal("F"))]);
});

test("TECH-5.1.1.2 готовая книга отклоняет совпадение первой и шестой страниц при разных метаданных", () => {
  const data = createBook().snapshot();
  const first = data.candidates[0];
  data.candidates[5] = {
    id: "different",
    attributes: Object.fromEntries(Object.entries(first.attributes).reverse()),
    talents: { meleeSkill: 3 },
    equipment: data.candidates[5].equipment
  };
  const before = structuredClone(data);
  const error = { ok: false, reason: "duplicate-candidate", page: 6 };
  assert.deepEqual(validateCandidateBook(data.candidates), error);
  assert.deepEqual(restoreCandidateBook(data), error);
  assert.deepEqual(data, before);
});

test("TECH-5.1.1.2 допуск требует двух пригодных тактик конкретного героя", () => {
  const [first, second, locked] = evaluateEquipment(candidate(proposal("A")).attributes);
  const source = proposals();
  const data = createBook().snapshot();
  for (const equipment of [[], [first], [first, locked], [first, { ...second, tactic: first.tactic }, locked]]) {
    data.candidates[0].equipment = equipment;
    assert.deepEqual(validateCandidateBook(data.candidates), { ok: false, reason: "insufficient-tactics", page: 1 });
    assert.deepEqual(
      createCandidateBook(source, attributes => {
        return attributes.maxHealth === 75 ? equipment : evaluateEquipment(attributes);
      }),
      { ok: false, reason: "insufficient-candidates", found: 5 }
    );
  }
  data.candidates[0].equipment = [first, second, locked];
  assert.deepEqual(validateCandidateBook(data.candidates), { ok: true });
  assert.deepEqual(restoreCandidateBook(data).book.getView().candidates[0].equipment, [first, second, locked]);
});

test("TECH-5.1.1.2 пропуск непригодного кандидата не расходует переброс и не переносит чужую оценку", () => {
  const source = [proposal("D"), ...proposals().filter(item => item.id !== "D")];
  const unique = { id: "extra", steps: { ...proposal("B").steps, resolve: 3, initiative: 1 } };
  const book = createBook([...source, unique], attributes => {
    const equipment = evaluateEquipment(attributes);
    return attributes.maxHealth === 80 ? equipment.slice(0, 1) : equipment;
  });
  const expected = [...source.slice(1), unique].map(candidate);
  assert.deepEqual(book.snapshot().candidates, expected);
  assert.deepEqual(book.getView(), { opened: 1, selected: 1, remaining: 5, candidates: [expected[0]] });
});

test("TECH-5.1.1.2 исчерпание конечного источника не возвращает частичную книгу", () => {
  for (const [source, found] of [
    [[], 0],
    [proposals().slice(0, 5), 5],
    [Array(10000).fill(proposal("A")), 1]
  ]) {
    assert.deepEqual(createCandidateBook(source, evaluateEquipment), {
      ok: false,
      reason: "insufficient-candidates",
      found
    });
  }
  assert.deepEqual(createCandidateBook(null, evaluateEquipment), { ok: false, reason: "invalid-source" });
  assert.deepEqual(createCandidateBook(proposals()), { ok: false, reason: "invalid-evaluator" });
});

test("TECH-5.1.1.2 ошибочная оценка снаряжения отклоняется с указанием позиции", () => {
  const [first, second, locked] = evaluateEquipment(candidate(proposal("A")).attributes);
  for (const offer of [
    null,
    {},
    { ...first, id: "" },
    { ...first, tactic: " " },
    { ...first, available: 1 },
    { ...locked, reason: "" },
    { ...locked, reason: undefined }
  ]) {
    const equipment = [first, second, offer];
    assert.deepEqual(
      createCandidateBook(proposals(), () => equipment),
      {
        ok: false,
        reason: "invalid-equipment",
        proposal: 1
      }
    );
    const data = createBook().snapshot();
    data.candidates[2].equipment = equipment;
    assert.deepEqual(restoreCandidateBook(data), { ok: false, reason: "invalid-equipment", page: 3 });
  }
  assert.deepEqual(
    createCandidateBook(proposals(), () => null),
    { ok: false, reason: "invalid-equipment", proposal: 1 }
  );
});

test("TECH-5.1.1.2 четыре открытые страницы и выбор B восстанавливаются без повторного обращения к источникам", t => {
  t.mock.method(Math, "random", () => assert.fail("Перелистывание не должно генерировать случайные числа"));
  let calls = 0;
  const source = proposals();
  const book = createBook(source, attributes => {
    calls++;
    return evaluateEquipment(attributes);
  });
  assert.equal(calls, 6);
  source.length = 0;
  for (let page = 2; page <= 4; page++) {
    assert.deepEqual(book.reroll(), { ok: true });
    assert.equal(book.getView().selected, page);
  }
  assert.deepEqual(book.select(2), { ok: true });
  const expected = proposals().map(candidate);
  const before = { opened: 4, selected: 2, remaining: 2, candidates: expected.slice(0, 4) };
  const data = JSON.parse(JSON.stringify(book.snapshot()));
  assert.deepEqual(data, { opened: 4, selected: 2, candidates: expected });
  const restored = restoreCandidateBook(data).book;
  assert.deepEqual(book.getView(), before);
  assert.deepEqual(restored.getView(), before);
  assert.deepEqual(book.reroll(), { ok: true });
  assert.deepEqual(restored.reroll(), { ok: true });
  assert.deepEqual(restored.getView(), { opened: 5, selected: 5, remaining: 1, candidates: expected.slice(0, 5) });
  assert.deepEqual(restored.snapshot(), book.snapshot());
  assert.equal(calls, 6);
});

test("TECH-5.1.1.2 закрытый выбор и седьмая страница отклоняются без изменения состояния", () => {
  const book = createBook();
  const initial = book.snapshot();
  assert.deepEqual(book.select(2), { ok: false, reason: "page-not-open" });
  for (const page of [0, -1, 1.5, "1", null, NaN, 7]) {
    assert.deepEqual(book.select(page), { ok: false, reason: "invalid-page" });
  }
  assert.deepEqual(book.snapshot(), initial);
  for (let page = 2; page <= 6; page++) {
    assert.deepEqual(book.reroll(), { ok: true });
    assert.deepEqual(book.getView(), {
      opened: page,
      selected: page,
      remaining: 6 - page,
      candidates: initial.candidates.slice(0, page)
    });
    assert.deepEqual(book.select(1), { ok: true });
    assert.equal(book.getView().remaining, 6 - page);
  }
  const full = book.snapshot();
  assert.deepEqual(book.reroll(), { ok: false, reason: "no-rerolls-left" });
  assert.deepEqual(book.snapshot(), full);
  assert.deepEqual(book.select(6), { ok: true });
  assert.equal(book.getView().remaining, 0);
});

test("TECH-5.1.1.2 книги, исходные данные, оценки, снимки и открытые страницы независимы", () => {
  const source = proposals();
  const shared = evaluateEquipment(candidate(proposal("A")).attributes);
  const evaluate = attributes => {
    attributes.maxHealth = 0;
    return shared;
  };
  const first = createBook(source, evaluate);
  const second = createBook(source, evaluate);
  const data = first.snapshot();
  const restored = restoreCandidateBook(data).book;
  const original = structuredClone(data);
  const visible = first.getView();
  source[0].steps.maxHealth = 0;
  shared[2].reason = "changed";
  visible.candidates[0].attributes.maxHealth = 0;
  visible.candidates[0].equipment[0].available = false;
  data.candidates[5].attributes.maxHealth = 0;
  data.candidates[0].equipment[2].reason = "changed";
  assert.equal(original.candidates[0].attributes.maxHealth, 75);
  for (const book of [first, second, restored]) assert.deepEqual(book.snapshot(), original);
  first.reroll();
  second.reroll();
  second.reroll();
  first.select(1);
  second.select(2);
  assert.deepEqual([first.getView().selected, second.getView().selected, restored.getView().selected], [1, 2, 1]);
  assert.deepEqual([first.getView().remaining, second.getView().remaining, restored.getView().remaining], [4, 3, 5]);
  assert.deepEqual(first.snapshot().candidates, second.snapshot().candidates);
});

test("TECH-5.1.1.2 восстановление отклоняет повреждённый выбор, число страниц и закрытого кандидата", () => {
  const data = createBook().snapshot();
  for (const opened of [0, 7, 1.5, "2", null]) {
    assert.deepEqual(restoreCandidateBook({ ...data, opened }), { ok: false, reason: "invalid-opened" });
  }
  for (const selected of [0, 2, 1.5, "1", null]) {
    assert.deepEqual(restoreCandidateBook({ ...data, selected }), { ok: false, reason: "invalid-selection" });
  }
  for (const candidates of [null, data.candidates.slice(1), [...data.candidates, data.candidates[0]]]) {
    assert.deepEqual(restoreCandidateBook({ ...data, candidates }), { ok: false, reason: "invalid-book" });
  }
  data.candidates[4].attributes.meleeSkill = 67;
  assert.deepEqual(restoreCandidateBook(data), { ok: false, reason: "off-scale", attribute: "meleeSkill", page: 5 });
  delete data.candidates[4];
  assert.deepEqual(restoreCandidateBook(data), { ok: false, reason: "invalid-candidate", page: 5 });
  assert.deepEqual(restoreCandidateBook(null), { ok: false, reason: "invalid-snapshot" });
});
