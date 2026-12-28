// The rules of the wardrobe, without the page or the storage, so they are easy to test

const KINDS = ["top", "trui", "jas", "broek", "schoenen", "accessoire"];
const COLORS = ["zwart", "wit", "grijs", "beige", "bruin", "blauw", "groen", "rood", "roze", "paars", "oranje", "geel", "meerdere kleuren"];
const ALL_YEAR = "hele jaar";
const SEASONS = [ALL_YEAR, "zomer", "winter"];

// Oefening voor Milan: bij 1 moet er "kledingstuk" staan. Test met: node --test
function countText(count) {
  return "kledingstukken";
}

// Oefening voor Milan: van "licht" naar "donker" en andersom. Test met: node --test
function otherTheme(theme) {
  return "";
}

// Oefening voor Milan: van "Sam" naar "Kast van Sam", en zonder naam (dus "") naar "Mijn kast". Test met: node --test
function closetTitle(name) {
  return "";
}

// kind: null shows everything, "" shows what still has no kind. The others: "" shows everything.
function matches(item, filter) {
  return (
    (filter.kind === null || item.kind === filter.kind) &&
    (!filter.color || item.color === filter.color) &&
    (!filter.season || item.season === filter.season || item.season === ALL_YEAR) &&
    (!filter.brand || item.brand === filter.brand)
  );
}

// Compares the numbers of a photo with those of every description. Returns "" when in doubt.
function pickKind(vector, descriptions) {
  const length = Math.hypot(...vector);
  const scores = descriptions.map(({ vector: other }) =>
    Math.exp((100 * other.reduce((sum, value, i) => sum + value * vector[i], 0)) / length),
  );
  const total = scores.reduce((sum, score) => sum + score, 0);
  const shares = {};
  descriptions.forEach(({ kind }, i) => (shares[kind] = (shares[kind] ?? 0) + scores[i] / total));
  const [kind, share] = Object.entries(shares).sort((a, b) => b[1] - a[1])[0];
  return share >= 0.6 ? kind : "";
}

// The name of one color. Red, green and blue go from 0 to 255.
function colorName(red, green, blue) {
  const max = Math.max(red, green, blue);
  const difference = max - Math.min(red, green, blue); // small = close to gray

  if (max < 30 || (max < 64 && difference < 20)) return "zwart";
  if (difference < 25) return max > 190 ? "wit" : "grijs";

  // Hue: the place on the color wheel, from 0 to 360 degrees
  let hue;
  if (max === red) hue = (60 * (green - blue)) / difference;
  else if (max === green) hue = 120 + (60 * (blue - red)) / difference;
  else hue = 240 + (60 * (red - green)) / difference;
  if (hue < 0) hue += 360;

  if (hue >= 12 && hue < 68) {
    if (max < 150) return hue < 48 ? "bruin" : "groen"; // dark orange is brown, dark yellow is olive green
    if (difference < 90) return "beige"; // pale orange or yellow
  }
  if (hue < 12 || hue >= 345) return max > 200 && difference < 130 ? "roze" : "rood";
  if (hue < 42) return "oranje";
  if (hue < 68) return "geel";
  if (hue < 170) return "groen";
  if (hue < 260) return "blauw";
  if (hue < 295) return "paars";
  return "roze";
}

