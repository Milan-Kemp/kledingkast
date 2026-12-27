const byId = (id) => document.getElementById(id);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

const MAX_SIZE = 1200; // pixels; sharp enough for the screen and a photo stays small
const filter = { kind: null, color: "", season: "", brand: "" };
const photoUrls = new Map(); // id -> address of the photo in memory
let items = [];
let editing = null;

// Runs an action and shows the message in errorElement when it fails
async function attempt(errorElement, message, action) {
  errorElement.hidden = true;
  try {
    await action();
  } catch (error) {
    console.error(error);
    errorElement.textContent = message;
    errorElement.hidden = false;
  }
}

function showStatus(text) {
  byId("status").textContent = text;
  byId("status").hidden = !text;
}

function photoUrl(item) {
  if (!photoUrls.has(item.id)) photoUrls.set(item.id, URL.createObjectURL(item.photo));
  return photoUrls.get(item.id);
}

const describe = (item) =>
  item.kind ? capitalize([item.kind, item.color, item.brand].filter(Boolean).join(", ")) : "Nog indelen";
const unsorted = () => items.filter((item) => !item.kind);

async function loadItems() {
  items = (await readItems()).sort((a, b) => b.added - a.added);
  render();
}

function fillSelect(select, values, emptyText, selected) {
  const options = values.map((value) => new Option(capitalize(value), value));
  if (emptyText) options.unshift(new Option(emptyText, ""));
  select.replaceChildren(...options);
  select.value = selected;
}

function render() {
  byId("total").textContent = items.length;
  byId("total-text").textContent = countText(items.length);
  byId("sort").hidden = unsorted().length === 0;
  byId("sort").textContent = `${unsorted().length} nog indelen`;

  // Only offer what is in the wardrobe, and forget a filter that no longer exists
  const used = (field, order) => order.filter((value) => items.some((item) => item[field] === value));
  const kinds = used("kind", ["", ...KINDS]);
  const colors = used("color", COLORS);
  const brands = [...new Set(items.map((item) => item.brand))].filter(Boolean).sort((a, b) => a.localeCompare(b));
  if (!kinds.includes(filter.kind)) filter.kind = null;
  if (!colors.includes(filter.color)) filter.color = "";
  if (!brands.includes(filter.brand)) filter.brand = "";

  byId("filters").hidden = items.length === 0;
  byId("kinds").replaceChildren(kindButton("Alles", null), ...kinds.map((kind) => kindButton(kind || "nog indelen", kind)));
  fillSelect(byId("filter-color"), colors, "Alle kleuren", filter.color);
  fillSelect(byId("filter-season"), SEASONS.filter((season) => season !== ALL_YEAR), "Alle seizoenen", filter.season);
  fillSelect(byId("filter-brand"), brands, "Alle merken", filter.brand);
  byId("brands").replaceChildren(...brands.map((brand) => new Option(brand, brand)));

  const shown = items.filter((item) => matches(item, filter));
  byId("grid").replaceChildren(...shown.map(itemCard));
  byId("empty").hidden = shown.length > 0;
  byId("empty").textContent = items.length
    ? "Niets gevonden. Kies een ander filter."
    : "Je kast is nog leeg. Voeg foto's toe, één foto per kledingstuk.";
}

function kindButton(text, kind) {
  const count = kind === null ? items.length : items.filter((item) => item.kind === kind).length;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = `${capitalize(text)} ${count}`;
  button.setAttribute("aria-pressed", filter.kind === kind);
  button.addEventListener("click", () => {
    filter.kind = kind;
    render();
  });
  return button;
}

function itemCard(item) {
  const card = document.createElement("li");
  card.innerHTML = `<button type="button"><img alt="" loading="lazy"><span></span></button>`;
  card.querySelector("img").src = photoUrl(item);
  card.querySelector("span").textContent = describe(item);
  card.querySelector("button").addEventListener("click", () => openItem(item));
  return card;
}

for (const field of ["color", "season", "brand"]) {
  byId(`filter-${field}`).addEventListener("change", (event) => {
    filter[field] = event.target.value;
    render();
  });
}

/* Adding photos */

// Makes a photo smaller. Fails when the browser cannot read this kind of image.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // PNG for everything else, because JPEG would make a transparent background black
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
  if (!blob) throw new Error("no image");
  return blob;
}

