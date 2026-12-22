(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const { worldRegions, regions, prologue } = require("./data.js");

  const MAP_MARKER_LABELS = {
    metal: "Металл", enemy: "Противник", empty: "Пусто", rope: "Трос", crate: "Ящик", amulet: "Амулет", cache: "Тайник"
  };

  function mapSymbol(kind) {
    const assets = { light: "resources/light.png", metal: "resources/metal.png", amulet: "hero/amulet.webp" };
    const art = assets[kind] ? `<img src="assets/${assets[kind]}" alt="" width="20" height="20">` : "";
    return `<i class="map-symbol map-symbol-${kind}" aria-hidden="true">${kind === "enemy" ? "⚔︎" : art}</i>`;
  }

  function resourceCost(kind, label) {
    return `<span class="resource-cost">${mapSymbol(kind)}${label}</span>`;
  }

  function renderWorldPins() {
    return worldRegions.map(({ name, x, y, available }) => {
      const attributes = available ? ' data-action="locationMap" data-value=""' : ` disabled aria-label="${name}, закрыто"`;
      return `<button class="world-pin ${available ? "world-region-open" : "world-region-locked"}" type="button"
      style="--map-x:${x}%;top:${y}%"${attributes}>
      <span class="${available ? "atlas-icon forest" : "atlas-lock"}" aria-hidden="true"></span>
      <span>${name}</span>
    </button>`;
    }).join("");
  }

  function renderLocationMapPins(selected, hub, settlements, bridgePatrol) {
    const markers = Object.entries(regions).map(([id, region]) => {
      const patrol = id === "forest" && bridgePatrol;
      return `<button class="world-pin" type="button" style="--map-x:${region.x}%;top:${region.y}%"
      data-action="select" data-value="${id}" aria-pressed="${selected === id}">
      <span class="atlas-icon ${region.icon}" aria-hidden="true"></span>
      <span>${region.title}${patrol ? '<small>Патруль на мосту</small>' : ""}</span>
    </button>`;
    });
    for (const [id, settlement] of Object.entries(settlements)) {
      markers.push(`<button class="world-pin settlement-pin" type="button" style="--map-x:${settlement.x}%;top:${settlement.y}%"
      data-action="visitSettlement" data-value="${id}" aria-pressed="${selected === id}">
      <span class="atlas-icon ${settlement.icon}" aria-hidden="true"></span><span>${settlement.title}</span>
    </button>`);
    }
    markers.push(`<button class="world-pin world-camp" type="button" style="--map-x:45%;top:85%" data-action="camp" data-value="">
    <span class="atlas-icon ${hub.id}" aria-hidden="true"></span><span>${hub.title}</span>
  </button>`);
    return markers.join("");
  }

  function renderGuardMarker(stage, position, atPoint = false) {
    return `<span class="route-guards${atPoint ? " at-point" : ""}" data-stage="${stage}" style="${position}">
    ${mapSymbol("guards")}<span class="route-guards-label">Стражники</span>
  </span>`;
  }

  function renderMapPins(map, { point, selected, resolved }, { paths, markers, selectionLocked, patrol, guardRoute, guardStage }) {
    const pins = Object.entries(map.points).map(([id, site]) => {
      const current = id === point;
      const classes = ["pin"];
      if (current) classes.push("current");
      if (paths.some(path => path.target === id && path.available)) classes.push("available");
      if (resolved.has(id)) classes.push("resolved");
      const marker = markers[id];
      const markerLabel = MAP_MARKER_LABELS[marker];
      const symbol = marker && !(current && marker === "unknown")
        ? mapSymbol(marker) : `<span class="pin-symbol" aria-hidden="true">${current ? "" : site.icon}</span>`;
      const label = [site.name, current && "вы здесь", markerLabel].filter(Boolean).join(", ");
      return `<button type="button" class="${classes.join(" ")}" style="left:${site.x}%;top:${site.y}%"
      data-action="select" data-value="${id}"${marker ? ` data-event="${marker}"` : ""} aria-label="${label}" aria-pressed="${id === selected}"${current ? ' aria-current="location"' : ""}${selectionLocked ? " disabled" : ""}>
      ${symbol}
      <span class="pin-name">${site.name}${markerLabel ? `<span class="pin-event">${markerLabel}</span>` : ""}</span>
    </button>`;
    });

    for (const path of paths) {
      const { from, to, cost, blocked, kind, selected: routeSelected } = path;
      const a = map.points[from];
      const b = map.points[to];
      let label = map !== prologue && !kind ? resourceCost("light", cost) : cost;
      if (kind === "descent") label = blocked ? "Крюк" : `← ${cost}`;
      const watched = kind === "bridge" && !blocked && patrol;
      if (kind === "bridge") label = blocked ? "Мост" : `Мост · ${cost}`;
      const variant = [kind, blocked && "blocked", routeSelected && "selected", watched && "watched"].filter(Boolean).join(" ");
      const position = `left:${(a.x + b.x) / 2}%;top:${(a.y + b.y) / 2}%`;
      pins.push(`<span class="route-cost ${variant}" aria-hidden="true" style="${position}">${label}</span>`);
      const guardsHere = guardRoute?.next && (
        (from === point && to === guardRoute.next) || (to === point && from === guardRoute.next)
      );
      if (guardsHere) pins.push(renderGuardMarker(guardStage, position));
      else if (watched) pins.push(`<span class="route-patrol" style="${position}">Патруль</span>`);
    }
    if (guardRoute && !guardRoute.next) {
      const { x, y } = map.points[point];
      pins.push(renderGuardMarker(guardStage, `left:${x}%;top:${y}%`, true));
    }
    return pins.join("");
  }

  function renderExpeditionLegend(markers, guardLabel) {
    const kinds = new Set(Object.values(markers));
    const keys = [
      ["metal", "Металл"], ["enemy", "Противник"], ["empty", "Пустая точка"], ["cache", "Тайник"]
    ].filter(([kind]) => kinds.has(kind));
    const questItem = ["rope", "crate", "amulet"].find(kind => kinds.has(kind));
    if (questItem) keys.push([questItem, "Предмет задания"]);
    if (guardLabel) keys.push(["guards", guardLabel]);
    return keys.map(([kind, label]) => `<span>${mapSymbol(kind)}${label}</span>`).join("");
  }

  function renderMapLegend(map, { markers, guardLabel, canDescend, bridgeRestored, hub, patrol }) {
    let transitionLegend = "";
    if (map === regions.quarry) {
      transitionLegend = `<span><b class="legend-cost">${canDescend ? "←" : "Крюк"}</b>${canDescend ? "Спуск из штольни" : "Нужен для спуска"}</span>`;
    } else if (map === regions.forest) {
      const bridgeStatus = bridgeRestored ? "Восстановлен" : `Ремонт ${hub.at}`;
      transitionLegend = patrol
        ? '<span>Патруль перехватывает добычу на пути к Опушке</span>'
        : `<span><b class="legend-cost">Мост</b>${bridgeStatus}</span>`;
    }
    return `
    <span><i class="legend-dot"></i>Вы здесь</span><span><i class="legend-route"></i>Доступный переход</span>
    <span>${map === prologue ? '<b class="legend-cost">1</b>' : `<b class="legend-cost">${resourceCost("light", 1)}</b>`}Расход света</span>
    ${transitionLegend}${map !== prologue ? renderExpeditionLegend(markers, guardLabel) : ""}`;
  }

  function drawMapRoutes(canvas, map, paths) {
    const bounds = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
    const context = canvas.getContext("2d");
    context.scale(dpr, dpr);
    if (!map) return;

    context.lineCap = "round";
    for (const { from, to, kind, blocked, available, selected } of paths) {
      const a = map.points[from];
      const b = map.points[to];
      const openTransition = kind && !blocked;
      context.beginPath();
      context.moveTo(a.x * bounds.width / 100, a.y * bounds.height / 100);
      context.lineTo(b.x * bounds.width / 100, b.y * bounds.height / 100);
      context.setLineDash([]);
      context.lineWidth = selected ? 7 : 5;
      context.strokeStyle = "#0c120edb";
      context.stroke();
      context.setLineDash(blocked ? [2, 6] : available || openTransition ? [] : [5, 5]);
      context.lineWidth = selected ? 3 : available || openTransition ? 2 : 1.5;
      context.strokeStyle = selected ? "#ffda93" : openTransition ? "#abc3a5" : available ? "#d2bf92" : "#aaa891c7";
      context.stroke();
    }
  }

  module.exports = {
    resourceCost,
    renderWorldPins,
    renderLocationMapPins,
    renderMapPins,
    renderMapLegend,
    drawMapRoutes
  };
});
