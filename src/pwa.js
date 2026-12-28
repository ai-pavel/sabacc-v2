/* Offline support: registers sw.js on the published site (not on the local
   dev server, so edits show up at once). A new build waits and takes over
   only while no game is on screen; it is used from the next launch. */
(() => {
  if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;
  const inGame = () => document.getElementById("game")?.style.display === "block";
  navigator.serviceWorker.register("sw.js").then((reg) => {
    const update = () => { if (reg.waiting && !inGame()) reg.waiting.postMessage("skipWaiting"); };
    update();
    reg.addEventListener("updatefound", () => reg.installing?.addEventListener("statechange", update));
    document.addEventListener("visibilitychange", update);
    setInterval(update, 30000);
  }).catch((e) => console.warn("service worker:", e));
})();
