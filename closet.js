// The look of a real wardrobe: light or dark, a name, clothes on a rail, depth, and doors that open

const root = document.documentElement; // data-theme and data-doors are first set in index.html, before anything is drawn

/* Light or dark */

const THEMES = ["licht", "donker"];

function showTheme() {
  byId("theme").title = byId("theme").ariaLabel = root.dataset.theme === "donker" ? "Licht thema" : "Donker thema";
  document.querySelector('[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--bg"); // the bar around the app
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

function renderCloset(clothes, empty) {
  const groups = [...KINDS, ""]
    .map((kind) => [kind, clothes.filter((item) => item.kind === kind)])
    .filter(([, group]) => group.length);
  byId("closet").hidden = groups.length === 0 && !empty;
  if (empty) {
    byId("closet").innerHTML = `<section aria-hidden="true"><h2></h2><ul class="rail">${"<li><i></i></li>".repeat(6)}</ul></section>`; // hangers that wait for clothes
    return;
  }
  byId("closet").replaceChildren(
    ...groups.map(([kind, group]) => {
      const section = document.createElement("section");
      section.dataset.kind = kind;
      section.style.setProperty("--pieces", group.length); // more clothes, wider compartment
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

/* Movement */

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Things come up one after another
function arrive(elements) {
  if (calm.matches) return;
  [...elements].forEach((element, index) =>
    element.animate([{ opacity: 0, translate: "0 18px" }, {}], {
      duration: 450,
      delay: Math.min(index, 12) * 35, // the last ones may not keep you waiting
      easing: "cubic-bezier(.2, .8, .2, 1)",
      fill: "backwards",
    }),
  );
}

// Clothes swing when you scroll, further when you scroll faster
let lastScroll = { top: scrollY, time: 0 };
let stillUntil = 0;
addEventListener("scroll", () => {
  const now = performance.now();
  const speed = (scrollY - lastScroll.top) / Math.max(now - lastScroll.time, 16); // pixels per millisecond
  lastScroll = { top: scrollY, time: now };
  if (calm.matches || now < stillUntil || Math.abs(speed) < 0.3) return;
  stillUntil = now + 700;
  const angle = Math.max(-7, Math.min(7, speed * 3));
  for (const place of document.querySelectorAll("#closet .rail:not(.shadow) li")) {
    const { top, bottom } = place.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) continue;
    const size = angle * (0.6 + Math.random() * 0.6); // no two pieces move the same
    place.firstElementChild.animate(
      [{}, { rotate: `${size}deg` }, { rotate: `${size * -0.6}deg` }, { rotate: `${size * 0.3}deg` }, {}],
      { duration: 1100 + Math.random() * 400, easing: "ease-in-out" },
    );
  }
}, { passive: true });

// The light follows the mouse, so the shadows move the other way and the heat comes along
addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || calm.matches) return;
  const [x, y] = [(event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1];
  byId("closet").style.setProperty("--light", x);
  byId("heat").style.setProperty("--x", x);
  byId("heat").style.setProperty("--y", y);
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
  const outside = image.getBoundingClientRect();
  const { objectPosition, paddingTop } = getComputedStyle(image);
  const padding = parseFloat(paddingTop); // the same on every side
  const box = { left: outside.left + padding, top: outside.top + padding, width: outside.width - 2 * padding, height: outside.height - 2 * padding };
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
  const fromTop = parseFloat(objectPosition.split(" ")[1]) / 100;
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
  preview.style.transform = "";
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

// The big photo turns a little towards your mouse
byId("preview").addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || calm.matches || land) return;
  const { left, top, width, height } = event.target.getBoundingClientRect();
  const [x, y] = [(event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5];
  event.target.style.transform = `perspective(700px) rotateY(${x * 16}deg) rotateX(${y * -12}deg)`;
});
byId("preview").addEventListener("pointerleave", (event) => (event.target.style.transform = ""));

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
