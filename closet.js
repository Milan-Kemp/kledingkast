// The look of a real wardrobe: light or dark, clothes on a rail, and doors that open

const root = document.documentElement; // data-theme and data-doors are first set in index.html, before anything is drawn

/* Light or dark */

const THEMES = ["licht", "donker"];

function showTheme() {
  byId("theme").textContent = root.dataset.theme === "donker" ? "Licht thema" : "Donker thema";
}
function switchTheme() {
  const { theme } = root.dataset;
  // The part after || keeps the button working until the exercise otherTheme is finished
  root.dataset.theme = otherTheme(theme) || THEMES.find((name) => name !== theme);
  localStorage.setItem("theme", root.dataset.theme);
  showTheme();
}
byId("theme").addEventListener("click", switchTheme);
showTheme();

/* Clothes on a rail, shoes and accessories on a shelf */

const SHELF_KINDS = ["schoenen", "accessoire", ""];

function renderCloset(clothes) {
  const groups = [...KINDS, ""]
    .map((kind) => [kind, clothes.filter((item) => item.kind === kind)])
    .filter(([, group]) => group.length);
  byId("closet").hidden = groups.length === 0;
  byId("closet").replaceChildren(
    ...groups.map(([kind, group]) => {
      const section = document.createElement("section");
      section.innerHTML = `<h2></h2><ul></ul>`;
      section.querySelector("h2").textContent = `${capitalize(kind || "nog indelen")} ${group.length}`;
      section.querySelector("ul").className = SHELF_KINDS.includes(kind) ? "shelf" : "rail";
      section.querySelector("ul").append(...group.map(closetItem));
      return section;
    }),
  );
}

function closetItem(item) {
  const place = document.createElement("li");
  place.innerHTML = `<button type="button"><img loading="lazy"></button>`;
  place.querySelector("img").alt = describe(item);
  place.querySelector("img").src = photoUrl(item);
  place.querySelector("button").title = describe(item);
  place.querySelector("button").addEventListener("click", () => openItem(item));
  return place;
}

/* The doors, once per visit */

const removeDoors = () => delete root.dataset.doors;

function openDoors() {
  if (!root.dataset.doors) return;
  sessionStorage.setItem("doors", "opened");
  root.dataset.doors = "open";
  setTimeout(removeDoors, 2600); // when the clothes hang still again
}
byId("doors").addEventListener("pointerdown", removeDoors); // do not make anyone wait
addEventListener("keydown", removeDoors, { once: true });
