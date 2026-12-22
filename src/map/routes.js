(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  function mapLinks(map, point, surcharge = 0) {
    return map.paths.flatMap(([from, to, light, kind]) => {
      const cost = light + surcharge;
      if (from === point) return [{ to, light: cost, kind }];
      if (to === point && kind !== "descent") return [{ to: from, light: cost, kind }];
      return [];
    });
  }

  function findMapRoute(map, from, goals, { surcharge, isBlocked }) {
    const queue = [{ point: from, light: 0, next: null }];
    const visited = new Set();
    while (queue.length) {
      queue.sort((a, b) => a.light - b.light);
      const step = queue.shift();
      if (goals.includes(step.point)) return step;
      if (visited.has(step.point)) continue;
      visited.add(step.point);
      for (const edge of mapLinks(map, step.point, surcharge)) {
        if (isBlocked(edge.kind)) continue;
        queue.push({ point: edge.to, light: step.light + edge.light, next: step.next ?? edge.to });
      }
    }
    return null;
  }

  function describeMapPaths(map, { point, selected, light }, { surcharge, isBlocked }) {
    return map.paths.map(([from, to, baseCost, kind]) => {
      const target = point === from ? to : kind !== "descent" && point === to ? from : null;
      const cost = baseCost + surcharge;
      const blocked = isBlocked(kind);
      const available = Boolean(target) && !blocked && cost <= light;
      return { from, to, target, kind, cost, blocked, available, selected: available && target === selected };
    });
  }

  module.exports = { mapLinks, findMapRoute, describeMapPaths };
});
