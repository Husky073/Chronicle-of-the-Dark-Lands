(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  function button(label, action, { detail = "", note = "", value = "", primary = false, disabled = false, pressed } = {}) {
    const pressedAttribute = pressed === undefined ? "" : ` aria-pressed="${pressed}"`;
    const hint = note ? `<span class="action-note">${note}</span>` : "";
    return `<button type="button" class="action${primary ? " primary" : ""}" data-action="${action}" data-value="${value}"${pressedAttribute}${disabled ? " disabled" : ""}>
    <span class="action-label">${label}${hint}</span>${detail ? `<small>${detail}</small>` : primary ? '<span class="action-arrow" aria-hidden="true">→</span>' : ""}
  </button>`;
  }

  function statusRow([label, value, tone = ""]) {
    return `<li><span>${label}</span><strong class="${tone}">${value}</strong></li>`;
  }

  function lightAmount(light) {
    if (light === 1) return "1 свет";
    return light <= 4 ? `${light} света` : `${light} ед. света`;
  }

  function renderActionPanel(details, { inCamp, campMap, feedback, oilAction }) {
    const description = details.text ? `<p class="description">${details.text}</p>` : "";
    return `${details.preview ? `<div class="region-preview${details.settlement ? " settlement-preview" : ""}" data-region="${details.preview}" aria-hidden="true"></div>` : ""}
    <header class="details-heading">
    ${details.label ? `<div class="kicker">${details.label}</div>` : ""}
    <div class="details-title">
      <h3>${details.title}</h3>
      ${inCamp ? '<button class="icon-button" type="button" data-close-camp aria-label="Закрыть панель действий">×</button>' : ""}
    </div>
    ${details.feature ? "" : description}
    </header>
    ${details.feature ? `${details.feature}${description}` : ""}
    ${!details.notice || details.notice === "cache" ? `<ul class="status-list">${details.rows.map(statusRow).join("")}</ul>` : ""}
    ${feedback}
    <div class="actions">${details.buttons.join("")}${oilAction}</div>
    ${details.afterActions ?? ""}
    ${details.directions?.length ? `<section class="next-routes" aria-label="Идти дальше">
      <h3>Идти дальше</h3>
      ${details.directions.join("")}
    </section>` : ""}
    ${campMap ? `<div class="camp-footer">${campMap}</div>` : ""}`;
  }

  function showActionPanel(body, markup, result) {
    body.innerHTML = markup;
    const output = body.querySelector(".action-result");
    if (output) output.textContent = result;
  }

  module.exports = { button, statusRow, lightAmount, renderActionPanel, showActionPanel };
});