// The color of a cut-out garment. pixels: red, green, blue, alpha, red, green, ...
function garmentColor(pixels) {
  const counts = {};
  let total = 0;
  for (let i = 0; i < pixels.length; i += 4 * 7) { // every 7th pixel is enough
    if (pixels[i + 3] < 200) continue; // background or edge
    const name = colorName(pixels[i], pixels[i + 1], pixels[i + 2]);
    counts[name] = (counts[name] ?? 0) + 1;
    total += 1;
  }
  if (!total) return "";
  const [name, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count / total >= 0.4 ? name : "meerdere kleuren";
}

// Keeps only the fields we know from a backup file; anyone can edit such a file
// Puts a piece in an outfit, or takes it out again. One piece per kind, but as many accessories as you like.
function togglePiece(pieces, item) {
  if (pieces.some((piece) => piece.id === item.id)) return pieces.filter((piece) => piece.id !== item.id);
  const stay = item.kind === "accessoire" ? pieces : pieces.filter((piece) => piece.kind !== item.kind);
  return [...stay, item];
}

// Oefening voor Milan: geef alle setjes terug waar dit kledingstuk in zit. Test met: node --test
// Een setje ziet er zo uit: { id: "s1", name: "Werk", items: ["id van een broek", "id van een trui"] }
function outfitsWith(outfits, itemId) {
  return [];
}

/* Wearing. Days are written as 2027-01-31, so alphabetical order is also the order in time. */

const wornDates = (item) => item.worn ?? []; // missing in clothes from before this existed
const lastWorn = (item) => wornDates(item).at(-1) ?? "";
const changeWorn = (dates, date, worn) =>
  worn ? [...new Set([...dates, date])].sort() : dates.filter((other) => other !== date);
const formatDate = (date) =>
  new Date(date).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// How many days ago you last wore it, or added it when you never wore it
function idleDays(item, today) {
  const since = lastWorn(item) || new Date(item.added).toLocaleDateString("sv-SE");
  return Math.round((Date.parse(today) - Date.parse(since)) / 86_400_000);
}

// Why you might sell it, or "" to keep it. Summer and winter clothes get a full year.
function sellReason(item, today) {
  if (item.rarely) return "Je draagt dit bijna nooit.";
  const allYear = item.season === ALL_YEAR;
  if (idleDays(item, today) < (allYear ? 182 : 365)) return "";
  const period = allYear ? "Al een half jaar" : "Al een jaar";
  return lastWorn(item)
    ? `${period} niet gedragen, laatst op ${formatDate(lastWorn(item))}.`
    : `${period} in je kast en nog niet gedragen.`;
}

// Oefening voor Milan: geef de vijf meest gedragen kledingstukken terug, het meest gedragen stuk eerst.
// Wat nooit gedragen is, hoort er niet bij. wornDates(item).length is het aantal keer. Test met: node --test
function mostWorn(items) {
  return [];
}

// Oefening voor Milan: het nummer van het volgende kledingstuk. Na het laatste komt weer het eerste.
// De nummers beginnen bij 0, dus van 5 stukken heeft het laatste nummer 4. Test met: node --test
function nextPiece(index, count) {
  return null;
}

/* Suggesting an outfit, with fixed rules */

const CALM_COLORS = ["zwart", "wit", "grijs", "beige", "bruin", "blauw"]; // go with everything
const isLoud = (item) => item.color !== "" && !CALM_COLORS.includes(item.color);

// What the colors of a mixed outfit do together
function colorHint(pieces) {
  if (pieces.some((item) => !item.color)) return "Vul bij elk stuk een kleur in, dan zie je hier of het past.";
  const loud = pieces.filter(isLoud).length;
  if (loud === 0) return "Rustige kleuren, dat past altijd.";
  if (loud === 1) return "Eén opvallende kleur, mooi in balans.";
  return `${loud} opvallende kleuren, dat is gewaagd.`;
}

// April up to and including September is summer
function seasonOf(month) {
  if (month >= 4 && month <= 9) return "zomer";
  return "winter";
}

// Takes one item from every list, with at most one loud color. Goes back a step when it gets stuck.
function combine(lists, chosen = []) {
  if (!lists.length) return chosen;
  for (const item of lists[0]) {
    if (isLoud(item) && chosen.some(isLoud)) continue;
    const outfit = combine(lists.slice(1), [...chosen, item]);
    if (outfit) return outfit;
  }
  return null;
}

// Returns the clothes for one outfit, or null when nothing fits. season "" means: any season.
function suggestOutfit(items, season, today, random = Math.random) {
  const fits = items.filter((item) => !item.rarely && (!season || [season, ALL_YEAR].includes(item.season)));
  const ofKind = (...kinds) => fits.filter((item) => kinds.includes(item.kind));
  const tops = ofKind("top");
  const upper = season === "zomer" && tops.length ? tops : ofKind("top", "trui");
  const pants = ofKind("broek");
  if (!upper.length || !pants.length) return null;

  // Random order, but the longer something was not worn, the better its chance to be first
  const shuffle = (list) =>
    list
      .map((item) => [item, random() ** (1 / (Math.max(0, idleDays(item, today)) + 1))])
      .sort((a, b) => b[1] - a[1])
      .map(([item]) => item);
  const lists = [upper, pants, ofKind("schoenen"), season === "winter" ? ofKind("jas") : []];
  return combine(lists.filter((list) => list.length).map(shuffle));
}

// Explains a suggestion, only with things that are true for these clothes
function explainOutfit(pieces, season, today) {
  const reasons = [];
  const unknown = pieces.filter((item) => !item.color).map((item) => `de ${item.kind}`);
  const loud = pieces.find(isLoud);
  if (unknown.length) reasons.push(`Kijk zelf even naar de kleuren, want bij ${unknown.join(" en ")} is er geen ingevuld.`);
  else if (!loud) reasons.push("Alleen rustige kleuren, die passen bij elkaar.");
  else if (loud.color === "meerdere kleuren") reasons.push(`Alleen de ${loud.kind} valt op, de rest is rustig.`);
  else reasons.push(`${loud.color[0].toUpperCase()}${loud.color.slice(1)} is de enige opvallende kleur, de rest is rustig.`);

  if (season === "winter" && pieces.some((item) => item.kind === "jas")) reasons.push("Het is een koude maand, dus er zit een jas bij.");
  else if (season === "winter") reasons.push("Het is een koude maand, dus geen zomerkleding.");
  else if (season === "zomer") reasons.push("Het is een warme maand, dus geen winterkleding.");

  const longest = pieces.reduce((a, b) => (idleDays(b, today) > idleDays(a, today) ? b : a));
  const days = idleDays(longest, today);
  if (days >= 14) {
    reasons.push(lastWorn(longest)
      ? `De ${longest.kind} droeg je al ${days} dagen niet.`
      : `De ${longest.kind} heb je nog nooit als gedragen aangeklikt.`);
  }
  return reasons.join(" ");
}

function checkBackupOutfit(outfit) {
  const good =
    outfit !== null &&
    typeof outfit === "object" &&
    [outfit.id, outfit.name].every((value) => typeof value === "string" && value) &&
    Array.isArray(outfit.items) &&
    outfit.items.every((id) => typeof id === "string") &&
    Number.isFinite(outfit.added);
  if (!good) throw new Error("not a backup of this wardrobe");
  const { id, name, items, added } = outfit;
  return { id, name, items, added };
}

const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));
const isPhoto = (text) => /^data:image\/(jpeg|png|webp);base64,/.test(text);

