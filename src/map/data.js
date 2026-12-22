(function (factory) {
  if (typeof module === "object" && module.exports) factory(require, module);
  else ChronicleModules.register(factory);
})((require, module) => {
  "use strict";

  const blackwood = { name: "Чернолесье", x: 54, y: 46, available: true, hub: "village" };

  const prologue = {
    title: "Северный тракт",
    start: "trail",
    exit: "camp",
    points: {
      trail: { name: "Тракт", x: 12, y: 70, icon: "◇", text: "Две дороги сходятся на развилке. До деревни хватит одного полного фонаря." },
      fork: { name: "Развилка", x: 31, y: 53, icon: "◇", text: "Верхняя тропа короче, но её перекрывает завал. Нижняя ведёт к припасам на старом посту." },
      rubble: { name: "Завал", x: 54, y: 31, icon: "✕", text: "За камнями видны огни деревни. Разобрать завал можно за одну единицу света." },
      hollow: { name: "Лощина", x: 49, y: 75, icon: "◇", text: "Обходная тропа ведёт к старому посту." },
      post: { name: "Старый пост", x: 70, y: 63, icon: "◆", text: "В тайнике осталась одна деталь для фонаря. Отсюда до деревни два света.", metal: 1 },
      camp: { name: "Деревня", x: 85, y: 37, icon: "⌂", text: "В таверне можно отдохнуть перед вылазкой." }
    },
    paths: [
      ["trail", "fork", 1], ["fork", "rubble", 1], ["fork", "hollow", 1],
      ["hollow", "post", 1], ["post", "camp", 2], ["rubble", "camp", 1, "rubble"]
    ]
  };

  const regions = {
    forest: {
      hub: blackwood.hub,
      title: "Сумеречный лес", x: 30, y: 46, icon: "forest",
      text: "В лесу можно найти металл или наткнуться на зверя. Исследуйте точки, чтобы узнать, что там ждёт.",
      start: "entry", exit: "entry",
      points: {
        entry: { name: "Опушка", x: 15, y: 67, icon: "⌂", text: "Отсюда можно вернуться с добычей." },
        fork: { name: "Перекрёсток", x: 39, y: 49, icon: "◇", text: "Отсюда можно выйти к сторожке или на Просеку." },
        resource: { name: "Просека", x: 76, y: 71, icon: "◇", text: "За Просекой тропа ведёт к Дальнему складу." },
        fight: { name: "Сторожка", x: 73, y: 29, icon: "◇", text: "Старая сторожка стоит у северной тропы." },
        warehouse: { name: "Дальний склад", x: 88, y: 50, icon: "⌂", text: "Путь от склада к выходу лежит через Просеку." }
      },
      paths: [
        ["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1],
        ["resource", "fight", 1], ["entry", "resource", 1, "bridge"], ["resource", "warehouse", 1]
      ]
    },
    quarry: {
      hub: blackwood.hub,
      title: "Седой карьер", x: 76, y: 60, icon: "quarry",
      text: "В карьере можно найти металл, а на тропах попадается бродячий страж. Исследуйте точки, чтобы узнать, что там ждёт.",
      start: "entry", exit: "entry",
      points: {
        entry: { name: "Спуск", x: 15, y: 32, icon: "⌂", text: "Подъём отсюда ведёт к выходу из карьера." },
        fork: { name: "Каменный мост", x: 43, y: 53, icon: "◇", text: "За мостом тропы расходятся к отвалу и нижнему складу." },
        resource: { name: "Отвал", x: 75, y: 43, icon: "◇", text: "За отвалом тропа ведёт в Нижнюю штольню." },
        fight: { name: "Нижний склад", x: 73, y: 74, icon: "◇", text: "Склад устроен под обрывом." },
        shaft: { name: "Нижняя штольня", x: 58, y: 20, icon: "◇", text: "Из штольни виден короткий спуск к выходу." }
      },
      paths: [
        ["entry", "fork", 1], ["fork", "resource", 1], ["fork", "fight", 1],
        ["resource", "fight", 1], ["resource", "shaft", 1], ["shaft", "entry", 1, "descent"]
      ]
    }
  };

  const worldRegions = [
    blackwood,
    { name: "Старый Вал", x: 30, y: 22 },
    { name: "Зеркальное озеро", x: 19, y: 39 },
    { name: "Речной Приют", x: 21, y: 63 },
    { name: "Золотые Луга", x: 46, y: 83 },
    { name: "Снежный хребет", x: 75, y: 24 },
    { name: "Дальние земли", x: 82, y: 57 }
  ];

  function currentMap(game) {
    if (game.view === "prologue") return prologue;
    if (game.view === "region") return regions[game.region];
    return null;
  }

  module.exports = { blackwood, prologue, regions, worldRegions, currentMap };
});
