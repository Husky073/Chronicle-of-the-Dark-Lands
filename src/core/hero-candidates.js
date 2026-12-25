(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { createStartingAttributes, copyStartingAttributes } = require("./starting-attributes.js");
  const PAGE_COUNT = 6;

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function copyEquipment(offers) {
    if (!Array.isArray(offers)) return { ok: false, reason: "invalid-equipment" };
    const equipment = [];
    const ids = new Set();
    const tactics = new Set();
    for (let index = 0; index < offers.length; index++) {
      if (!Object.hasOwn(offers, index)) return { ok: false, reason: "invalid-equipment" };
      const offer = offers[index];
      if (!offer || typeof offer !== "object" || Array.isArray(offer)) {
        return { ok: false, reason: "invalid-equipment" };
      }
      const { id, tactic, available, reason } = offer;
      if (!isNonEmptyString(id) || !isNonEmptyString(tactic) || typeof available !== "boolean") {
        return { ok: false, reason: "invalid-equipment" };
      }
      if (available) {
        ids.add(id);
        tactics.add(tactic);
        equipment.push({ id, tactic, available });
      } else {
        if (!isNonEmptyString(reason)) return { ok: false, reason: "invalid-equipment" };
        equipment.push({ id, tactic, available, reason });
      }
    }
    // Если одна запись отличается от первой только по id, а другая только по tactic,
    // то эти две записи образуют подходящую пару.
    if (ids.size < 2 || tactics.size < 2) return { ok: false, reason: "insufficient-tactics" };
    return { ok: true, equipment };
  }

  function copyCandidates(candidates) {
    if (!Array.isArray(candidates) || candidates.length !== PAGE_COUNT) {
      return { ok: false, reason: "invalid-book" };
    }
    const seen = new Set();
    const copies = [];
    for (let index = 0; index < PAGE_COUNT; index++) {
      const page = index + 1;
      if (!Object.hasOwn(candidates, index)) return { ok: false, reason: "invalid-candidate", page };
      const candidate = candidates[index];
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        return { ok: false, reason: "invalid-candidate", page };
      }
      const result = copyStartingAttributes(candidate.attributes);
      if (!result.ok) return { ...result, page };
      const key = JSON.stringify(result.attributes);
      if (seen.has(key)) return { ok: false, reason: "duplicate-candidate", page };
      seen.add(key);
      const evaluation = copyEquipment(candidate.equipment);
      if (!evaluation.ok) return { ...evaluation, page };
      copies.push({ attributes: result.attributes, equipment: evaluation.equipment });
    }
    return { ok: true, candidates: copies };
  }

  function validateCandidateBook(candidates) {
    const result = copyCandidates(candidates);
    return result.ok ? { ok: true } : result;
  }

  function copyCandidate({ attributes, equipment }) {
    return { attributes: { ...attributes }, equipment: equipment.map(offer => ({ ...offer })) };
  }

  function createSession(candidates, opened, selected) {
    function getView() {
      return {
        opened,
        selected,
        remaining: PAGE_COUNT - opened,
        candidates: candidates.slice(0, opened).map(copyCandidate)
      };
    }

    function snapshot() {
      return { opened, selected, candidates: candidates.map(copyCandidate) };
    }

    function reroll() {
      if (opened === PAGE_COUNT) return { ok: false, reason: "no-rerolls-left" };
      opened++;
      selected = opened;
      return { ok: true };
    }

    function select(page) {
      if (!Number.isInteger(page) || page < 1 || page > PAGE_COUNT) return { ok: false, reason: "invalid-page" };
      if (page > opened) return { ok: false, reason: "page-not-open" };
      selected = page;
      return { ok: true };
    }

    return { ok: true, book: { getView, snapshot, reroll, select } };
  }

  function createCandidateBook(proposals, evaluateEquipment) {
    if (!Array.isArray(proposals)) return { ok: false, reason: "invalid-source" };
    if (typeof evaluateEquipment !== "function") return { ok: false, reason: "invalid-evaluator" };
    const candidates = [];
    const seen = new Set();
    const length = proposals.length;
    for (let index = 0; index < length; index++) {
      const result = createStartingAttributes(proposals[index]?.steps);
      if (!result.ok) continue;
      const key = JSON.stringify(result.attributes);
      if (seen.has(key)) continue;
      const evaluation = copyEquipment(evaluateEquipment({ ...result.attributes }));
      if (!evaluation.ok) {
        if (evaluation.reason === "insufficient-tactics") continue;
        return { ...evaluation, proposal: index + 1 };
      }
      seen.add(key);
      candidates.push({ attributes: result.attributes, equipment: evaluation.equipment });
      if (candidates.length === PAGE_COUNT) return createSession(candidates, 1, 1);
    }
    return { ok: false, reason: "insufficient-candidates", found: candidates.length };
  }

  function restoreCandidateBook(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "invalid-snapshot" };
    const { candidates, opened, selected } = data;
    if (!Number.isInteger(opened) || opened < 1 || opened > PAGE_COUNT) {
      return { ok: false, reason: "invalid-opened" };
    }
    if (!Number.isInteger(selected) || selected < 1 || selected > opened) {
      return { ok: false, reason: "invalid-selection" };
    }
    const result = copyCandidates(candidates);
    if (!result.ok) return result;
    return createSession(result.candidates, opened, selected);
  }

  module.exports = { createCandidateBook, validateCandidateBook, restoreCandidateBook };
});
