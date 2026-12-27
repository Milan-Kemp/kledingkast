const byId = (id) => document.getElementById(id);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

const MAX_SIZE = 1200; // pixels; sharp enough for the screen and a photo stays small
const filter = { kind: null, color: "", season: "", brand: "" };
const photoUrls = new Map(); // photo -> its address in memory
let items = [];
let editing = null;
let analyzing = false;

const TABS = { "#kast": "wardrobe", "#setjes": "outfits", "#overzicht": "overview" };
function showTab() {
  const current = TABS[location.hash] ?? "wardrobe";
  for (const name of Object.values(TABS)) {
    byId(`tab-${name}`).hidden = name !== current;
    if (name === current) byId(`link-${name}`).setAttribute("aria-current", "page");
    else byId(`link-${name}`).removeAttribute("aria-current");
  }
}
addEventListener("hashchange", () => {
  showTab();
  arrive(document.querySelectorAll("main > section:not([hidden]) > :not(#outfit-grid), #outfit-grid > li"));
});
showTab();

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

function photoUrl(item, showOriginal = item.showOriginal) {
  const photo = item.cutout && !showOriginal ? item.cutout : item.photo;
  if (!photoUrls.has(photo)) photoUrls.set(photo, URL.createObjectURL(photo));
  return photoUrls.get(photo);
}

// Changes one item on the page and in the database
async function updateItem(id, changes) {
  const item = items.find((other) => other.id === id);
  if (!item) return; // deleted in the meantime
  Object.assign(item, changes);
  await saveItem(item);
}

const describe = (item) =>
  item.kind ? capitalize([item.kind, item.color, item.brand].filter(Boolean).join(", ")) : "Nog indelen";
const unsorted = () => items.filter((item) => !item.kind);
const waiting = () => items.filter((item) => item.cutout === undefined); // null means: tried, nothing found

async function loadItems() {
  for (const url of photoUrls.values()) URL.revokeObjectURL(url);
  photoUrls.clear();
  const newestFirst = (a, b) => b.added - a.added;
  items = (await readItems()).sort(newestFirst);
  outfits = (await readOutfits()).sort(newestFirst);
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

  byId("analyze").hidden = analyzing || waiting().length === 0;
  byId("analyze").textContent = `Achtergrond weghalen (${waiting().length})`;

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
  // Everything hangs in the wardrobe. A filter gives the plain overview, because that searches faster.
  const filtered = filter.kind !== null || filter.color || filter.season || filter.brand;
  renderCloset(filtered ? [] : shown, items.length === 0);
  byId("grid").replaceChildren(...(filtered ? shown.map(itemCard) : []));
  byId("empty").hidden = shown.length > 0;
  byId("empty").textContent = items.length
    ? "Niets gevonden. Kies een ander filter."
    : "Je kast is nog leeg. Voeg foto's toe, één foto per kledingstuk.";
  renderOutfits();
  renderOverview();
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
    arrive(document.querySelectorAll("#grid > li, #closet > section"));
  });
  return button;
}

function itemCard(item) {
  const card = document.createElement("li");
  card.innerHTML = `<button type="button"><img alt="" loading="lazy"><span></span></button>`;
  card.dataset.item = item.id;
  card.querySelector("img").src = photoUrl(item);
  card.querySelector("span").textContent = describe(item);
  card.querySelector("button").addEventListener("click", () => openItem(item));
  return card;
}

