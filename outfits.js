// The tab with outfits, and the dialog to make one. An outfit only remembers the ids of its clothes.

const OUTFIT_ROWS = [["jas", "trui", "top"], ["broek"], ["schoenen"]]; // from head to feet
let outfits = [];
let editingOutfit = null;
let pieces = []; // the clothes chosen in the dialog

const findPieces = (outfit) => outfit.items.map((id) => items.find((item) => item.id === id)).filter(Boolean);
const outfitWord = (count) => (count === 1 ? "setje" : "setjes");

// The clothes of one outfit, arranged as you wear them
function outfitView(clothes) {
  const view = document.createElement("div");
  view.className = "outfit";
  const addGroup = (parent, name, kinds) => {
    const group = document.createElement("div");
    group.className = name;
    for (const item of kinds.flatMap((kind) => clothes.filter((other) => other.kind === kind))) {
      const image = document.createElement("img");
      image.alt = "";
      image.src = photoUrl(item);
      group.append(image);
    }
    if (group.children.length) parent.append(group);
  };
  const body = document.createElement("div");
  body.className = "outfit-body";
  for (const kinds of OUTFIT_ROWS) addGroup(body, `outfit-${kinds.at(-1)}`, kinds);
  view.append(body);
  addGroup(view, "outfit-accessoire", ["accessoire"]);
  return view;
}

function renderOutfits() {
  countTo(byId("outfit-total"), outfits.length);
  byId("outfit-total-text").textContent = outfitWord(outfits.length);
  const enough = items.filter((item) => item.kind).length >= 2;
  byId("new-outfit").disabled = !enough;
  byId("open-mix").disabled = mixClothes().length < 2;
  byId("outfit-empty").hidden = outfits.length > 0;
  byId("outfit-empty").textContent = enough
    ? "Je hebt nog geen setjes. Klik op Mixen en veeg er een bij elkaar."
    : "Voor een setje heb je minstens twee kledingstukken met een soort nodig. Voeg ze toe in je kast.";
  byId("outfit-grid").replaceChildren(...outfits.map(outfitCard));
  if (byId("outfit-dialog").open) renderMaker(); // the photos have new addresses
}

function outfitCard(outfit) {
  const card = document.createElement("li");
  card.innerHTML = `<button type="button"><span></span></button>`;
  card.querySelector("span").textContent = outfit.name;
  card.querySelector("button").prepend(outfitView(findPieces(outfit)));
  card.querySelector("button").addEventListener("click", () => openOutfit(outfit));
  return card;
}

/* Making or changing one outfit */

const outfitForm = byId("outfit-form");

function openOutfit(outfit, chosen = []) {
  editingOutfit = outfit;
  pieces = outfit ? findPieces(outfit) : chosen;
  outfitForm.elements.name.value = outfit?.name ?? "";
  byId("outfit-title").textContent = outfit ? "Setje wijzigen" : "Setje maken";
  byId("outfit-delete").hidden = !outfit;
  byId("outfit-error").hidden = true;
  byId("outfit-wear").hidden = !outfit;
  outfitWear.open();
  byId("suggestion").hidden = Boolean(outfit) || chosen.length > 0;
  byId("reasons").textContent = "";
  renderMaker();
  byId("outfit-dialog").showModal();
}

// One row of photos per kind
function renderMaker() {
  const rows = KINDS.map((kind) => [kind, items.filter((item) => item.kind === kind)]).filter(([, choices]) => choices.length);
  byId("picker").replaceChildren(
    ...rows.map(([kind, choices]) => {
      const row = document.createElement("div");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", capitalize(kind));
      row.innerHTML = `<h3></h3><div class="choices"></div>`;
      row.querySelector("h3").textContent = capitalize(kind);
      row.querySelector(".choices").append(...choices.map(choiceButton));
      return row;
    }),
  );
  showPieces();
}

function choiceButton(item) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.id = item.id;
  button.title = describe(item);
  button.innerHTML = `<img loading="lazy">`;
  button.querySelector("img").alt = describe(item);
  button.querySelector("img").src = photoUrl(item);
  button.addEventListener("click", () => {
    pieces = togglePiece(pieces, item);
    byId("reasons").textContent = ""; // the explanation was about the other clothes
    showPieces();
  });
  return button;
}

function showPieces() {
  outfitWear.show();
  byId("outfit-preview").replaceChildren(pieces.length ? outfitView(pieces) : "Kies je kleding.");
  for (const button of byId("picker").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", pieces.some((piece) => piece.id === button.dataset.id));
  }
}

byId("suggest").addEventListener("click", () => {
  const season = seasonOf(new Date().getMonth() + 1);
  const isSame = (outfit) => outfit.length === pieces.length && outfit.every((item) => pieces.some(({ id }) => id === item.id));
  let outfit = suggestOutfit(items, season, today());
  for (let i = 0; outfit && isSame(outfit) && i < 30; i++) outfit = suggestOutfit(items, season, today());
  if (!outfit) {
    byId("reasons").textContent = "Ik vind geen passend setje. Je hebt minstens een top of trui en een broek nodig, met hooguit één opvallende kleur.";
    return;
  }
  const again = isSame(outfit) ? "Ik vind geen andere combinatie. " : "";
  pieces = outfit;
  byId("reasons").textContent = again + explainOutfit(outfit, season, today());
  showPieces();
  arrive(byId("outfit-preview").querySelectorAll("img"));
});
byId("new-outfit").addEventListener("click", () => openOutfit(null));
byId("outfit-cancel").addEventListener("click", () => byId("outfit-dialog").close());

outfitForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = outfitForm.elements.name.value.trim();
  if (!name || pieces.length < 2) {
    byId("outfit-error").textContent = name ? "Kies minstens twee kledingstukken." : "Geef je setje een naam.";
    byId("outfit-error").hidden = false;
    return;
  }
  attempt(byId("outfit-error"), "Opslaan lukt niet.", async () => {
    const { id, added } = editingOutfit ?? { id: crypto.randomUUID(), added: Date.now() };
    await saveOutfit({ id, name, items: pieces.map((piece) => piece.id), added });
    byId("outfit-dialog").close();
    await loadItems();
  });
});

byId("outfit-delete").addEventListener("click", () => {
  if (!confirm("Dit setje verwijderen? Je kleding blijft in je kast.")) return;
  attempt(byId("outfit-error"), "Verwijderen lukt niet.", async () => {
    await deleteOutfit(editingOutfit.id);
    byId("outfit-dialog").close();
    await loadItems();
  });
});
