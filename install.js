// The wardrobe as an app on your phone or computer

const isApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// An iPad says it is a Mac, but a Mac has no touch screen
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

navigator.serviceWorker?.register("sw.js").catch((error) => console.warn("No copy for offline use", error));
if (isApp) navigator.storage?.persist?.(); // asks the browser never to clean up the clothes by itself

// Safari deletes the data of websites you do not use for seven days, but not of apps on the home screen.
// That app has its own storage, so it starts empty.
function showInstall() {
  byId("install-card").hidden = isApp || !isApple;
  byId("install-move").hidden = items.length === 0;
}

// Chrome and Edge tell when the site can be installed, and then a button is enough
let installPrompt = null;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  byId("install").hidden = false;
});
byId("install-button").addEventListener("click", async () => {
  byId("install").hidden = true; // the question can be asked only once
  await installPrompt.prompt();
});
