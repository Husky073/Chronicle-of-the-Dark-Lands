(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { BASE_HERO_ATTRIBUTES } = require("./hero-attributes.js");
  const ATTRIBUTES = Object.keys(BASE_HERO_ATTRIBUTES);
  const PAGE_COUNT = 6;
  const EMPTY_PAGE = Object.fromEntries(ATTRIBUTES.map(attribute => [attribute, 0]));

  // Предварительный перебор исключает повторные броски даже при постоянном источнике.
  function rankOneOrders(available, order = []) {
    if (available.length === 0) return [order];
    const orders = [];
    for (const position of available) {
      if (position === order.length) continue;
      const remaining = available.filter(other => other !== position);
      orders.push(...rankOneOrders(remaining, [...order, position]));
    }
    return orders;
  }

  const RANK_ONE_ORDERS = rankOneOrders(Array.from({ length: PAGE_COUNT }, (_, index) => index));

  function randomIndex(length, random) {
    const roll = random();
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) return -1;
    return Math.floor(roll * length);
  }

  function shuffled(values, random) {
    const result = values.slice();
    for (let index = result.length - 1; index > 0; index--) {
      const other = randomIndex(index + 1, random);
      if (other < 0) return null;
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function generateStartingTalentBook(random) {
    if (typeof random !== "function") return { ok: false, reason: "invalid-random-source" };
    const attributes = shuffled(ATTRIBUTES, random);
    if (!attributes) return { ok: false, reason: "invalid-random-value" };

    const order = RANK_ONE_ORDERS[randomIndex(RANK_ONE_ORDERS.length, random)];
    if (!order) return { ok: false, reason: "invalid-random-value" };

    const pairs = attributes.slice(PAGE_COUNT);
    const rankTwo = shuffled([...pairs, ...pairs], random);
    if (!rankTwo) return { ok: false, reason: "invalid-random-value" };

    const pages = order.map((one, index) => ({
      ...EMPTY_PAGE,
      [attributes[index]]: 3,
      [rankTwo[index]]: 2,
      [attributes[one]]: 1
    }));
    return { ok: true, pages };
  }

  function readPage(page) {
    if (page === null || typeof page !== "object" || Array.isArray(page)) {
      return { ok: false, reason: "invalid-page" };
    }
    const ranks = {};
    const remaining = new Set([1, 2, 3]);
    for (const attribute of ATTRIBUTES) {
      if (!Object.hasOwn(page, attribute)) return { ok: false, reason: "missing-attribute", attribute };
      const rank = page[attribute];
      if (!Number.isInteger(rank) || rank < 0 || rank > 3) return { ok: false, reason: "invalid-rank", attribute };
      if (rank !== 0 && !remaining.delete(rank)) return { ok: false, reason: "duplicate-rank", attribute };
      ranks[attribute] = rank;
    }
    for (const attribute of Reflect.ownKeys(page)) {
      if (!Object.hasOwn(BASE_HERO_ATTRIBUTES, attribute)) return { ok: false, reason: "unknown-attribute", attribute };
    }
    if (remaining.size) return { ok: false, reason: "missing-rank" };
    return { ok: true, ranks };
  }

  function validateStartingTalentPage(page) {
    const result = readPage(page);
    return result.ok ? { ok: true } : result;
  }

  function validateStartingTalentBook(pages) {
    if (!Array.isArray(pages) || pages.length !== PAGE_COUNT) return { ok: false, reason: "invalid-book" };
    const counts = { ...EMPTY_PAGE };
    const sums = { ...EMPTY_PAGE };
    for (let index = 0; index < PAGE_COUNT; index++) {
      const page = Object.hasOwn(pages, index) ? pages[index] : undefined;
      const result = readPage(page);
      if (!result.ok) return { ...result, page: index + 1 };
      for (const attribute of ATTRIBUTES) {
        const rank = result.ranks[attribute];
        if (rank > 0) counts[attribute]++;
        sums[attribute] += rank;
      }
    }
    for (const attribute of ATTRIBUTES) {
      if (counts[attribute] !== 2) return { ok: false, reason: "invalid-attribute-count", attribute };
      if (sums[attribute] !== 4) return { ok: false, reason: "invalid-attribute-sum", attribute };
    }
    return { ok: true };
  }

  module.exports = { generateStartingTalentBook, validateStartingTalentPage, validateStartingTalentBook };
});