async function addPhotos(files) {
  const unreadable = [];
  let added = 0;
  for (const file of files) {
    showStatus(`Foto ${added + unreadable.length + 1} van ${files.length}…`);
    let photo;
    try {
      photo = await shrink(file);
    } catch {
      unreadable.push(file.name);
      continue;
    }
    await saveItem({
      id: crypto.randomUUID(), photo, kind: "", color: "", season: ALL_YEAR, brand: "", note: "", added: Date.now(),
    });
    added += 1;
  }
  showStatus(
    unreadable.length
      ? `${added} toegevoegd. Deze kan je browser niet lezen: ${unreadable.join(", ")}. Sla ze op als JPG en probeer het opnieuw.`
      : "",
  );
}

byId("add").addEventListener("click", () => byId("photos").click());
byId("photos").addEventListener("change", async (event) => {
  const files = [...event.target.files];
  event.target.value = ""; // so the same photo can be chosen again
  if (!files.length) return;
  byId("add").disabled = true;
  navigator.storage?.persist?.(); // asks the browser not to clean this up by itself
  await attempt(byId("error"), "Niet alle foto's zijn opgeslagen. Misschien is de opslag van je browser vol.", () => addPhotos(files));
  byId("add").disabled = false;
  if (!byId("error").hidden) showStatus("");
  await attemptLoad(); // also after an error, so you see what is saved
  sortNext();
});

/* Changing one item */

const form = byId("form");
fillSelect(form.elements.kind, KINDS, "Kies een soort", "");
fillSelect(form.elements.color, COLORS, "Geen", "");
fillSelect(form.elements.season, SEASONS, null, ALL_YEAR);

function openItem(item) {
  editing = item;
  for (const field of ["kind", "color", "season", "brand", "note"]) form.elements[field].value = item[field];
  byId("preview").src = photoUrl(item);
  byId("dialog-title").textContent = item.kind ? "Kledingstuk wijzigen" : `Nog ${unsorted().length} in te delen`;
  byId("form-error").hidden = true;
  if (!byId("dialog").open) byId("dialog").showModal();
  form.elements.kind.focus();
}

function sortNext() {
  const [next] = unsorted();
  if (next) openItem(next);
  else byId("dialog").close();
}

byId("sort").addEventListener("click", sortNext);
byId("cancel").addEventListener("click", () => byId("dialog").close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  attempt(byId("form-error"), "Opslaan lukt niet.", async () => {
    const wasUnsorted = !editing.kind;
    const values = Object.fromEntries(new FormData(form));
    await saveItem({ ...editing, ...values, brand: values.brand.trim(), note: values.note.trim() });
    await loadItems();
    if (wasUnsorted) sortNext();
    else byId("dialog").close();
  });
});

byId("delete").addEventListener("click", () => {
  if (!confirm("Dit kledingstuk verwijderen? Dit kun je niet ongedaan maken.")) return;
  attempt(byId("form-error"), "Verwijderen lukt niet.", async () => {
    await deleteItem(editing.id);
    URL.revokeObjectURL(photoUrls.get(editing.id));
    photoUrls.delete(editing.id);
    byId("dialog").close();
    await loadItems();
  });
});

/* Backup: one JSON file with everything in it */

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

byId("export").addEventListener("click", () =>
  attempt(byId("error"), "Kopie maken lukt niet.", async () => {
    const copies = [];
    for (const item of items) copies.push({ ...item, photo: await toDataUrl(item.photo) });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ items: copies })], { type: "application/json" }));
    link.download = `kledingkast-${new Date().toLocaleDateString("sv-SE")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }),
);

byId("import").addEventListener("click", () => byId("backup").click());
byId("backup").addEventListener("change", (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  showStatus("");
  attempt(byId("error"), "Terugzetten lukt niet. Kies een bestand dat je hier hebt gedownload.", async () => {
    const copies = JSON.parse(await file.text()).items.map(checkBackupItem); // check everything before saving anything
    // What is already here stays as it is, because it may be newer than the copy
    const missing = copies.filter((copy) => !items.some((item) => item.id === copy.id));
    for (const copy of missing) await saveItem({ ...copy, photo: await (await fetch(copy.photo)).blob() });
    await loadItems();
    showStatus(`${missing.length} teruggezet, ${copies.length - missing.length} had je al.`);
  });
});

const attemptLoad = () => attempt(byId("error"), "Je kast laden lukt niet. In een privévenster werkt opslaan soms niet.", loadItems);
attemptLoad();
