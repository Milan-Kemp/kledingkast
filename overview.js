// Keeps track of what you wear, and the tab with the overview

const LONG_AGO = 30; // days before something counts as "not worn for a long time"
const today = () => new Date().toLocaleDateString("sv-SE"); // for example 2027-01-31

// The date and the button "Gedragen" in a dialog. getChosen gives the clothes it is about.
function wearControl(element, getChosen, describeWear) {
  const date = element.querySelector("input");
  const button = element.querySelector("button");
  const error = element.querySelector(".form-error");
  const clothes = () => getChosen().map(({ id }) => items.find((item) => item.id === id)).filter(Boolean);
  const isWorn = () => clothes().every((item) => wornDates(item).includes(date.value));

  function show() {
    button.disabled = !clothes().length || !date.value || date.value > today();
    button.textContent = !button.disabled && isWorn() ? "Toch niet gedragen" : "Gedragen";
    element.querySelector(".wear-text").textContent = describeWear(clothes());
  }

  date.addEventListener("change", show);
  button.addEventListener("click", () =>
    attempt(error, "Opslaan lukt niet.", async () => {
      // shortcut: a day counts once per piece, so undoing an outfit also undoes a piece you marked separately that day
      const worn = !isWorn();
      const changed = clothes().map((item) => ({ ...item, worn: changeWorn(wornDates(item), date.value, worn) }));
      await saveItems(changed);
      for (const { id, worn } of changed) Object.assign(items.find((item) => item.id === id) ?? {}, { worn });
      render();
      show();
    }),
  );

  const open = () => {
    error.hidden = true;
    date.max = date.value = today();
    show();
  };
  return { open, show };
}

const itemWear = wearControl(byId("item-wear"), () => (editing ? [editing] : []), ([item]) => {
  const count = item ? wornDates(item).length : 0;
  return count ? `${count} keer gedragen, laatst op ${formatDate(lastWorn(item))}.` : "Nog niet gedragen.";
});
const outfitWear = wearControl(byId("outfit-wear"), () => pieces, () => "Telt mee voor alle stukken in dit setje.");

function renderOverview() {
  const sorted = items.filter((item) => item.kind);
  const total = sorted.reduce((sum, item) => sum + wornDates(item).length, 0);
  countTo(byId("worn-total"), total);
  byId("worn-text").textContent = `keer een kledingstuk gedragen, ${sorted.filter(lastWorn).length} van de ${sorted.length} stukken`;
  byId("worn-empty").hidden = total > 0;

  const colors = COLORS.map((color) => [color, items.filter((item) => item.color === color).length])
    .filter(([, count]) => count)
    .sort((a, b) => b[1] - a[1]);
  byId("color-counts").parentElement.hidden = colors.length === 0;
  byId("color-counts").replaceChildren(...colors.map(([color, count]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "color-count";
    button.style.setProperty("--swatch", SWATCHES[color]);
    button.innerHTML = `${capitalize(color)} <b>${count}</b>`;
    button.addEventListener("click", () => {
      applyFilter({ kind: null, color, season: "", brand: "" });
      location.hash = "#kast";
    });
    return button;
  }));

  const favorites = mostWorn(sorted);
  byId("favorites-card").hidden = favorites.length === 0;
  byId("favorites").replaceChildren(...favorites.map((item) => itemRow(item, `${wornDates(item).length} keer gedragen`)));

  const idle = sorted
    .map((item) => [item, idleDays(item, today())])
    .filter(([, days]) => days >= LONG_AGO)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  byId("idle").replaceChildren(
    ...idle.map(([item, days]) => itemRow(item, `${days} dagen ${lastWorn(item) ? "niet gedragen" : "in je kast en nog niet gedragen"}`)),
  );
  byId("idle-empty").hidden = idle.length > 0;

  const sell = sorted.map((item) => [item, sellReason(item, today())]).filter(([, reason]) => reason);
  byId("sell").replaceChildren(...sell.map(([item, reason]) => itemRow(item, reason)));
  byId("sell-empty").hidden = sell.length > 0;
}

function itemRow(item, text) {
  const row = document.createElement("li");
  row.innerHTML = `<button type="button"><img alt="" loading="lazy"><span><strong></strong><span class="muted"></span></span></button>`;
  row.dataset.item = item.id;
  row.querySelector("img").src = photoUrl(item);
  row.querySelector("strong").textContent = describe(item);
  row.querySelector(".muted").textContent = text;
  row.querySelector("button").addEventListener("click", () => openItem(item));
  return row;
}