function checkBackupItem(item) {
  const valid =
    typeof item?.id === "string" &&
    isPhoto(item.photo) &&
    (!item.cutout || isPhoto(item.cutout)) && // missing in copies from before the cut-outs
    ["", ...KINDS].includes(item.kind) &&
    ["", ...COLORS].includes(item.color) &&
    SEASONS.includes(item.season) &&
    [item.brand, item.note].every((text) => typeof text === "string") &&
    (item.worn === undefined || (Array.isArray(item.worn) && item.worn.every(isDay))) && // missing in older copies
    Number.isFinite(item.added);
  if (!valid) throw new Error("Dit is geen geldige reservekopie.");
  const { id, photo, cutout, kind, color, season, brand, note, added } = item;
  const worn = [...new Set(wornDates(item))].sort();
  return {
    id, photo, cutout, showOriginal: item.showOriginal === true, kind, color, season, brand, note, added,
    worn, rarely: item.rarely === true,
  };
}

if (typeof module !== "undefined") module.exports = { nextPiece, colorHint, closetTitle, otherTheme, seasonOf, suggestOutfit, explainOutfit, changeWorn, idleDays, sellReason, mostWorn, matches, checkBackupItem, checkBackupOutfit, togglePiece, outfitsWith, countText, pickKind, colorName, garmentColor };
