// The rules of the wardrobe, without the page or the storage, so they are easy to test

const KINDS = ["top", "trui", "jas", "broek", "schoenen", "accessoire"];
const COLORS = ["zwart", "wit", "grijs", "beige", "bruin", "blauw", "groen", "rood", "roze", "paars", "oranje", "geel", "meerdere kleuren"];
const ALL_YEAR = "hele jaar";
const SEASONS = [ALL_YEAR, "zomer", "winter"];

// Oefening voor Milan: bij 1 moet er "kledingstuk" staan. Test met: node --test
function countText(count) {
  return "kledingstukken";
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

// Keeps only the fields we know from a backup file; anyone can edit such a file
function checkBackupItem(item) {
  const valid =
    typeof item?.id === "string" &&
    /^data:image\/(jpeg|png);base64,/.test(item.photo) &&
    ["", ...KINDS].includes(item.kind) &&
    ["", ...COLORS].includes(item.color) &&
    SEASONS.includes(item.season) &&
    [item.brand, item.note].every((text) => typeof text === "string") &&
    Number.isFinite(item.added);
  if (!valid) throw new Error("Dit is geen geldige reservekopie.");
  const { id, photo, kind, color, season, brand, note, added } = item;
  return { id, photo, kind, color, season, brand, note, added };
}

if (typeof module !== "undefined") module.exports = { matches, checkBackupItem, countText };
