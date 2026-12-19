// Kauppalista – service worker
// Sovellus toimii ilman verkkoa välimuistista. Uusi versio otetaan käyttöön,
// kun käyttäjä painaa sovelluksessa ”Päivitä”.
//
// TÄRKEÄÄ: kasvata VERSIO-numeroa aina, kun mitä tahansa sovelluksen tiedostoa muutetaan.
// Muuten puhelimeen asennettu sovellus ei huomaa päivitystä.

const VERSIO = "1.3.0";
const VALIMUISTI = `kauppalista-${VERSIO}`;
const TIEDOSTOT = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./kuvat.js",
  "./tuotepankki.js",
  "./synkka.js",
  "./config.js",
  "./vendor/supabase.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
];

self.addEventListener("install", (e) => {
  // cache: "reload" ohittaa selaimen HTTP-välimuistin, jotta uusi versio haetaan varmasti.
  e.waitUntil(
    caches.open(VALIMUISTI).then((c) => c.addAll(TIEDOSTOT.map((u) => new Request(u, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((avaimet) => Promise.all(avaimet.filter((k) => k.startsWith("kauppalista-") && k !== VALIMUISTI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

// Sovelluksen omat tiedostot välimuistista (nopea ja toimii offline).
// Muut pyynnöt (Supabase, tuotesivulinkit) menevät suoraan verkkoon.
self.addEventListener("fetch", (e) => {
  const pyynto = e.request;
  const url = new URL(pyynto.url);
  if (pyynto.method !== "GET" || url.origin !== location.origin) return;
  // Palvelinasetukset haetaan ensisijaisesti verkosta, jotta muutos config.js:ään tulee voimaan heti.
  if (url.pathname.endsWith("/config.js")) {
    e.respondWith(
      fetch(pyynto, { cache: "no-store" })
        .then((vastaus) => {
          if (vastaus.ok) {
            const kopio = vastaus.clone();
            caches.open(VALIMUISTI).then((c) => c.put("./config.js", kopio));
          }
          return vastaus;
        })
        .catch(() => caches.match("./config.js")),
    );
    return;
  }
  e.respondWith(
    caches.match(pyynto, { ignoreSearch: true }).then((osuma) => {
      if (osuma) return osuma;
      return fetch(pyynto).catch(() => (pyynto.mode === "navigate" ? caches.match("./index.html") : Response.error()));
    }),
  );
});
