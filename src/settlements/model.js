"use strict";

const HUBS = {
  camp: {
    id: "camp", title: "Лагерь", to: "в лагерь", at: "в лагере", genitive: "лагеря", restPlace: "У костра",
    sections: { fire: "Костёр", storage: "Кладовая", workshop: "Мастерская" },
    lensSection: "workshop", bridgeSection: "workshop"
  },
  village: {
    id: "village", title: "Деревня", to: "в деревню", at: "в деревне", genitive: "деревни", restPlace: "В таверне",
    sections: { fire: "Таверна", storage: "Кладовая", workshop: "Ремесленник", forge: "Кузнец", alchemist: "Алхимик" },
    lensSection: "alchemist", bridgeSection: "forge"
  }
};

const SETTLEMENTS = {
  city: {
    title: "Город у слияния рек", x: 73, y: 82, icon: "village",
    text: "Рыночная площадь у пристани ведёт к княжескому двору.",
    spots: {
      tavern: { title: "Таверна", x: 18.6, y: 48, area: "0% 7%, 15% 5%, 22% 15%, 33% 47%, 32% 73%, 8% 88%, 0% 86%" },
      market: { title: "Рынок", x: 53.4, y: 62, area: "31% 45%, 36% 40%, 47% 39%, 62% 48%, 63% 60%, 51% 65%, 36% 62%" },
      court: { title: "Двор князя", x: 68.2, y: 36, area: "59% 15%, 65% 2%, 70% 4%, 81% 8%, 84% 18%, 82% 31%, 72% 37%, 69% 46%, 61% 42%" },
      docks: { title: "Пристань", x: 67, y: 81, area: "51% 70%, 58% 65%, 69% 66%, 78% 69%, 100% 76%, 100% 91%, 84% 94%, 61% 91%" }
    }
  },
  "bandit-camp": {
    title: "Лагерь разбойников", x: 59, y: 31, icon: "camp",
    text: "За частоколом в лесной ложбине стоят шатры и дозорная вышка.",
    spots: {
      fire: { title: "Костёр", x: 33, y: 71, area: "24% 62%, 31% 54%, 36% 54%, 40% 62%, 42% 68%, 37% 72%, 27% 71%" },
      tent: { title: "Шатёр атамана", x: 58.8, y: 56, area: "42% 46%, 54% 31%, 58% 16%, 63% 24%, 76% 41%, 72% 56%, 63% 61%, 45% 60%" },
      store: { title: "Склад", x: 81, y: 76, area: "71% 48%, 99% 34%, 100% 69%, 94% 78%, 76% 76%, 73% 68%" },
      lookout: { title: "Дозор", x: 80, y: 23, area: "72% 11%, 75% 1%, 84% 5%, 88% 11%, 88% 22%, 91% 31%, 83% 31%, 73% 23%" }
    }
  },
  watchtower: {
    title: "Сторожевая башня", x: 25, y: 27, icon: "tower",
    text: "Каменная застава стоит на уступе над речной долиной.",
    spots: {
      tower: { title: "Башня", x: 53.6, y: 44, area: "42% 15%, 49% 4%, 58% 0%, 64% 11%, 66% 19%, 62% 32%, 61% 43%, 56% 50%, 45% 48%" },
      guardroom: { title: "Караульная", x: 36.4, y: 81, area: "5% 56%, 30% 30%, 36% 32%, 45% 57%, 45% 77%, 34% 83%, 16% 85%, 10% 75%" },
      armory: { title: "Оружейная", x: 70.5, y: 84, area: "58% 61%, 67% 40%, 80% 47%, 88% 61%, 87% 74%, 82% 83%, 66% 86%, 61% 80%" },
      gate: { title: "Ворота", x: 88.3, y: 47, area: "79% 26%, 86% 16%, 93% 20%, 97% 28%, 96% 46%, 91% 51%, 80% 47%" }
    }
  },
  "forest-hut": {
    title: "Хижина в лесу", x: 16, y: 63, icon: "village",
    text: "За ручьём стоят хижина, колодец и навес для трав.",
    spots: {
      cabin: { title: "Хижина", x: 42.3, y: 61, area: "6% 33%, 19% 16%, 40% 1%, 47% 12%, 56% 36%, 54% 58%, 49% 64%, 28% 62%, 25% 49%, 11% 43%" },
      well: { title: "Колодец", x: 18.6, y: 86, area: "3% 53%, 12% 39%, 23% 44%, 27% 56%, 27% 82%, 21% 93%, 8% 91%, 4% 74%" },
      herbs: { title: "Сушилка трав", x: 86.6, y: 60, area: "74% 33%, 91% 24%, 100% 30%, 100% 62%, 88% 68%, 76% 64%" }
    }
  }
};

function hubForRegion(region) {
  return HUBS[regions[region]?.hub] ?? HUBS.camp;
}

function visitSettlement(game, id) {
  if (game.view !== "location-map" || !Object.hasOwn(SETTLEMENTS, id)) return false;
  game.view = "settlement";
  game.selected = id;
  game.campSection = null;
}

function isRegionalDestination(id) {
  return Object.hasOwn(regions, id) || Object.hasOwn(SETTLEMENTS, id);
}

function hubSpotSection(game, section = game.campSection) {
  return hubForRegion(game.region).id === "village" && section === "storage" ? "workshop" : section;
}

function openHubSection(game, section) {
  if (game.view !== "camp" || !Object.hasOwn(hubForRegion(game.region).sections, section)) return false;
  game.campSection = section;
}

function toggleHubSpot(game, section) {
  if (game.view !== "camp" && game.view !== "settlement") return false;
  if (section == null || section === game.campSection) {
    if (game.campSection === null) return false;
    game.campSection = null;
    return { captureCamp: false, closedHubSection: true };
  }

  const hub = hubForRegion(game.region);
  const sections = game.view === "camp" ? hub.sections : SETTLEMENTS[game.selected]?.spots;
  if (!sections || !Object.hasOwn(sections, section)) return false;
  game.campSection = section;
  const atCampfire = game.view === "camp" && hub.id === "camp" && section === "fire";
  if (atCampfire) restAtHub(game);
  return { captureCamp: atCampfire };
}
