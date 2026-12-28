// Mixing: every row holds one kind of clothes, and you swipe the rows until the outfit is right

const MIX_ROWS = [["top", "trui"], ["broek"], ["schoenen"]]; // from head to feet
const mixRows = () => [...byId("mix-rows").querySelectorAll("ul")];
const mixClothes = () => MIX_ROWS.map((kinds) => items.filter((item) => kinds.includes(item.kind))).filter((row) => row.length);

// Every piece is as wide as the step from one to the next, and the first one starts in the middle
const mixIndex = (row) => Math.round(row.scrollLeft / row.firstElementChild.offsetWidth);
const mixPieces = () => mixRows().map((row) => items.find((item) => item.id === row.children[mixIndex(row)]?.dataset.piece)).filter(Boolean);

function scrollToPiece(row, index) {
  row.scrollTo({ left: index * row.firstElementChild.offsetWidth, behavior: calm.matches ? "instant" : "smooth" });
}

function openMix() {
  byId("mix-rows").replaceChildren(...mixClothes().map(mixRow));
  byId("mix").showModal();
  showMix();
}

function mixRow(clothes) {
  const kind = clothes[0].kind;
  const row = document.createElement("div");
  row.className = `mix-row mix-${kind === "trui" ? "top" : kind}`;
  row.innerHTML = `<button type="button" class="round">${icon("back")}</button><ul></ul><button type="button" class="round">${icon("next")}</button>`;
  const list = row.querySelector("ul");
  list.append(
    ...clothes.map((item) => {
      const place = document.createElement("li");
      place.dataset.piece = item.id;
      place.innerHTML = `<img>`;
      place.querySelector("img").alt = describe(item);
      place.querySelector("img").src = photoUrl(item);
      return place;
    }),
  );
  list.addEventListener("scroll", showMix, { passive: true });

  const [back, next] = row.querySelectorAll("button");
  const last = clothes.length - 1;
  back.ariaLabel = `Vorige ${kind}`;
  next.ariaLabel = `Volgende ${kind}`;
  back.hidden = next.hidden = last === 0;
  back.addEventListener("click", () => scrollToPiece(list, mixIndex(list) === 0 ? last : mixIndex(list) - 1));
  // Until the exercise nextPiece is finished, the last piece is the end
  next.addEventListener("click", () => scrollToPiece(list, nextPiece(mixIndex(list), clothes.length) ?? Math.min(mixIndex(list) + 1, last)));
  return row;
}

// The piece in the middle is big, the others wait next to it
function showMix() {
  for (const row of mixRows()) {
    const index = mixIndex(row);
    [...row.children].forEach((place, i) => place.classList.toggle("chosen", i === index));
  }
  const chosen = mixPieces();
  const names = chosen.map((item) => [item.kind, item.color].filter(Boolean).join(" ")).join(", ");
  const text = `${capitalize(names)}. ${colorHint(chosen)}`;
  if (byId("mix-text").textContent !== text) byId("mix-text").textContent = text; // a screen reader reads every change
}

byId("open-mix").addEventListener("click", openMix);
byId("mix-cancel").addEventListener("click", () => byId("mix").close());
byId("mix-shuffle").addEventListener("click", () =>
  mixRows().forEach((row, i) => setTimeout(() => scrollToPiece(row, Math.floor(Math.random() * row.children.length)), i * 140)),
);
// Continue in the normal dialog, where you can add a jacket and give it a name
byId("mix-save").addEventListener("click", () => {
  const chosen = mixPieces();
  byId("mix").close();
  openOutfit(null, chosen);
});
