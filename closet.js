// The look of a real wardrobe: light or dark, a name, clothes on a rail, depth, and doors that open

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

/* The name on the wardrobe */

const closetName = () => localStorage.getItem("name") ?? "";
function setClosetName(name) {
  localStorage.setItem("name", name);
  showClosetName();
}
function showClosetName() {
  // Until the exercise closetTitle is finished you see only the name
  byId("closet-title").textContent = closetTitle(closetName()) || closetName() || "Mijn kast";
  if (byId("name") !== document.activeElement) byId("name").value = closetName();
}
byId("name").addEventListener("input", (event) => setClosetName(event.target.value.trim()));
showClosetName();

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
      section.dataset.kind = kind;
      section.innerHTML = `<h2></h2><ul></ul>`;
      section.querySelector("h2").textContent = `${capitalize(kind || "nog indelen")} ${group.length}`;
      section.querySelector("ul").className = SHELF_KINDS.includes(kind) ? "shelf" : "rail";
      section.querySelector("ul").append(...group.map(closetItem));
      // The shadow on the back wall is a black, blurred copy of the whole rail, so moving it costs almost nothing
      const shadow = section.querySelector("ul").cloneNode(true);
      shadow.classList.add("shadow");
      shadow.inert = true;
      section.querySelector("ul").before(shadow);
      return section;
    }),
  );
}

function closetItem(item) {
  const place = document.createElement("li");
  place.innerHTML = `<button type="button"><img loading="lazy"></button>`;
  place.dataset.item = item.id;
  place.querySelector("img").alt = describe(item);
  place.querySelector("img").src = photoUrl(item);
  place.querySelector("button").title = describe(item);
  place.querySelector("button").addEventListener("click", () => openItem(item));
  return place;
}

// The light follows the mouse, so the shadows move the other way
const calm = matchMedia("(prefers-reduced-motion: reduce)");
addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || calm.matches) return;
  byId("closet").style.setProperty("--light", (event.clientX / innerWidth) * 2 - 1);
});

/* A piece leaves its place when you open it, and goes back when you close it */

const FLIGHT = 380; // milliseconds
let land = null; // ends the flight that is busy now
let previewRect = null;

const placesOf = (id) => [...document.querySelectorAll("[data-item]")].filter((place) => place.dataset.item === id);
const findPicture = (id) =>
  placesOf(id).filter((place) => !place.closest(".shadow")).map((place) => place.querySelector("img")).find((image) => image.offsetParent);

// Where the picture itself is, without the empty space next to it
function pictureRect(image) {
  const box = image.getBoundingClientRect();
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
  const fromTop = parseFloat(getComputedStyle(image).objectPosition.split(" ")[1]) / 100;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) * fromTop, width, height };
}

function fly(parent, src, from, to, whenLanded) {
  land?.();
  const image = new Image();
  image.src = src;
  image.alt = "";
  image.className = "flying";
  for (const side of ["left", "top", "width", "height"]) image.style[side] = `${to[side]}px`;
  parent.append(image);
  image.animate(
    [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: "none" }],
    { duration: FLIGHT, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" },
  );
  const timer = setTimeout(() => land(), FLIGHT);
  land = () => {
    clearTimeout(timer);
    land = null;
    image.remove();
    whenLanded();
  };
}

async function takeOut(item) {
  land?.();
  previewRect = null;
  const picture = findPicture(item.id);
  const preview = byId("preview");
  if (!picture?.naturalWidth || calm.matches) return;
  const from = pictureRect(picture);
  preview.style.visibility = "hidden";
  try {
    await preview.decode(); // its size is only known when it is loaded
  } catch {
    preview.style.visibility = "";
    return;
  }
  if (!byId("dialog").open || editing !== item) {
    preview.style.visibility = "";
    return;
  }
  previewRect = pictureRect(preview);
  for (const place of placesOf(item.id)) place.classList.add("taken");
  fly(byId("dialog"), preview.src, from, previewRect, () => (preview.style.visibility = ""));
}

byId("dialog").addEventListener("close", () => {
  land?.();
  const back = () => {
    for (const place of document.querySelectorAll(".taken")) place.classList.remove("taken");
  };
  back();
  const picture = findPicture(editing.id);
  if (!previewRect || !picture?.naturalWidth || calm.matches) return;
  for (const place of placesOf(editing.id)) place.classList.add("taken");
  fly(document.body, picture.src, previewRect, pictureRect(picture), back);
});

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