for (const field of ["color", "season", "brand"]) {
  byId(`filter-${field}`).addEventListener("change", (event) => {
    filter[field] = event.target.value;
    render();
    arrive(document.querySelectorAll("#grid > li, #closet > section"));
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
  if (wantsAnalysis()) await analyzeWaiting();
  if (!document.querySelector("dialog[open]")) sortNext();
});

/* Cutting out the background, and guessing kind and color */

const DOWNLOAD_MB = 185;

// Asks once, because the models are a big download
function wantsAnalysis() {
  if (!waiting().length) return false;
  if (!localStorage.getItem("analyze")) {
    const yes = confirm(
      `Achtergrond weghalen en soort en kleur alvast invullen? Dat downloadt eenmalig ongeveer ${DOWNLOAD_MB} MB, dus doe dit op wifi. Je foto's blijven op dit apparaat.`,
    );
    localStorage.setItem("analyze", yes ? "yes" : "no");
  }
  return localStorage.getItem("analyze") === "yes";
}

function analyzePhoto(worker, item, showProgress) {
  return new Promise((resolve, reject) => {
    worker.onerror = (event) => reject(new Error(event.message));
    worker.onmessage = ({ data }) => {
      if (data.downloaded) showProgress(data.downloaded);
      else if (data.error) reject(new Error(data.error));
      else resolve(data.result);
    };
    worker.postMessage({ id: item.id, photo: item.photo });
  });
}

async function analyzeWaiting() {
  if (analyzing) return; // photos added meanwhile are picked up by the loop below
  analyzing = true;
  const earlierStatus = byId("status").textContent; // for example about unreadable photos
  const worker = new Worker("worker.js");
  let done = 0;
  await attempt(byId("error"), "Achtergrond weghalen lukt niet. Je foto's zijn wel bewaard. Controleer je internet en probeer het later opnieuw.", async () => {
    while (waiting().length) {
      const [item] = waiting();
      const text = `Achtergrond weghalen: ${done + 1} van ${done + waiting().length}…`;
      showStatus(text);
      const result = await analyzePhoto(worker, item, (bytes) =>
        showStatus(`Eerste keer: modellen laden, ${Math.round(bytes / 1e6)} van ongeveer ${DOWNLOAD_MB} MB…`),
      );
      await updateItem(item.id, result);
      done += 1;
      render();
    }
  });
  worker.terminate(); // frees a lot of memory; the models stay in the browser's cache
  analyzing = false;
  showStatus(earlierStatus);
  render();
}

byId("analyze").addEventListener("click", async () => {
  localStorage.setItem("analyze", "yes");
  await analyzeWaiting();
});

/* Changing one item */

const form = byId("form");
fillSelect(form.elements.kind, KINDS, "Kies een soort", "");
fillSelect(form.elements.color, COLORS, "Geen", "");
fillSelect(form.elements.season, SEASONS, null, ALL_YEAR);

function openItem(item) {
  editing = item;
  for (const field of ["season", "brand", "note"]) form.elements[field].value = item[field];
  // An item without a kind has not been checked yet, so there the guess may help
  const { kind, color } = item.kind ? item : { kind: item.guess?.kind ?? "", color: item.guess?.color ?? "" };
  form.elements.kind.value = kind;
  form.elements.color.value = color;
  byId("guessed").hidden = Boolean(item.kind) || !(kind || color);
  form.elements.showOriginal.checked = Boolean(item.showOriginal);
  byId("original").hidden = !item.cutout;
  form.elements.rarely.checked = Boolean(item.rarely);
  byId("item-wear").hidden = !item.kind;
  itemWear.open();
  byId("preview").src = photoUrl(item);
  const count = outfitsWith(outfits, item.id).length;
  byId("in-outfits").textContent = `Zit in ${count} ${outfitWord(count)}.`;
  byId("in-outfits").hidden = count === 0;
  byId("dialog-title").textContent = item.kind ? "Kledingstuk wijzigen" : `Nog ${unsorted().length} in te delen`;
  byId("form-error").hidden = true;
  if (!byId("dialog").open) {
    byId("dialog").showModal();
    takeOut(item);
  }
  form.elements.kind.focus();
}

function sortNext() {
  const [next] = unsorted();
  if (next) openItem(next);
  else byId("dialog").close();
}

form.elements.showOriginal.addEventListener("change", (event) => {
  byId("preview").src = photoUrl(editing, event.target.checked);
});
byId("sort").addEventListener("click", sortNext);
byId("cancel").addEventListener("click", () => byId("dialog").close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  attempt(byId("form-error"), "Opslaan lukt niet.", async () => {
    const wasUnsorted = !editing.kind;
    const { kind, color, season, brand, note } = Object.fromEntries(new FormData(form));
    const showOriginal = form.elements.showOriginal.checked;
    const rarely = form.elements.rarely.checked;
    await updateItem(editing.id, { kind, color, season, brand: brand.trim(), note: note.trim(), showOriginal, rarely });
    await loadItems();
    if (wasUnsorted) sortNext();
    else byId("dialog").close();
  });
});

byId("delete").addEventListener("click", () => {
  const count = outfitsWith(outfits, editing.id).length;
  const consequence = count
    ? `Het zit in ${count} ${outfitWord(count)} en verdwijnt daar ook uit.`
    : "Zit het in een setje, dan verdwijnt het daar ook uit.";
  if (!confirm(`Dit kledingstuk verwijderen? ${consequence} Dit kun je niet ongedaan maken.`)) return;
  attempt(byId("form-error"), "Verwijderen lukt niet.", async () => {
    const changed = outfits
      .map((outfit) => ({ ...outfit, items: outfit.items.filter((id) => id !== editing.id) }))
      .filter((outfit, i) => outfit.items.length < outfits[i].items.length);
    await deleteItem(editing.id, changed);
    await loadItems(); // first, so it does not fly back to its place
    byId("dialog").close();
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
    for (const item of items) {
      copies.push({ ...item, photo: await toDataUrl(item.photo), cutout: item.cutout && (await toDataUrl(item.cutout)) });
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ name: closetName(), items: copies, outfits })], { type: "application/json" }));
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
    const backup = JSON.parse(await file.text());
    // Check everything before saving anything. Copies from before the outfits have none.
    const copies = backup.items.map(checkBackupItem);
    const outfitCopies = (backup.outfits ?? []).map(checkBackupOutfit);
    // What is already here stays as it is, because it may be newer than the copy
    const missing = copies.filter((copy) => !items.some((item) => item.id === copy.id));
    const toBlob = async (url) => (await fetch(url)).blob();
    for (const copy of missing) {
      await saveItem({ ...copy, photo: await toBlob(copy.photo), cutout: copy.cutout && (await toBlob(copy.cutout)) });
    }
    const missingOutfits = outfitCopies.filter((copy) => !outfits.some((outfit) => outfit.id === copy.id));
    for (const copy of missingOutfits) await saveOutfit(copy);
    if (!closetName() && typeof backup.name === "string") setClosetName(backup.name.slice(0, 30));
    await loadItems();
    showStatus(`Teruggezet: kledingstukken ${missing.length}, setjes ${missingOutfits.length}. Wat je al had, is niet veranderd.`);
  });
});

const attemptLoad = () => attempt(byId("error"), "Je kast laden lukt niet. Sluit andere tabbladen met deze site en ververs de pagina. In een privévenster werkt opslaan soms niet.", loadItems);
addEventListener("DOMContentLoaded", async () => { // when the other scripts are there too
  await attemptLoad();
  openDoors();
});
