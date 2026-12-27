// Saves the clothes, photos included, and the outfits in IndexedDB: a database inside the browser. Nothing is sent anywhere.

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("wardrobe", 2);
  // Runs once per browser when the version goes up. What is already there stays.
  request.onupgradeneeded = ({ oldVersion }) => {
    if (oldVersion < 1) request.result.createObjectStore("items", { keyPath: "id" });
    if (oldVersion < 2) request.result.createObjectStore("outfits", { keyPath: "id" });
  };
  request.onsuccess = () => {
    request.result.onversionchange = () => request.result.close(); // lets a newer version in another tab continue
    resolve(request.result);
  };
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error("The site is still open in another tab"));
});
database.catch(() => {}); // whoever uses it shows the error

// Runs one action and waits until it is really saved. Everything in one action succeeds or fails together.
async function store(names, mode, action) {
  const transaction = (await database).transaction(names, mode);
  const request = action(...names.map((name) => transaction.objectStore(name)));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

const readItems = () => store(["items"], "readonly", (items) => items.getAll());
const saveItem = (item) => store(["items"], "readwrite", (items) => items.put(item));
const saveItems = (list) =>
  store(["items"], "readwrite", (items) => {
    for (const item of list) items.put(item);
  });

const readOutfits = () => store(["outfits"], "readonly", (outfits) => outfits.getAll());
const saveOutfit = (outfit) => store(["outfits"], "readwrite", (outfits) => outfits.put(outfit));
const deleteOutfit = (id) => store(["outfits"], "readwrite", (outfits) => outfits.delete(id));

// Also takes the item out of its outfits. An outfit with nothing left disappears.
const deleteItem = (id, changedOutfits) =>
  store(["items", "outfits"], "readwrite", (items, outfits) => {
    items.delete(id);
    for (const outfit of changedOutfits) {
      if (outfit.items.length) outfits.put(outfit);
      else outfits.delete(outfit.id);
    }
  });
