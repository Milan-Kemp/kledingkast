// Saves the clothes, photos included, in IndexedDB: a database inside the browser. Nothing is sent anywhere.

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("wardrobe", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("items", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
database.catch(() => {}); // whoever uses it shows the error

// Runs one action and waits until it is really saved
async function store(mode, action) {
  const transaction = (await database).transaction("items", mode);
  const request = action(transaction.objectStore("items"));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

const readItems = () => store("readonly", (items) => items.getAll());
const saveItem = (item) => store("readwrite", (items) => items.put(item));
const deleteItem = (id) => store("readwrite", (items) => items.delete(id));
