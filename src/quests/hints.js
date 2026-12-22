(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { expeditionDecisionRequired, eventAt } = require("../expedition/events.js");
  const { canDepart } = require("../expedition/expedition.js");
  const { routeBlocked, links, routeToPoints } = require("../expedition/movement.js");
  const { regions, currentMap } = require("../map/data.js");
  const { hubSpotSection, hubForRegion } = require("../settlements/model.js");

  function questHintPoints(game, target, scene = game.view) {
    if (!target) return [];
    if (scene === "world-map") return ["locationMap"];
    if (scene === "camp") {
      if (target.campSection) return [hubSpotSection(game, target.campSection), target.campSection];
      if (!canDepart(game)) return ["fire"];
      return [hubForRegion(game.region).id === "village" ? "locationMap" : "worldMap"];
    }
    if (scene === "location-map") {
      if (target.campSection) return ["camp"];
      if (target.explore) return Object.keys(regions);
      return Object.entries(target.sites ?? {}).filter(([, points]) => points.length).map(([region]) => region);
    }
    if (scene === "prologue") return target.sites?.prologue ?? [];
    if (scene === "region") {
      if (expeditionDecisionRequired(game)) return [];
      if (target.explore) {
        return [...game.explored].filter(id => {
          const event = eventAt(game, id);
          return !game.resolved.has(id) && (event?.metal || event?.enemy);
        });
      }
      const points = target.sites?.[game.region];
      if (points?.length) return points;
      const exit = currentMap(game).exit;
      return game.point === exit ? [exit, "return"] : [exit];
    }
    return [];
  }

  function nextQuestStep(game, scene, points, { actions, pins, spots }, workshopAction) {
    if (expeditionDecisionRequired(game)) return null;
    if (workshopAction) return workshopAction;
    if (scene === "settlement") return null;
    const findAction = (action, value) => actions.find(control =>
      control.action === action && (value === undefined || control.value === value)
    );
    const primary = actions.find(control => control.primary);

    if (scene === "camp") {
      const spot = spots.find(control => points.includes(control.campSection))
        ?? (!canDepart(game) ? spots.find(control => control.campSection === "fire") : null);
      if (spot && spot.campSection !== game.campSection) return spot;
      return actions.find(control => control.action === "hubSection" && points.includes(control.value))
        ?? (points.includes("locationMap") ? findAction("locationMap") : null)
        ?? primary ?? findAction("worldMap") ?? findAction("locationMap");
    }
    if (scene === "location-map" && points.length && !points.includes(game.selected)) {
      if (points.includes("camp")) return findAction("camp");
      const pin = pins.find(control => points.includes(control.value));
      if (pin) return pin;
    }
    if (scene !== "prologue" && scene !== "region") return primary ?? actions[0];

    const map = currentMap(game);
    const goals = points.filter(point => Object.hasOwn(map.points, point));
    const canTravel = edge => !routeBlocked(game, edge.kind)
      && (edge.light < game.light || (edge.light === game.light && edge.to === map.exit));
    const linksFromHere = links(game, game.point, map).filter(canTravel);
    const selectPoint = point => findAction("select", point) ?? pins.find(control => control.value === point);

    if (points.includes("return")) return findAction("return");
    const clear = findAction("clear");
    if (clear) return clear;
    if (goals.includes(game.point) && game.selected !== game.point) return selectPoint(game.point);
    if (goals.length && !goals.includes(game.point)) {
      const route = routeToPoints(game, map, goals);
      const edge = linksFromHere.find(link => link.to === route?.next);
      const canReachGoal = route && (route.light < game.light || (route.light === game.light && route.point === map.exit));
      if (edge && canReachGoal) return findAction("move", edge.to) ?? selectPoint(edge.to);
      const oil = findAction("oil");
      if (!canReachGoal && oil) return oil;
    }
    if (primary && (primary.action !== "move" || linksFromHere.some(edge => edge.to === primary.value))) return primary;
    if (linksFromHere.length === 1) return selectPoint(linksFromHere[0].to);
    if (linksFromHere.length > 1) return;
    return findAction("oil") ?? findAction("return") ?? findAction("leaveCrate");
  }

  function resolveQuestHints(game, scene, target, { pins, spots, actions }) {
    const points = questHintPoints(game, target, scene);
    const enabledActions = actions.filter(control => !control.disabled);
    const workshopAction = scene === "camp" && target?.action && target.campSection === game.campSection
      ? enabledActions.find(control => control.action === target.action) : null;
    const next = nextQuestStep(game, scene, points, { pins, spots, actions: enabledActions }, workshopAction);
    const marked = [...pins, ...spots, ...actions].filter(control => {
      const { action, value, campSection } = control;
      const point = campSection ?? (action === "hubSection" || (action === "select" && pins.includes(control)) ? value : action);
      return !control.disabled && (control === workshopAction || points.includes(point));
    });
    return { marked, next };
  }

  module.exports = { questHintPoints, resolveQuestHints };
});
