// Kauppalista – sovelluslogiikka
// Tiedot tallennetaan ensin tähän laitteeseen (localStorage, kuvat IndexedDB:hen).
// Yhteinen lista synkronoidaan Supabasen kautta, ks. synkka.js.

"use strict";

const SOVELLUKSEN_VERSIO = "1.3.0";
const TALLENNUSAVAIN = "kauppalista-v2";
const VANHA_AVAIN = "kauppalista-v1";
const KORVATTAVUUS = ["Vapaa valinta", "Mieluiten tämä", "Juuri tämä tuote"];
const TILAT = ["open", "done", "missing"];
const TYYPIT = { kauppa: "Ruokakauppa", apteekki: "Apteekki" };
const HISTORIAN_ENIMMAISMAARA = 100;
const EROTIN = "~"; // listan avain: tuotteen tunnus tai tuote~muunnelma

// ---------------------------------------------------------------------------
// Apufunktiot
// ---------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);

function esc(arvo) {
  return String(arvo ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function uusiId() {
  return crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function teksti(arvo, maksimi = 500) {
  return typeof arvo === "string" ? arvo.slice(0, maksimi) : "";
}

const pieneksi = (s) => String(s || "").toLocaleLowerCase("fi");
const onLinkki = (url) => /^https?:\/\//i.test(url || "");
const uusiKuvaversio = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function paivays(arvo) {
  const d = new Date(arvo);
  if (isNaN(d)) return String(arvo || "");
  return d.toLocaleString("fi-FI", { weekday: "short", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Viivakuvakkeet (24×24, viiva).
const KUVAKKEET = {
  koti: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  lisaa: '<path d="M12 5v14M5 12h14"/>',
  lista: '<path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5M3.5 18l1.5 1.5 2.5-2.5"/>',
  resepti: '<path d="M5 4h13v15H7a2 2 0 0 0-2 2z"/><path d="M5 21a2 2 0 0 1 2-2h11v2H7M9 8h5M9 11h5"/>',
  pankki: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  historia: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  asetukset: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  apteekki: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M8.6 8.6l6.8 6.8"/>',
  ostoskarry: '<path d="M3 4h2.5l2.5 11h10l2-7H7"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="16.5" cy="19" r="1.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  jaa: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  roskakori: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  muokkaa: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  ylos: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  alas: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  uudelleen: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  pilvi: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.5A3.75 3.75 0 0 1 17.5 18z"/>',
  muunnelmat: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
};

function ikoni(nimi) {
  return `<svg class="ikonikuva" viewBox="0 0 24 24" aria-hidden="true">${KUVAKKEET[nimi] || ""}</svg>`;
}

// ---------------------------------------------------------------------------
// Tietomalli
// ---------------------------------------------------------------------------
// departments: [{ id, name, type, ord }]                (järjestys = ord)
// products:    [{ id, name, dep, ord, alias, brand, size, note, url, rule, hasImage, imageVersion, variants }]
// variants:    [{ id, name, note, hasImage, imageVersion }]
// list:        { avain: { qty, status, note } }          avain = tuote tai tuote~muunnelma
// recipes:     [{ id, name, lines, links }]
// history:     [{ id, date, type, items: [{ id: avain, name, qty, note }] }]
// settings:    { storeName, migraatiot: [] }

function alkutila() {
  const departments = [];
  const products = [];
  TUOTEPANKKI.forEach((osasto, i) => {
    departments.push({ id: i, name: osasto.osasto, type: osasto.tyyppi === "apteekki" ? "apteekki" : "kauppa", ord: i });
    osasto.tuotteet.forEach((t, j) => {
      const [nimi, hakusanat, tunnus] = Array.isArray(t) ? t : [t, ""];
      products.push(uusiTuote({ id: tunnus || `${i}-${j}`, name: nimi, dep: i, alias: hakusanat, ord: j }));
    });
  });
  return {
    version: 3,
    settings: { storeName: "K-Citymarket Nummela", migraatiot: ["apteekki-2026-12", "kuvaversiot-1.3"] },
    departments,
    products,
    list: {},
    recipes: [],
    history: [],
  };
}

function uusiMuunnelma(osat) {
  return {
    id: String(osat?.id ?? uusiId()),
    name: teksti(osat?.name, 120).trim(),
    note: teksti(osat?.note),
    hasImage: Boolean(osat?.hasImage),
    imageVersion: teksti(osat?.imageVersion, 40),
  };
}

function uusiTuote(osat) {
  return {
    id: String(osat.id ?? uusiId()),
    name: teksti(osat.name, 120).trim(),
    dep: Number(osat.dep),
    ord: Number.isFinite(Number(osat.ord)) ? Number(osat.ord) : 0,
    alias: teksti(osat.alias),
    brand: teksti(osat.brand),
    size: teksti(osat.size, 120),
    note: teksti(osat.note),
    url: teksti(osat.url, 1000),
    rule: KORVATTAVUUS.includes(osat.rule) ? osat.rule : KORVATTAVUUS[0],
    hasImage: Boolean(osat.hasImage),
    imageVersion: teksti(osat.imageVersion, 40),
    variants: (Array.isArray(osat.variants) ? osat.variants : []).map(uusiMuunnelma).filter((v) => v.name),
  };
}

function siivoaOsasto(d, i, vanhaVersio) {
  const id = Number(d?.id);
  const name = teksti(d?.name, 80).trim();
  if (!Number.isFinite(id) || !name) return null;
  let type = d.type;
  if (!TYYPIT[type]) type = /apteekki/i.test(name) || (vanhaVersio && id === 24) ? "apteekki" : "kauppa";
  return { id, name, type, ord: Number.isFinite(Number(d.ord)) ? Number(d.ord) : i };
}

function siivoaListarivi(x) {
  return {
    qty: Math.min(999, Math.max(1, Math.round(Number(x?.qty)) || 1)),
    status: TILAT.includes(x?.status) ? x.status : "open",
    note: teksti(x?.note),
  };
}

function siivoaResepti(r) {
  const links = {};
  if (r?.links && typeof r.links === "object") {
    for (const [rivi, pid] of Object.entries(r.links)) if (typeof pid === "string") links[teksti(rivi)] = pid;
  }
  return {
    id: String(r?.id ?? uusiId()),
    name: teksti(r?.name, 120).trim(),
    lines: (Array.isArray(r?.lines) ? r.lines : []).map((l) => teksti(l).trim()).filter(Boolean),
    links,
  };
}

function siivoaHistoria(h) {
  return {
    id: String(h?.id ?? uusiId()),
    date: teksti(h?.date, 60),
    type: TYYPIT[h?.type] ? h.type : "kauppa",
    items: (Array.isArray(h?.items) ? h.items : []).map((x) => ({
      id: String(x?.id ?? ""),
      name: teksti(x?.name, 250),
      qty: Math.max(1, Math.round(Number(x?.qty)) || 1),
      note: teksti(x?.note),
    })).filter((x) => x.name),
  };
}

function siivoaAsetukset(a) {
  return {
    storeName: teksti(a?.storeName, 80) || "K-Citymarket Nummela",
    migraatiot: Array.isArray(a?.migraatiot) ? a.migraatiot.filter((m) => typeof m === "string") : [],
  };
}

// Tarkistaa ja siivoaa tilan. Hyväksyy version 1 (ChatGPT-prototyyppi), 2 ja 3.
// Palauttaa { tila, kuvat }, jossa kuvat = vanhasta versiosta löytyneet data-URL-kuvat.
function normalisoi(raaka) {
  if (!raaka || typeof raaka !== "object") throw new Error("Tiedot puuttuvat");
  if (!Array.isArray(raaka.departments) || !Array.isArray(raaka.products)) throw new Error("Osastot tai tuotteet puuttuvat");
  const vanha = !raaka.version || raaka.version < 2;

  const kuvat = {};
  const osastoIdt = new Set();
  const departments = [];
  raaka.departments.forEach((d, i) => {
    const o = siivoaOsasto(d, i, vanha);
    if (!o || osastoIdt.has(o.id)) return;
    osastoIdt.add(o.id);
    departments.push(o);
  });
  if (!departments.length) throw new Error("Osastoja ei löytynyt");
  departments.sort((a, b) => a.ord - b.ord);
  const oletusosasto = (departments.find((d) => d.type === "kauppa") || departments[0]).id;

  const tuoteIdt = new Set();
  const products = [];
  raaka.products.forEach((p, i) => {
    const t = uusiTuote({ ...p, id: p?.id ?? uusiId(), ord: p?.ord ?? i });
    if (!t.name || tuoteIdt.has(t.id)) return;
    if (!osastoIdt.has(t.dep)) t.dep = oletusosasto;
    if (typeof p.image === "string" && p.image.startsWith("data:image/")) {
      kuvat[t.id] = p.image;
      t.hasImage = true;
    }
    tuoteIdt.add(t.id);
    products.push(t);
  });

  const list = {};
  for (const [avain, x] of Object.entries(raaka.list && typeof raaka.list === "object" ? raaka.list : {})) {
    const [pid, vid] = avain.split(EROTIN);
    const p = products.find((q) => q.id === pid);
    if (!p || !x || (vid && !p.variants.some((v) => v.id === vid))) continue;
    list[avain] = siivoaListarivi(x);
  }

  const recipes = (Array.isArray(raaka.recipes) ? raaka.recipes : []).map(siivoaResepti).filter((r) => r.name);
  const history = (Array.isArray(raaka.history) ? raaka.history : []).slice(0, HISTORIAN_ENIMMAISMAARA).map(siivoaHistoria);
  const settings = siivoaAsetukset(raaka.settings);

  return { tila: { version: 3, settings, departments, products, list, recipes, history }, kuvat };
}

// Kertaluonteiset päivitykset vanhoihin tietoihin.
function ajaMigraatiot() {
  const tehdyt = tila.settings.migraatiot;
  if (!tehdyt.includes("apteekki-2026-12")) {
    let apteekki = tila.departments.find((d) => d.type === "apteekki");
    if (!apteekki) {
      apteekki = { id: Math.max(-1, ...tila.departments.map((d) => d.id)) + 1, name: "Apteekki", type: "apteekki", ord: Math.max(0, ...tila.departments.map((d) => d.ord)) + 1 };
      tila.departments.push(apteekki);
    }
    const uudet = TUOTEPANKKI.find((o) => o.tyyppi === "apteekki")?.tuotteet || [];
    uudet.forEach((t, j) => {
      const [nimi, hakusanat, tunnus] = Array.isArray(t) ? t : [t, ""];
      const loytyy = tila.products.some((p) => p.id === tunnus || (osastonTyyppi(p.dep) === "apteekki" && pieneksi(p.name) === pieneksi(nimi)));
      if (!loytyy) tila.products.push(uusiTuote({ id: tunnus, name: nimi, alias: hakusanat, dep: apteekki.id, ord: j }));
    });
    const vanha = tila.products.find((p) => p.name === "Apteekkitarvikkeet" && !Object.keys(tila.list).some((k) => k.split(EROTIN)[0] === p.id));
    if (vanha) tila.products = tila.products.filter((p) => p !== vanha);
    tehdyt.push("apteekki-2026-12");
  }
  if (!tehdyt.includes("kuvaversiot-1.3")) {
    // Aiemmin tallennetuille kuville versiotunnus, jotta ne siirtyvät toiselle laitteelle.
    for (const p of tila.products) {
      if (p.hasImage && !p.imageVersion) { p.imageVersion = uusiKuvaversio(); Synkka.kirjaaKuva(p.id, p.imageVersion); }
    }
    tehdyt.push("kuvaversiot-1.3");
  }
}

async function tallennaVanhatKuvat(kuvat) {
  for (const [id, dataUrl] of Object.entries(kuvat)) {
    const p = tila.products.find((x) => x.id === id);
    try {
      await Kuvat.tallenna(id, await Kuvat.dataUrlBlobiksi(dataUrl));
      if (p) { p.imageVersion = uusiKuvaversio(); Synkka.kirjaaKuva(id, p.imageVersion); }
    } catch {
      if (p) p.hasImage = false;
    }
  }
}

async function lataaTila() {
  try {
    const nykyinen = localStorage.getItem(TALLENNUSAVAIN);
    if (nykyinen) return normalisoi(JSON.parse(nykyinen)).tila;
  } catch (e) {
    console.error("Tallennettujen tietojen luku epäonnistui", e);
  }
  try {
    const vanha = localStorage.getItem(VANHA_AVAIN);
    if (vanha) {
      const { tila: siirretty, kuvat } = normalisoi(JSON.parse(vanha));
      tila = siirretty;
      await tallennaVanhatKuvat(kuvat);
      localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tila));
      localStorage.removeItem(VANHA_AVAIN);
      setTimeout(() => ilmoita("Aiemman version tiedot siirretty."), 300);
      return tila;
    }
  } catch (e) {
    console.error("Vanhan version siirto epäonnistui", e);
  }
  return alkutila();
}

// ---------------------------------------------------------------------------
// Tila, haut ja tallennus
// ---------------------------------------------------------------------------

let tila = alkutila();
const nakyma = {
  sivu: "koti",
  tyyppi: "kauppa",
  haku: "",
  avoimet: new Set(JSON.parse(sessionStorage.getItem("avoimet-osastot") || "[]")),
};

function tallenna({ piirra = true } = {}) {
  try {
    localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tila));
  } catch (e) {
    ilmoita("Tallennus epäonnistui: selaimen tila on täynnä. Vie varmuuskopio Asetuksista.", { kesto: 8000 });
  }
  Synkka.kirjaaMuutokset();
  if (piirra) piirra_();
}

// Lisäysnäkymässä päivitetään vain tulokset, jotta haku ja sivun kohta säilyvät.
function tallennaJaPaivitaTulokset() {
  tallenna({ piirra: false });
  paivitaYlapalkki();
  if ($("tulokset")) paivitaTulokset();
  else piirra_();
}

const osasto = (id) => tila.departments.find((d) => d.id === id);
const tuote = (id) => tila.products.find((p) => p.id === id);
const osastonTyyppi = (depId) => osasto(depId)?.type || "kauppa";
const onApteekkia = () => tila.departments.some((d) => d.type === "apteekki");
const avain = (pid, vid) => (vid ? `${pid}${EROTIN}${vid}` : pid);

// Palauttaa listan avainta vastaavan { avain, p, v } tai null.
function pura(k) {
  const [pid, vid] = String(k).split(EROTIN);
  const p = tuote(pid);
  if (!p) return null;
  const v = vid ? p.variants.find((x) => x.id === vid) : null;
  if (vid && !v) return null;
  return { avain: k, p, v };
}

const riviNimi = ({ p, v }) => (v ? `${p.name}: ${v.name}` : p.name);

function tuotteenAvaimet(p) {
  return [p.id, ...p.variants.map((v) => avain(p.id, v.id))];
}

// Tuotteen (kaikkien muunnelmien) määrä listalla, kerättyjä lukuun ottamatta.
function maaraListalla(p) {
  return tuotteenAvaimet(p).reduce((s, k) => {
    const x = tila.list[k];
    return s + (x && x.status !== "done" ? x.qty : 0);
  }, 0);
}

function listanRivit(tyyppi, ehto = () => true) {
  return Object.keys(tila.list)
    .map(pura)
    .filter((r) => r && osastonTyyppi(r.p.dep) === tyyppi && ehto(tila.list[r.avain], r))
    .sort((a, b) => a.p.ord - b.p.ord || riviNimi(a).localeCompare(riviNimi(b), "fi"));
}

function jaljella(tyyppi) {
  const tyypit = tyyppi ? [tyyppi] : Object.keys(TYYPIT);
  return tyypit.reduce((s, t) => s + listanRivit(t, (x) => x.status !== "done").length, 0);
}

function tuotteetJarjestyksessa(lista) {
  return [...lista].sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, "fi"));
}

// ---------------------------------------------------------------------------
// Synkronoinnin rajapinta
// ---------------------------------------------------------------------------

const SynkkaRajapinta = {
  // Kaikki synkronoitavat kohteet: Map "laji|tunnus" -> { laji, tunnus, data }
  kohteet() {
    const m = new Map();
    const lisaa = (laji, tunnus, data) => m.set(`${laji}|${tunnus}`, { laji, tunnus: String(tunnus), data });
    lisaa("asetukset", "yleiset", tila.settings);
    tila.departments.forEach((d) => lisaa("osasto", d.id, d));
    tila.products.forEach((p) => lisaa("tuote", p.id, p));
    Object.entries(tila.list).forEach(([k, x]) => lisaa("lista", k, x));
    tila.recipes.forEach((r) => lisaa("resepti", r.id, r));
    tila.history.forEach((h) => lisaa("historia", h.id, h));
    return m;
  },
  // Toisen laitteen muutokset tähän tilaan.
  sovella(muutokset) {
    const korvaa = (taulu, olio, id) => {
      const i = taulu.findIndex((x) => String(x.id) === String(id));
      if (olio === null) { if (i >= 0) taulu.splice(i, 1); }
      else if (i >= 0) taulu[i] = olio;
      else taulu.push(olio);
    };
    for (const { laji, tunnus, data } of muutokset) {
      try {
        if (laji === "asetukset") { if (data) tila.settings = siivoaAsetukset(data); }
        else if (laji === "osasto") korvaa(tila.departments, data && siivoaOsasto(data, 0, false), tunnus);
        else if (laji === "tuote") korvaa(tila.products, data && uusiTuote(data), tunnus);
        else if (laji === "lista") { if (data) tila.list[tunnus] = siivoaListarivi(data); else delete tila.list[tunnus]; }
        else if (laji === "resepti") korvaa(tila.recipes, data && siivoaResepti(data), tunnus);
        else if (laji === "historia") korvaa(tila.history, data && siivoaHistoria(data), tunnus);
      } catch (e) {
        console.warn("Muutoksen sovitus epäonnistui", laji, tunnus, e);
      }
    }
    tila.departments.sort((a, b) => a.ord - b.ord);
    tila.history.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    try { localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tila)); } catch { /* tila täynnä */ }
  },
  tyhjenna() {
    tila = { version: 3, settings: siivoaAsetukset({ migraatiot: ["apteekki-2026-12", "kuvaversiot-1.3"] }), departments: [], products: [], list: {}, recipes: [], history: [] };
  },
  // Kutsutaan, kun toisen laitteen muutokset on sovitettu: päivitetään näkymä häiritsemättä käyttäjää.
  muuttunutEtana() {
    if (!tila.departments.length) return;
    const dialogi = $("dialogi");
    paivitaYlapalkki();
    if ($("tulokset")) paivitaTulokset();
    else if (!(document.activeElement?.matches?.("#sisalto input, #sisalto textarea"))) {
      const y = scrollY;
      $("sisalto").innerHTML = (SIVUT[nakyma.sivu] || SIVUT.koti).piirra();
      if ($("tallennustila")) paivitaTallennustila();
      scrollTo(0, y);
    }
    if (dialogi.open && dialogi.dataset.muunnelmat) avaaMuunnelmat(dialogi.dataset.muunnelmat, { sailytaKohta: true });
  },
  tilanneMuuttui() {
    const el = $("synkkatila");
    if (el) el.innerHTML = synkkaTilanneHtml();
    const k = $("kotiSynkka");
    if (k) k.innerHTML = synkkaTilanneHtml();
  },
};

function synkkaTilanneHtml() {
  if (!Synkka.saatavilla) return "Tiedot tallentuvat tähän laitteeseen.";
  const t = Synkka.tilanne;
  if (t === "ei-kirjautunut") return `${ikoni("pilvi")} Yhteinen lista ei käytössä – kirjaudu Asetuksissa.`;
  if (t === "yhdistetty") return `${ikoni("pilvi")} Yhteinen lista ajan tasalla.`;
  if (t === "synkronoi") return `${ikoni("pilvi")} Synkronoidaan…`;
  if (t === "offline") return `${ikoni("pilvi")} Ei verkkoa – muutokset lähtevät, kun yhteys palaa${Synkka.lahtevia ? ` (${Synkka.lahtevia} odottaa)` : ""}.`;
  if (t === "virhe") return `${ikoni("pilvi")} Synkronointi ei onnistunut: ${esc(Synkka.virhe)}`;
  return "";
}

// ---------------------------------------------------------------------------
// Piirtäminen
// ---------------------------------------------------------------------------

const SIVUT = {
  koti: { otsikko: "Kauppalista", piirra: piirraKoti },
  lisaa: { otsikko: "Lisää ostoksia", piirra: piirraLisaa },
  kauppa: { otsikko: "Ostoslista", piirra: piirraKauppa },
  reseptit: { otsikko: "Reseptit", piirra: piirraReseptit },
  pankki: { otsikko: "Tuotepankki", piirra: piirraPankki },
  historia: { otsikko: "Historia", piirra: piirraHistoria },
  asetukset: { otsikko: "Asetukset", piirra: piirraAsetukset },
};

function paivitaYlapalkki() {
  const n = jaljella();
  $("laskuri").textContent = n ? `${n} listalla` : "Lista tyhjä";
  piirraNavigaatio(n);
}

function piirra_() {
  if (!onApteekkia()) nakyma.tyyppi = "kauppa";
  const sivu = SIVUT[nakyma.sivu] || SIVUT.koti;
  $("otsikko").textContent = sivu.otsikko;
  paivitaYlapalkki();
  $("sisalto").innerHTML = sivu.piirra();
  if ($("tulokset")) paivitaTulokset();
  if ($("tallennustila")) paivitaTallennustila();
}

function piirraNavigaatio(n) {
  const kohteet = [
    ["koti", "Etusivu", "koti"],
    ["lisaa", "Lisää", "lisaa"],
    ["kauppa", "Ostoslista", "lista"],
    ["reseptit", "Reseptit", "resepti"],
    ["pankki", "Tuotteet", "pankki"],
  ];
  $("navigaatio").innerHTML = `<div class="sisus">${kohteet.map(([sivu, nimi, kuva]) => `
    <button class="${nakyma.sivu === sivu ? "valittu" : ""}" data-toiminto="siirry" data-sivu="${sivu}">
      ${ikoni(kuva)}<span>${nimi}</span>
      ${sivu === "kauppa" && n ? `<span class="laskuri">${n}</span>` : ""}
    </button>`).join("")}</div>`;
}

function tyyppivalinta() {
  if (!onApteekkia()) return "";
  return `<div class="segmentti" role="tablist">${Object.entries(TYYPIT).map(([t, nimi]) => `
    <button role="tab" class="${nakyma.tyyppi === t ? "valittu" : ""}" data-toiminto="vaihdaTyyppi" data-tyyppi="${t}">
      ${nimi}${jaljella(t) ? ` · ${jaljella(t)}` : ""}
    </button>`).join("")}</div>`;
}

function piirraKoti() {
  const kauppa = jaljella("kauppa");
  const apteekki = jaljella("apteekki");
  return `
    <button class="hero" data-toiminto="lahde" data-tyyppi="kauppa">
      ${ikoni("ostoskarry")}
      <span>Lähde kauppaan<small>${kauppa ? `${kauppa} tuotetta` : "Lista on tyhjä"} · ${esc(tila.settings.storeName)}</small></span>
    </button>
    ${onApteekkia() ? `
    <button class="hero toissijainen" data-toiminto="lahde" data-tyyppi="apteekki">
      ${ikoni("apteekki")}
      <span>Apteekki<small>${apteekki ? `${apteekki} tuotetta` : "Ei ostettavaa"}</small></span>
    </button>` : ""}
    <h2>Suunnittele ostokset</h2>
    <div class="ruudukko">
      ${[
        ["lisaa", "Lisää ostoksia", "lisaa"],
        ["reseptit", "Reseptit", "resepti"],
        ["pankki", "Tuotepankki", "pankki"],
        ["historia", "Historia", "historia"],
        ["asetukset", "Asetukset", "asetukset"],
        ["kauppa", "Ostoslista", "lista"],
      ].map(([sivu, nimi, kuva]) => `
        <button class="etusivu-ruutu" data-toiminto="siirry" data-sivu="${sivu}">${ikoni(kuva)}<span>${nimi}</span></button>`).join("")}
    </div>
    <p class="himmea synkkarivi" id="kotiSynkka">${synkkaTilanneHtml()}</p>`;
}

function hakukentta(paikka) {
  return `<input id="haku" type="search" placeholder="${paikka}" value="${esc(nakyma.haku)}" data-haku autocomplete="off">`;
}

function piirraLisaa() {
  return `<div id="tyyppivalinta">${tyyppivalinta()}</div>
    ${hakukentta("Hae tuotetta tai reseptiä")}
    <div id="tulokset"></div>`;
}

function piirraPankki() {
  return `<div id="tyyppivalinta">${tyyppivalinta()}</div>
    ${hakukentta("Hae tuotetta")}
    <div class="rivi-painikkeet"><button data-toiminto="muokkaaTuotetta">${ikoni("lisaa")} Uusi tuote</button></div>
    <div id="tulokset"></div>`;
}

function tuoteOsuu(p, haku) {
  return pieneksi(`${p.name} ${p.alias} ${p.brand} ${p.variants.map((v) => `${v.name} ${v.note}`).join(" ")}`).includes(haku);
}

// Hakutulokset päivitetään erikseen, jotta hakukenttä säilyttää kohdistuksen.
function paivitaTulokset() {
  const haku = pieneksi(nakyma.haku.trim());
  const osumat = tuotteetJarjestyksessa(tila.products.filter((p) => osastonTyyppi(p.dep) === nakyma.tyyppi && (!haku || tuoteOsuu(p, haku))));

  let html = osastoittain(osumat, (tuotteet) => nakyma.sivu === "lisaa"
    ? `<div class="sirut">${tuotteet.map(tuotesiru).join("")}</div>`
    : tuotteet.map(pankkirivi).join(""), { avattava: true, kaikkiAuki: Boolean(haku) });

  if (haku && nakyma.sivu === "lisaa") {
    const reseptit = tila.recipes.filter((r) => pieneksi(r.name).includes(haku));
    if (reseptit.length) html += `<div class="osasto-otsikko">Reseptit</div>` + reseptit.map(reseptirivi).join("");
  }
  if (!osumat.length) {
    html += `<div class="tyhja">Ei osumia.${haku ? `<br><br><button data-toiminto="muokkaaTuotetta" data-nimi="${esc(nakyma.haku.trim())}">${ikoni("lisaa")} Lisää ”${esc(nakyma.haku.trim())}” uutena tuotteena</button>` : ""}</div>`;
  }
  if (nakyma.sivu === "lisaa") {
    const n = jaljella(nakyma.tyyppi);
    if (n) html += `<div class="kelluva"><button class="ensisijainen leveä" data-toiminto="siirry" data-sivu="kauppa">${ikoni("lista")} Ostoslistalle (${n})</button></div>`;
  }
  if ($("tyyppivalinta")) $("tyyppivalinta").innerHTML = tyyppivalinta();
  $("tulokset").innerHTML = html;
}

// Ryhmittelee rivit osastoittain kulkujärjestyksessä. Rivin osasto: rivi.dep tai rivi.p.dep.
function osastoittain(rivit, sisalto, { avattava = false, kaikkiAuki = false } = {}) {
  const osastoOf = (r) => (r.p ? r.p.dep : r.dep);
  return tila.departments.map((d) => {
    const osaston = rivit.filter((r) => osastoOf(r) === d.id);
    if (!osaston.length) return "";
    if (!avattava) return `<div class="osasto-otsikko">${esc(d.name)}</div>${sisalto(osaston)}`;
    const valittuja = osaston.filter((p) => maaraListalla(p) > 0).length;
    const auki = kaikkiAuki || nakyma.avoimet.has(d.id);
    return `<details class="osasto" data-osasto="${d.id}" ${auki ? "open" : ""}>
      <summary>${esc(d.name)} <span class="himmea">${valittuja ? `${valittuja} valittu · ` : ""}${osaston.length}</span></summary>
      ${sisalto(osaston)}
    </details>`;
  }).join("");
}

// Tuote sirupainikkeena: napautus lisää listalle; valittu tai muunnelmallinen avaa ikkunan.
function tuotesiru(p) {
  const n = maaraListalla(p);
  const ryhma = p.variants.length > 0;
  return `<button class="siru ${n ? "valittu" : ""} ${ryhma ? "ryhma" : ""}" data-toiminto="siru" data-id="${esc(p.id)}"
    aria-label="${esc(p.name)}${ryhma ? `, ${p.variants.length} vaihtoehtoa` : ""}${n ? `, listalla ${n}` : ""}">${esc(p.name)}${n ? `<span class="lukumaara">${n}</span>` : ""}${ryhma ? `<span class="nuoli" aria-hidden="true">›</span>` : ""}</button>`;
}

function pankkirivi(p) {
  const lisatieto = [p.brand, p.size, p.variants.length ? `${p.variants.length} muunnelmaa` : ""].filter(Boolean).join(" · ");
  return `<div class="rivi">
    <div class="teksti" data-toiminto="muokkaaTuotetta" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${p.hasImage ? `<span class="merkki">kuva</span>` : ""}
      ${lisatieto ? `<small>${esc(lisatieto)}</small>` : ""}</div>
    <button class="ikoni" aria-label="Muokkaa" data-toiminto="muokkaaTuotetta" data-id="${esc(p.id)}">${ikoni("muokkaa")}</button>
  </div>`;
}

function rivinLisatiedot({ p, v }, x) {
  return [
    v ? v.note : [p.brand, p.size].filter(Boolean).join(", "),
    x?.note,
    p.note,
    p.rule !== KORVATTAVUUS[0] ? p.rule : "",
  ].filter(Boolean).map(esc).join(" · ");
}

function listarivi(r) {
  const x = tila.list[r.avain];
  const lisa = rivinLisatiedot(r, x);
  return `<div class="rivi ${x.status === "done" ? "keratty" : ""} ${x.status === "missing" ? "puuttuu" : ""}">
    <input type="checkbox" aria-label="Kerätty: ${esc(riviNimi(r))}" ${x.status === "done" ? "checked" : ""} data-toiminto="kerays" data-avain="${esc(r.avain)}">
    <div class="teksti" data-toiminto="tuoteinfo" data-avain="${esc(r.avain)}">
      <span>${r.v ? `${esc(r.p.name)}: <b>${esc(r.v.name)}</b>` : esc(r.p.name)}</span>${x.qty > 1 ? ` <b>× ${x.qty}</b>` : ""}
      ${r.p.rule === "Juuri tämä tuote" ? `<span class="merkki varoitus">juuri tämä</span>` : ""}
      ${lisa ? `<small>${lisa}</small>` : ""}
    </div>
    <button class="ikoni" aria-label="Tiedot" data-toiminto="tuoteinfo" data-avain="${esc(r.avain)}">${ikoni("info")}</button>
  </div>`;
}

function piirraKauppa() {
  const t = nakyma.tyyppi;
  const etsittavat = listanRivit(t, (x) => x.status === "open");
  const puuttuvat = listanRivit(t, (x) => x.status === "missing");
  const keratyt = listanRivit(t, (x) => x.status === "done");
  const kaikki = etsittavat.length + puuttuvat.length + keratyt.length;

  let html = tyyppivalinta();
  html += `<div class="rivi-painikkeet">
    <button data-toiminto="siirry" data-sivu="lisaa">${ikoni("lisaa")} Lisää</button>
    <button data-toiminto="jaa" ${kaikki ? "" : "disabled"}>${ikoni("jaa")} Jaa lista</button>
  </div>`;

  if (!kaikki) {
    return html + `<div class="tyhja">Lista on tyhjä.<br><br><button class="ensisijainen" data-toiminto="siirry" data-sivu="lisaa">Lisää ostoksia</button></div>`;
  }

  html += etsittavat.length
    ? osastoittain(etsittavat, (a) => a.map(listarivi).join(""))
    : `<div class="tyhja">Kaikki löydetyt tuotteet kerätty.</div>`;

  if (puuttuvat.length) html += `<div class="osasto-otsikko">Ei löytynyt (${puuttuvat.length})</div>${puuttuvat.map(listarivi).join("")}`;
  if (keratyt.length) html += `<details class="osasto"><summary>Kerätyt <span class="himmea">${keratyt.length}</span></summary>${keratyt.map(listarivi).join("")}</details>`;
  html += `<button class="ensisijainen leveä" style="margin-top:16px" data-toiminto="paataReissu" ${keratyt.length ? "" : "disabled"}>Päätä kauppareissu</button>
    <p class="himmea">Kerätyt siirtyvät historiaan. Löytymättömät ja keräämättömät jäävät listalle.</p>`;
  return html;
}

function reseptirivi(r) {
  return `<div class="rivi">
    <div class="teksti" data-toiminto="avaaResepti" data-id="${esc(r.id)}"><span>${esc(r.name)}</span><small>${r.lines.length} ainesosaa</small></div>
    <button data-toiminto="avaaResepti" data-id="${esc(r.id)}">Avaa</button>
  </div>`;
}

function reseptiOsumat() {
  const haku = pieneksi(nakyma.haku.trim());
  return tila.recipes
    .filter((r) => !haku || pieneksi(`${r.name} ${r.lines.join(" ")}`).includes(haku))
    .sort((a, b) => a.name.localeCompare(b.name, "fi"));
}

function piirraReseptit() {
  const reseptit = reseptiOsumat();
  return `${tila.recipes.length ? `<input id="reseptihaku" type="search" placeholder="Hae reseptiä tai ainesosaa" value="${esc(nakyma.haku)}" data-reseptihaku autocomplete="off">` : ""}
    <div class="rivi-painikkeet"><button data-toiminto="muokkaaReseptia">${ikoni("lisaa")} Uusi resepti</button></div>
    <div id="reseptilista">${reseptit.map(reseptirivi).join("") || `<div class="tyhja">${tila.recipes.length ? "Ei osumia." : "Ei vielä reseptejä."}</div>`}</div>
    <p class="himmea">Reseptin kuvasta tunnistus (OCR) tulee myöhemmässä vaiheessa.</p>`;
}

function piirraHistoria() {
  if (!tila.history.length) return `<div class="tyhja">Historia on tyhjä. Kauppareissut tallentuvat tänne, kun painat ”Päätä kauppareissu”.</div>`;
  return tila.history.map((h) => `
    <details class="osasto">
      <summary>${esc(paivays(h.date))} <span class="himmea">${h.type === "apteekki" ? "Apteekki · " : ""}${h.items.length}</span></summary>
      ${h.items.map((x) => `<div class="rivi"><div class="teksti"><span>${esc(x.name)}</span>${x.qty > 1 ? ` × ${x.qty}` : ""}${x.note ? `<small>${esc(x.note)}</small>` : ""}</div></div>`).join("")}
      <button class="leveä" data-toiminto="historiaListalle" data-id="${esc(h.id)}">${ikoni("uudelleen")} Valitse tuotteita listalle</button>
    </details>`).join("");
}

function piirraYhteinenLista() {
  if (!Synkka.saatavilla) {
    return `<p class="himmea">Yhteistä listaa ei ole vielä otettu käyttöön. Ohjeet ovat tiedostossa SUPABASE_OHJE.md.</p>`;
  }
  if (Synkka.kaytossa) {
    return `<p class="himmea" id="synkkatila">${synkkaTilanneHtml()}</p>
      <p>Kirjautuneena: <b>${esc(Synkka.kayttaja || "")}</b></p>
      <div class="rivi-painikkeet">
        <button data-toiminto="synkronoiNyt">${ikoni("uudelleen")} Synkronoi nyt</button>
        ${Synkka.tilanne === "virhe" ? `<button data-toiminto="naytaKirjautuminen">Kirjaudu uudelleen</button>` : ""}
        <button class="vaara" data-toiminto="kirjauduUlos">Kirjaudu ulos</button>
      </div>`;
  }
  return `<p class="himmea">Kirjaudu, niin ostoslista, tuotteet, reseptit ja historia jaetaan kotitalouden kesken.</p>
    <button class="ensisijainen leveä" data-toiminto="naytaKirjautuminen">${ikoni("pilvi")} Kirjaudu yhteiseen listaan</button>`;
}

function piirraAsetukset() {
  const osastorivit = (tyyppi) => tila.departments.filter((d) => d.type === tyyppi).map((d, i, a) => `
    <div class="rivi">
      <div class="teksti"><span>${esc(d.name)}</span><small>${tila.products.filter((p) => p.dep === d.id).length} tuotetta</small></div>
      <button class="ikoni" aria-label="Siirrä ylös" data-toiminto="siirraOsasto" data-id="${d.id}" data-suunta="-1" ${i === 0 ? "disabled" : ""}>${ikoni("ylos")}</button>
      <button class="ikoni" aria-label="Siirrä alas" data-toiminto="siirraOsasto" data-id="${d.id}" data-suunta="1" ${i === a.length - 1 ? "disabled" : ""}>${ikoni("alas")}</button>
      <button class="ikoni" aria-label="Muokkaa" data-toiminto="muokkaaOsastoa" data-id="${d.id}">${ikoni("muokkaa")}</button>
    </div>`).join("");

  return `
    <h2>Yhteinen lista</h2>
    ${piirraYhteinenLista()}

    <h2>Kauppa</h2>
    <label>Kaupan nimi etusivulla<input id="kaupanNimi" value="${esc(tila.settings.storeName)}" data-asetus="storeName"></label>

    <h2>Osastot kulkujärjestyksessä</h2>
    ${osastorivit("kauppa")}
    ${onApteekkia() ? `<h2>Apteekki</h2>${osastorivit("apteekki")}` : ""}
    <div class="rivi-painikkeet"><button data-toiminto="muokkaaOsastoa">${ikoni("lisaa")} Uusi osasto</button></div>

    <h2>Varmuuskopio</h2>
    <p class="himmea">Varmuuskopio sisältää tuotteet, osastot, listan, reseptit, historian ja kuvat.</p>
    <div class="rivi-painikkeet">
      <button data-toiminto="vieVarmuuskopio">Vie varmuuskopio</button>
      <button data-toiminto="valitseVarmuuskopio">Palauta varmuuskopio</button>
    </div>
    <input id="varmuuskopiotiedosto" type="file" accept="application/json,.json" hidden data-muutos="palautaVarmuuskopio">

    <h2>Tallennustila</h2>
    <p class="himmea" id="tallennustila">Lasketaan…</p>
    <div class="rivi-painikkeet"><button class="vaara" data-toiminto="tyhjennaLista">${ikoni("roskakori")} Tyhjennä ostoslista</button></div>
    <p class="himmea">Versio ${SOVELLUKSEN_VERSIO}</p>`;
}

async function paivitaTallennustila() {
  const kentta = $("tallennustila");
  if (!kentta) return;
  const kuvia = tila.products.reduce((s, p) => s + (p.hasImage ? 1 : 0) + p.variants.filter((v) => v.hasImage).length, 0);
  let osa = `${tila.products.length} tuotetta, ${kuvia} kuvaa, ${tila.recipes.length} reseptiä.`;
  try {
    const arvio = await navigator.storage?.estimate?.();
    if (arvio?.usage != null) osa += ` Käytössä noin ${(arvio.usage / 1048576).toFixed(1)} Mt.`;
    const pysyva = await navigator.storage?.persisted?.();
    if (pysyva === false && !Synkka.kaytossa) osa += " Selain voi poistaa tiedot tilan loppuessa – vie varmuuskopio säännöllisesti.";
  } catch { /* ei tukea */ }
  if ($("tallennustila")) $("tallennustila").textContent = osa;
}

// ---------------------------------------------------------------------------
// Dialogit ja ilmoitukset
// ---------------------------------------------------------------------------

function avaaDialogi(html, { sailytaKohta = false, merkki = "" } = {}) {
  const d = $("dialogi");
  const y = d.scrollTop;
  d.innerHTML = html;
  d.dataset.muunnelmat = merkki;
  if (!d.open) d.showModal();
  d.scrollTop = sailytaKohta ? y : 0;
}

function suljeDialogi() {
  const d = $("dialogi");
  d.dataset.muunnelmat = "";
  d.close();
}

let ilmoitusAjastin;
function ilmoita(viesti, { kesto = 3500, painike } = {}) {
  const el = $("ilmoitus");
  el.innerHTML = `<span>${esc(viesti)}</span>${painike ? `<button>${esc(painike.teksti)}</button>` : ""}`;
  if (painike) el.querySelector("button").onclick = () => { el.hidden = true; painike.toiminto(); };
  el.hidden = false;
  clearTimeout(ilmoitusAjastin);
  if (kesto) ilmoitusAjastin = setTimeout(() => { el.hidden = true; }, kesto);
}

function osastovalinta(id, valittu, { tyhja } = {}) {
  return `<select id="${id}">${tyhja ? `<option value="">${tyhja}</option>` : ""}
    ${Object.entries(TYYPIT).map(([t, nimi]) => {
      const osastot = tila.departments.filter((d) => d.type === t);
      return osastot.length ? `<optgroup label="${nimi}">${osastot.map((d) => `<option value="${d.id}" ${d.id === valittu ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</optgroup>` : "";
    }).join("")}
  </select>`;
}

async function kuvaOsoite(kuvaAvain, olio) {
  if (!olio?.hasImage) return null;
  await Synkka.varmistaKuva(kuvaAvain, olio.imageVersion);
  return Kuvat.osoite(kuvaAvain);
}

// --- Muunnelmien valinta lisäysnäkymässä ---
async function avaaMuunnelmat(pid, { sailytaKohta = false } = {}) {
  const p = tuote(pid);
  if (!p) return;
  const rivi = async (k, nimi, lisa, kuvaOlio) => {
    const x = tila.list[k];
    const n = x && x.status !== "done" ? x.qty : 0;
    const kuva = kuvaOlio ? await kuvaOsoite(k, kuvaOlio) : null;
    return `<div class="muunnelmarivi ${n ? "valittu" : ""}">
      ${kuva ? `<img class="pikkukuva" src="${esc(kuva)}" alt="">` : ""}
      <div class="teksti"><span>${esc(nimi)}</span>${lisa ? `<small>${esc(lisa)}</small>` : ""}</div>
      ${n
        ? `<div class="maara"><button aria-label="Vähennä" data-toiminto="muunnelmaMaara" data-avain="${esc(k)}" data-muutos="-1">−</button><b>${n}</b><button aria-label="Lisää" data-toiminto="muunnelmaMaara" data-avain="${esc(k)}" data-muutos="1">+</button></div>`
        : `<button class="pyorea" aria-label="Lisää ${esc(nimi)}" data-toiminto="muunnelmaMaara" data-avain="${esc(k)}" data-muutos="1">+</button>`}
    </div>`;
  };
  const rivit = [await rivi(p.id, `Mikä tahansa ${pieneksi(p.name)}`, "vapaa valinta", null)];
  for (const v of p.variants) rivit.push(await rivi(avain(p.id, v.id), v.name, v.note, v));
  avaaDialogi(`
    <h2>${esc(p.name)}</h2>
    <p class="himmea">Valitse yksi tai useampi.</p>
    ${rivit.join("")}
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="suljeDialogi">Valmis</button>
      <button data-toiminto="avaaMuunnelmienHallinta" data-id="${esc(p.id)}">${ikoni("muunnelmat")} Muokkaa vaihtoehtoja</button>
    </div>`, { sailytaKohta, merkki: p.id });
}

// --- Määräikkuna yksittäiselle tuotteelle lisäysnäkymässä ---
function avaaMaaraikkuna(k) {
  const r = pura(k);
  const x = tila.list[k];
  if (!r || !x) return;
  avaaDialogi(`
    <h2>${esc(riviNimi(r))}</h2>
    ${[r.p.brand, r.p.size].some(Boolean) ? `<p class="himmea">${esc([r.p.brand, r.p.size].filter(Boolean).join(", "))}</p>` : ""}
    <div class="maara iso">
      <button aria-label="Vähennä" data-toiminto="infoMaara" data-muutos="-1">−</button>
      <input id="infoMaara" type="number" inputmode="numeric" min="1" max="999" value="${x.qty}" aria-label="Määrä">
      <button aria-label="Lisää" data-toiminto="infoMaara" data-muutos="1">+</button>
    </div>
    <label>Ohje tälle kerralle<input id="infoOhje" value="${esc(x.note)}" placeholder="esim. iso pakkaus"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaMaara" data-avain="${esc(k)}">Valmis</button>
      <button class="vaara" data-toiminto="poistaSirulta" data-avain="${esc(k)}">Poista listalta</button>
    </div>
    <div class="dialogi-alapalkki">
      <button data-toiminto="muokkaaTuotetta" data-id="${esc(r.p.id)}">${ikoni("muokkaa")} Tuotetiedot</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>`);
}

// --- Tuotteen tiedot ostoslistalta ---
async function naytaTuoteinfo(k) {
  const r = pura(k);
  const x = tila.list[k];
  if (!r || !x) return;
  const { p, v } = r;
  const kuva = (v && v.hasImage) ? await kuvaOsoite(k, v) : await kuvaOsoite(p.id, p);
  avaaDialogi(`
    <h2>${esc(riviNimi(r))}</h2>
    ${kuva ? `<img class="tuotekuva" src="${esc(kuva)}" alt="">` : ""}
    ${v?.note ? `<p>${esc(v.note)}</p>` : ""}
    ${[p.brand, p.size].some(Boolean) ? `<p>${esc([p.brand, p.size].filter(Boolean).join(", "))}</p>` : ""}
    <p><span class="merkki ${p.rule === "Juuri tämä tuote" ? "varoitus" : ""}">${esc(p.rule)}</span></p>
    ${p.note ? `<p>${esc(p.note)}</p>` : ""}
    ${onLinkki(p.url) ? `<p><a href="${esc(p.url)}" target="_blank" rel="noopener">Avaa tuotesivu</a></p>` : ""}
    <div class="maara iso">
      <button aria-label="Vähennä" data-toiminto="infoMaara" data-muutos="-1">−</button>
      <input id="infoMaara" type="number" inputmode="numeric" min="1" max="999" value="${x.qty}" aria-label="Määrä">
      <button aria-label="Lisää" data-toiminto="infoMaara" data-muutos="1">+</button>
    </div>
    <label>Ohje tälle kerralle<input id="infoOhje" value="${esc(x.note)}" placeholder="esim. iso pakkaus"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaInfo" data-avain="${esc(k)}">Tallenna</button>
      ${x.status === "missing"
        ? `<button data-toiminto="asetaTila" data-avain="${esc(k)}" data-tila="open">Etsi uudelleen</button>`
        : `<button data-toiminto="asetaTila" data-avain="${esc(k)}" data-tila="missing">Ei löytynyt</button>`}
    </div>
    <div class="dialogi-alapalkki">
      <button data-toiminto="muokkaaTuotetta" data-id="${esc(p.id)}">${ikoni("muokkaa")} Muokkaa tuotetta</button>
      <button class="vaara" data-toiminto="poistaListalta" data-avain="${esc(k)}">Poista listalta</button>
    </div>
    <div class="dialogi-alapalkki"><button data-toiminto="suljeDialogi">Sulje</button></div>`);
}

// --- Tuotteen muokkaus ---
async function muokkaaTuotetta(id, oletusnimi = "") {
  const olemassa = tuote(id);
  const oletusosasto = (tila.departments.find((d) => d.type === nakyma.tyyppi) || tila.departments[0]).id;
  const p = olemassa || uusiTuote({ name: oletusnimi, dep: oletusosasto });
  const kuva = await kuvaOsoite(p.id, p);
  avaaDialogi(`
    <h2>${olemassa ? "Muokkaa tuotetta" : "Uusi tuote"}</h2>
    <label>Nimi<input id="tNimi" value="${esc(p.name)}" maxlength="120"></label>
    <label>Osasto${osastovalinta("tOsasto", p.dep)}</label>
    <button class="leveä muunnelmapainike" data-toiminto="tallennaTuote" data-id="${esc(olemassa ? p.id : "")}" data-jatka="muunnelmat">
      ${ikoni("muunnelmat")} <span>Muunnelmat${p.variants.length ? ` (${p.variants.length})` : ""}<small>esim. eri shampoot tai leivät</small></span> ›
    </button>
    <label>Merkki ja malli<input id="tMerkki" value="${esc(p.brand)}" placeholder="esim. Valio Eila"></label>
    <label>Pakkauskoko<input id="tKoko" value="${esc(p.size)}" placeholder="esim. 1 l"></label>
    <label>Korvattavuus<select id="tSaanto">${KORVATTAVUUS.map((s) => `<option ${p.rule === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    <label>Pysyvä ohje<input id="tOhje" value="${esc(p.note)}"></label>
    <label>Hakusanat<input id="tHaku" value="${esc(p.alias)}" placeholder="muut nimet, välilyönnillä erotettuna"></label>
    <label>Tuotesivun linkki<input id="tLinkki" type="url" value="${esc(p.url)}" placeholder="https://"></label>
    ${kuva ? `<img class="tuotekuva" src="${esc(kuva)}" alt="">
      <div class="rivi"><input type="checkbox" id="tPoistaKuva"><label for="tPoistaKuva" class="teksti" style="font-size:16px;color:inherit">Poista kuva</label></div>` : ""}
    <label>${kuva ? "Vaihda kuva" : "Tuotekuva"}<input id="tKuva" type="file" accept="image/*"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaTuote" data-id="${esc(olemassa ? p.id : "")}">Tallenna</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>
    ${olemassa ? `<div class="dialogi-alapalkki"><button class="vaara" data-toiminto="poistaTuote" data-id="${esc(p.id)}">${ikoni("roskakori")} Poista tuote pankista</button></div>` : ""}`);
}

// Tallentaa kuvan valitusta tiedostokentästä tai poistaa sen. Palauttaa päivitetyt kuvakentät.
async function kasitteleKuva(kuvaAvain, tiedostoKentta, poistoKentta, olio) {
  const tiedosto = tiedostoKentta?.files?.[0];
  if (tiedosto) {
    await Kuvat.tallenna(kuvaAvain, await Kuvat.pakkaa(tiedosto));
    const versio = uusiKuvaversio();
    Synkka.kirjaaKuva(kuvaAvain, versio);
    return { hasImage: true, imageVersion: versio };
  }
  if (poistoKentta?.checked) {
    await Kuvat.poista(kuvaAvain);
    Synkka.kirjaaKuva(kuvaAvain, null);
    return { hasImage: false, imageVersion: "" };
  }
  return { hasImage: olio.hasImage, imageVersion: olio.imageVersion };
}

async function tallennaTuote(id, jatka) {
  const nimi = $("tNimi").value.trim();
  if (!nimi) { ilmoita("Anna tuotteelle nimi."); $("tNimi").focus(); return; }
  const vanha = tuote(id);
  const dep = Number($("tOsasto").value);
  const p = uusiTuote({
    ...(vanha || {}),
    id: vanha ? vanha.id : uusiId(),
    ord: vanha ? vanha.ord : Math.max(0, ...tila.products.filter((q) => q.dep === dep).map((q) => q.ord + 1)),
    name: nimi,
    dep,
    brand: $("tMerkki").value.trim(),
    size: $("tKoko").value.trim(),
    rule: $("tSaanto").value,
    note: $("tOhje").value.trim(),
    alias: $("tHaku").value.trim(),
    url: $("tLinkki").value.trim(),
  });
  try {
    Object.assign(p, await kasitteleKuva(p.id, $("tKuva"), $("tPoistaKuva"), p));
  } catch {
    ilmoita("Kuvan tallennus epäonnistui. Muut tiedot tallennettiin.");
  }
  if (vanha) Object.assign(vanha, p);
  else tila.products.push(p);
  tallenna();
  if (jatka === "muunnelmat") { avaaMuunnelmienHallinta(p.id); return; }
  suljeDialogi();
  ilmoita(vanha ? "Tuote tallennettu." : `${p.name} lisätty tuotepankkiin.`);
}

async function poistaTuote(id) {
  const p = tuote(id);
  if (!p || !confirm(`Poistetaanko ${p.name} tuotepankista?`)) return;
  tila.products = tila.products.filter((x) => x.id !== id);
  for (const k of tuotteenAvaimet(p)) {
    delete tila.list[k];
    Kuvat.poista(k).catch(() => {});
  }
  for (const r of tila.recipes) for (const [rivi, pid] of Object.entries(r.links)) if (pid === id) delete r.links[rivi];
  suljeDialogi();
  tallenna();
}

// --- Muunnelmien hallinta ---
function avaaMuunnelmienHallinta(pid) {
  const p = tuote(pid);
  if (!p) return;
  avaaDialogi(`
    <h2>${esc(p.name)}: muunnelmat</h2>
    <p class="himmea">Muunnelmat ovat saman tuotteen eri vaihtoehtoja, esimerkiksi eri shampoot. Lisäysnäkymässä tuotetta napauttamalla voi valita muunnelman tai minkä tahansa.</p>
    ${p.variants.map((v, i) => `
      <div class="rivi">
        <div class="teksti" data-toiminto="muokkaaMuunnelmaa" data-id="${esc(p.id)}" data-muunnelma="${esc(v.id)}"><span>${esc(v.name)}</span>${v.hasImage ? `<span class="merkki">kuva</span>` : ""}${v.note ? `<small>${esc(v.note)}</small>` : ""}</div>
        <button class="ikoni" aria-label="Siirrä ylös" data-toiminto="siirraMuunnelma" data-id="${esc(p.id)}" data-muunnelma="${esc(v.id)}" data-suunta="-1" ${i === 0 ? "disabled" : ""}>${ikoni("ylos")}</button>
        <button class="ikoni" aria-label="Muokkaa" data-toiminto="muokkaaMuunnelmaa" data-id="${esc(p.id)}" data-muunnelma="${esc(v.id)}">${ikoni("muokkaa")}</button>
      </div>`).join("") || `<div class="tyhja">Ei vielä muunnelmia.</div>`}
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="muokkaaMuunnelmaa" data-id="${esc(p.id)}">${ikoni("lisaa")} Lisää muunnelma</button>
    </div>
    <div class="dialogi-alapalkki">
      <button data-toiminto="muokkaaTuotetta" data-id="${esc(p.id)}">‹ Takaisin tuotteeseen</button>
      <button data-toiminto="suljeDialogi">Valmis</button>
    </div>`);
}

async function muokkaaMuunnelmaa(pid, vid) {
  const p = tuote(pid);
  const v = p?.variants.find((x) => x.id === vid);
  const kuva = v ? await kuvaOsoite(avain(pid, vid), v) : null;
  avaaDialogi(`
    <h2>${v ? "Muokkaa muunnelmaa" : `Uusi muunnelma: ${esc(p.name)}`}</h2>
    <label>Nimi<input id="mNimi" value="${esc(v?.name)}" maxlength="120" placeholder="esim. Elvital punainen"></label>
    <label>Tarkenne<input id="mOhje" value="${esc(v?.note)}" placeholder="esim. 400 ml, värjätyille hiuksille"></label>
    ${kuva ? `<img class="tuotekuva" src="${esc(kuva)}" alt="">
      <div class="rivi"><input type="checkbox" id="mPoistaKuva"><label for="mPoistaKuva" class="teksti" style="font-size:16px;color:inherit">Poista kuva</label></div>` : ""}
    <label>${kuva ? "Vaihda kuva" : "Kuva"}<input id="mKuva" type="file" accept="image/*"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaMuunnelma" data-id="${esc(pid)}" data-muunnelma="${esc(v?.id || "")}">Tallenna</button>
      <button data-toiminto="avaaMuunnelmienHallinta" data-id="${esc(pid)}">Peruuta</button>
    </div>
    ${v ? `<div class="dialogi-alapalkki"><button class="vaara" data-toiminto="poistaMuunnelma" data-id="${esc(pid)}" data-muunnelma="${esc(v.id)}">${ikoni("roskakori")} Poista muunnelma</button></div>` : ""}`);
  $("mNimi").focus();
}

async function tallennaMuunnelma(pid, vid) {
  const p = tuote(pid);
  const nimi = $("mNimi").value.trim();
  if (!nimi) { ilmoita("Anna muunnelmalle nimi."); return; }
  const vanha = p.variants.find((x) => x.id === vid);
  const v = uusiMuunnelma({ ...(vanha || {}), id: vanha ? vanha.id : uusiId(), name: nimi, note: $("mOhje").value.trim() });
  try {
    Object.assign(v, await kasitteleKuva(avain(pid, v.id), $("mKuva"), $("mPoistaKuva"), v));
  } catch {
    ilmoita("Kuvan tallennus epäonnistui.");
  }
  if (vanha) Object.assign(vanha, v);
  else p.variants.push(v);
  tallenna();
  avaaMuunnelmienHallinta(pid);
}

function poistaMuunnelma(pid, vid) {
  const p = tuote(pid);
  const v = p?.variants.find((x) => x.id === vid);
  if (!v || !confirm(`Poistetaanko muunnelma ${v.name}?`)) return;
  p.variants = p.variants.filter((x) => x.id !== vid);
  delete tila.list[avain(pid, vid)];
  Kuvat.poista(avain(pid, vid)).catch(() => {});
  tallenna();
  avaaMuunnelmienHallinta(pid);
}

function siirraMuunnelma(pid, vid, suunta) {
  const p = tuote(pid);
  const i = p.variants.findIndex((x) => x.id === vid);
  const j = i + suunta;
  if (i < 0 || j < 0 || j >= p.variants.length) return;
  [p.variants[i], p.variants[j]] = [p.variants[j], p.variants[i]];
  tallenna();
  avaaMuunnelmienHallinta(pid);
}

// --- Reseptit ---
function muokkaaReseptia(id) {
  const r = tila.recipes.find((x) => x.id === id);
  avaaDialogi(`
    <h2>${r ? "Muokkaa reseptiä" : "Uusi resepti"}</h2>
    <label>Nimi<input id="rNimi" value="${esc(r?.name)}" placeholder="esim. Porkkanakakku"></label>
    <label>Ainesosat, yksi per rivi<textarea id="rRivit" rows="10" placeholder="3 dl vehnäjauhoja&#10;2 kananmunaa&#10;300 g porkkanaa">${esc(r?.lines.join("\n"))}</textarea></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaResepti" data-id="${esc(r?.id || "")}">Tallenna</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>
    ${r ? `<div class="dialogi-alapalkki"><button class="vaara" data-toiminto="poistaResepti" data-id="${esc(r.id)}">${ikoni("roskakori")} Poista resepti</button></div>` : ""}`);
}

function tallennaResepti(id) {
  const nimi = $("rNimi").value.trim();
  const rivit = $("rRivit").value.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!nimi) { ilmoita("Anna reseptille nimi."); return; }
  const r = tila.recipes.find((x) => x.id === id);
  if (r) {
    r.name = nimi;
    r.lines = rivit;
    for (const rivi of Object.keys(r.links)) if (!rivit.includes(rivi)) delete r.links[rivi];
  } else {
    tila.recipes.push({ id: uusiId(), name: nimi, lines: rivit, links: {} });
  }
  suljeDialogi();
  tallenna();
}

function poistaResepti(id) {
  const r = tila.recipes.find((x) => x.id === id);
  if (!r || !confirm(`Poistetaanko resepti ${r.name}?`)) return;
  tila.recipes = tila.recipes.filter((x) => x.id !== id);
  suljeDialogi();
  tallenna();
}

// Poistaa ainesosarivin alusta määrän ja yksikön: "3 dl vehnäjauhoja" -> "vehnäjauhoja".
function ainesosanNimi(rivi) {
  return rivi
    .replace(/^[\s\d.,½¼¾/–-]+/, "")
    .replace(/^(dl|l|ml|cl|g|kg|tl|rkl|kpl|prk|pss|pkt|rs|tlk|ripaus|nippu|kourallinen)\.?\s+/i, "")
    .trim();
}

// Ehdottaa tuotepankin tuotetta ainesosariville. Käyttäjä vahvistaa aina itse.
function arvaaTuote(rivi) {
  const sanat = pieneksi(rivi).split(/[^a-zåäö0-9-]+/).filter(Boolean);
  const kokoRivi = sanat.join(" ");
  let paras = null;
  let parasPituus = 0;
  for (const p of tila.products) {
    if (osastonTyyppi(p.dep) !== "kauppa") continue;
    const ehdokkaat = [p.name, ...p.alias.split(/\s+/)].map(pieneksi).filter(Boolean);
    for (const e of ehdokkaat) {
      const runko = e.length > 4 ? e.replace(/(t|et|at|ät)$/, "") : e;
      const osuu = runko.length >= 4 ? kokoRivi.includes(runko) : sanat.includes(runko);
      if (osuu && runko.length > parasPituus) { paras = p; parasPituus = runko.length; }
    }
  }
  return paras;
}

function tuotevalinta(i, valittu) {
  return `<select id="rTuote${i}" data-muutos="reseptinTuote" data-rivi="${i}">
    <option value="">— Valitse tuote —</option>
    <option value="__uusi" ${valittu === "__uusi" ? "selected" : ""}>+ Lisää uutena tuotteena</option>
    ${tila.departments.filter((d) => d.type === "kauppa").map((d) => {
      const tuotteet = tuotteetJarjestyksessa(tila.products.filter((p) => p.dep === d.id));
      return tuotteet.length ? `<optgroup label="${esc(d.name)}">${tuotteet.map((p) => `<option value="${esc(p.id)}" ${p.id === valittu ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</optgroup>` : "";
    }).join("")}
  </select>`;
}

function avaaResepti(id) {
  const r = tila.recipes.find((x) => x.id === id);
  if (!r) return;
  // Ainesosat ovat joka avauskerralla valitsematta. Tuote-ehdotus tulee aiemmasta valinnasta tai nimestä.
  avaaDialogi(`
    <h2>${esc(r.name)}</h2>
    <p class="himmea">Valitse ainesosat, jotka pitää ostaa. Tarkista tuote jokaiselle valitulle riville.</p>
    ${r.lines.map((rivi, i) => {
      const ehdotus = r.links[rivi] && tuote(r.links[rivi]) ? r.links[rivi] : arvaaTuote(rivi)?.id || "";
      return `<div class="resepti-rivi">
        <div class="yla"><input type="checkbox" id="rValitse${i}" data-toiminto="paivitaReseptiLaskuri"><label for="rValitse${i}" style="font-size:16px;color:inherit;flex:1">${esc(rivi)}</label></div>
        ${tuotevalinta(i, ehdotus)}
        <div id="rUusi${i}" hidden>
          <input id="rUusiNimi${i}" value="${esc(ainesosanNimi(rivi).replace(/^./, (c) => c.toLocaleUpperCase("fi")))}" placeholder="Tuotteen nimi">
          ${osastovalinta(`rUusiOsasto${i}`, null, { tyhja: "— Valitse osasto —" })}
        </div>
      </div>`;
    }).join("") || `<p>Reseptissä ei ole ainesosia.</p>`}
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" id="reseptiLisaa" data-toiminto="lisaaReseptista" data-id="${esc(r.id)}" disabled>Lisää valitut listalle</button>
    </div>
    <div class="dialogi-alapalkki">
      <button data-toiminto="muokkaaReseptia" data-id="${esc(r.id)}">${ikoni("muokkaa")} Muokkaa</button>
      <button data-toiminto="suljeDialogi">Sulje</button>
    </div>`);
}

function lisaaReseptista(id) {
  const r = tila.recipes.find((x) => x.id === id);
  const valinnat = [];
  for (let i = 0; i < r.lines.length; i++) {
    if (!$(`rValitse${i}`).checked) continue;
    const valinta = $(`rTuote${i}`).value;
    if (!valinta) { ilmoita(`Valitse tuote riville ”${r.lines[i]}”.`); $(`rTuote${i}`).focus(); return; }
    if (valinta === "__uusi") {
      const nimi = $(`rUusiNimi${i}`).value.trim();
      const dep = $(`rUusiOsasto${i}`).value;
      if (!nimi) { ilmoita("Anna uudelle tuotteelle nimi."); $(`rUusiNimi${i}`).focus(); return; }
      if (dep === "") { ilmoita(`Valitse osasto tuotteelle ${nimi}.`); $(`rUusiOsasto${i}`).focus(); return; }
      valinnat.push({ rivi: r.lines[i], uusi: { name: nimi, dep: Number(dep) } });
    } else {
      valinnat.push({ rivi: r.lines[i], id: valinta });
    }
  }
  let lisatty = 0;
  let joListalla = 0;
  for (const v of valinnat) {
    let pid = v.id;
    if (v.uusi) {
      const p = uusiTuote({ ...v.uusi, ord: Math.max(0, ...tila.products.filter((q) => q.dep === v.uusi.dep).map((q) => q.ord + 1)) });
      tila.products.push(p);
      pid = p.id;
    }
    r.links[v.rivi] = pid;
    const ohje = `${r.name}: ${v.rivi}`;
    const x = tila.list[pid];
    if (x && x.status !== "done") {
      if (!x.note.includes(ohje)) x.note = [x.note, ohje].filter(Boolean).join("; ");
      joListalla++;
    } else {
      tila.list[pid] = { qty: 1, status: "open", note: ohje };
      lisatty++;
    }
  }
  suljeDialogi();
  tallenna();
  ilmoita(`Lisätty ${lisatty} tuotetta.${joListalla ? ` ${joListalla} oli jo listalla, ohje lisätty.` : ""}`);
}

// --- Historia ---
function historianRivi(x) {
  return pura(x.id) || (() => {
    const p = tila.products.find((q) => q.name === x.name);
    return p ? { avain: p.id, p, v: null } : null;
  })();
}

function historiaListalle(id) {
  const h = tila.history.find((x) => x.id === id);
  if (!h) return;
  avaaDialogi(`
    <h2>Lisää listalle</h2>
    <p class="himmea">${esc(paivays(h.date))}</p>
    <div class="rivi-painikkeet"><button data-toiminto="valitseKaikki">Valitse kaikki</button></div>
    ${h.items.map((x, i) => {
      const r = historianRivi(x);
      const nyt = r && tila.list[r.avain];
      return `<div class="rivi">
        <input type="checkbox" id="hValitse${i}" data-valinta ${r ? "" : "disabled"}>
        <label for="hValitse${i}" class="teksti" style="font-size:16px;color:inherit">${esc(x.name)}${x.qty > 1 ? ` × ${x.qty}` : ""}
          ${r ? (nyt && nyt.status !== "done" ? `<small>Jo listalla</small>` : "") : `<small>Tuote poistettu pankista</small>`}</label>
      </div>`;
    }).join("")}
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="lisaaHistoriasta" data-id="${esc(h.id)}">Lisää valitut</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>`);
}

function lisaaHistoriasta(id) {
  const h = tila.history.find((x) => x.id === id);
  let n = 0;
  h.items.forEach((x, i) => {
    if (!$(`hValitse${i}`)?.checked) return;
    const r = historianRivi(x);
    if (!r) return;
    const nykyinen = tila.list[r.avain];
    if (nykyinen && nykyinen.status !== "done") return;
    tila.list[r.avain] = { qty: x.qty, status: "open", note: "" };
    n++;
  });
  suljeDialogi();
  tallenna();
  ilmoita(n ? `Lisätty ${n} tuotetta listalle.` : "Ei lisättävää.");
}

// --- Osastot ---
function muokkaaOsastoa(id) {
  const d = osasto(id);
  const tuotteita = d ? tila.products.filter((p) => p.dep === d.id).length : 0;
  avaaDialogi(`
    <h2>${d ? "Muokkaa osastoa" : "Uusi osasto"}</h2>
    <label>Nimi<input id="oNimi" value="${esc(d?.name)}" maxlength="80"></label>
    <label>Asiointipaikka<select id="oTyyppi">${Object.entries(TYYPIT).map(([t, nimi]) => `<option value="${t}" ${(d?.type || "kauppa") === t ? "selected" : ""}>${nimi}</option>`).join("")}</select></label>
    ${d ? "" : `<p class="himmea">Uusi osasto lisätään listan loppuun. Siirrä se oikealle paikalle nuolilla.</p>`}
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaOsasto" data-id="${d ? d.id : ""}">Tallenna</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>
    ${d ? `<h2 style="margin-top:20px">Poista osasto</h2>
      ${tuotteita ? `<label>Siirrä osaston ${tuotteita} tuotetta osastolle${osastovalinta("oKohde", null, { tyhja: "— Valitse osasto —" })}</label>` : ""}
      <button class="vaara leveä" data-toiminto="poistaOsasto" data-id="${d.id}">${ikoni("roskakori")} Poista osasto</button>` : ""}`);
  if (d && $("oKohde")) $("oKohde").querySelector(`option[value="${d.id}"]`)?.remove();
}

function tallennaOsasto(id) {
  const nimi = $("oNimi").value.trim();
  if (!nimi) { ilmoita("Anna osastolle nimi."); return; }
  const tyyppi = $("oTyyppi").value;
  const d = osasto(id);
  if (d) {
    d.name = nimi;
    d.type = tyyppi;
  } else {
    tila.departments.push({
      id: Math.max(-1, ...tila.departments.map((x) => x.id)) + 1,
      name: nimi,
      type: tyyppi,
      ord: Math.max(-1, ...tila.departments.map((x) => x.ord)) + 1,
    });
  }
  suljeDialogi();
  tallenna();
}

function poistaOsasto(id) {
  const d = osasto(id);
  if (!d) return;
  if (tila.departments.length === 1) { ilmoita("Viimeistä osastoa ei voi poistaa."); return; }
  const tuotteet = tila.products.filter((p) => p.dep === id);
  let kohde = null;
  if (tuotteet.length) {
    if (!$("oKohde").value) { ilmoita("Valitse osasto, jolle tuotteet siirretään."); $("oKohde").focus(); return; }
    kohde = Number($("oKohde").value);
  }
  if (!confirm(`Poistetaanko osasto ${d.name}?${kohde !== null ? ` Tuotteet siirretään osastolle ${osasto(kohde).name}.` : ""}`)) return;
  tuotteet.forEach((p) => { p.dep = kohde; });
  tila.departments = tila.departments.filter((x) => x.id !== id);
  suljeDialogi();
  tallenna();
}

function siirraOsasto(id, suunta) {
  const d = osasto(id);
  const samat = tila.departments.filter((x) => x.type === d.type);
  const toinen = samat[samat.indexOf(d) + suunta];
  if (!toinen) return;
  // Järjestys on ord-kentässä, jotta se synkronoituu laitteiden välillä.
  [d.ord, toinen.ord] = [toinen.ord, d.ord];
  if (d.ord === toinen.ord) d.ord += suunta;
  tila.departments.sort((a, b) => a.ord - b.ord);
  tallenna();
}

// --- Jakaminen ---
async function jaaLista() {
  const t = nakyma.tyyppi;
  const otsikko = t === "apteekki" ? "Apteekki" : `Kauppalista – ${tila.settings.storeName}`;
  const rivit = listanRivit(t, (x) => x.status !== "done");
  const osat = tila.departments.filter((d) => d.type === t).map((d) => {
    const osaston = rivit.filter((r) => r.p.dep === d.id);
    if (!osaston.length) return "";
    return `${d.name}\n` + osaston.map((r) => {
      const x = tila.list[r.avain];
      const lisa = [
        r.v ? r.v.note : [r.p.brand, r.p.size].filter(Boolean).join(", "),
        x.note,
        r.p.note,
        r.p.rule !== KORVATTAVUUS[0] ? r.p.rule.toLowerCase() : "",
        x.status === "missing" ? "ei löytynyt viimeksi" : "",
      ].filter(Boolean).join("; ");
      return `- ${riviNimi(r)}${x.qty > 1 ? ` × ${x.qty}` : ""}${lisa ? ` (${lisa})` : ""}${onLinkki(r.p.url) ? ` ${r.p.url}` : ""}`;
    }).join("\n");
  }).filter(Boolean);
  const viesti = `${otsikko}\n\n${osat.join("\n\n")}`;

  if (navigator.share) {
    try { await navigator.share({ text: viesti }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  avaaDialogi(`
    <h2>Jaa lista</h2>
    <textarea readonly rows="12">${esc(viesti)}</textarea>
    <div class="dialogi-alapalkki">
      <button data-toiminto="kopioi">Kopioi</button>
      <a class="painike ensisijainen" href="https://wa.me/?text=${encodeURIComponent(viesti)}" target="_blank" rel="noopener">WhatsApp</a>
    </div>
    <div class="dialogi-alapalkki"><button data-toiminto="suljeDialogi">Sulje</button></div>`);
}

// --- Kauppareissun päättäminen ---
function paataReissu() {
  const t = nakyma.tyyppi;
  const keratyt = listanRivit(t, (x) => x.status === "done");
  if (!keratyt.length) return;
  if (!confirm(`Siirretäänkö ${keratyt.length} kerättyä tuotetta historiaan?`)) return;
  tila.history.unshift({
    id: uusiId(),
    date: new Date().toISOString(),
    type: t,
    items: keratyt.map((r) => ({ id: r.avain, name: riviNimi(r), qty: tila.list[r.avain].qty, note: tila.list[r.avain].note })),
  });
  tila.history = tila.history.slice(0, HISTORIAN_ENIMMAISMAARA);
  keratyt.forEach((r) => delete tila.list[r.avain]);
  listanRivit(t, (x) => x.status === "missing").forEach((r) => { tila.list[r.avain].status = "open"; });
  tallenna();
  ilmoita("Kauppareissu tallennettu historiaan.");
}

// --- Varmuuskopio ---
function kaikkiKuvaavaimet() {
  const avaimet = [];
  for (const p of tila.products) {
    if (p.hasImage) avaimet.push(p.id);
    for (const v of p.variants) if (v.hasImage) avaimet.push(avain(p.id, v.id));
  }
  return avaimet;
}

async function vieVarmuuskopio() {
  ilmoita("Valmistellaan varmuuskopiota…", { kesto: 0 });
  const kuvat = {};
  for (const k of kaikkiKuvaavaimet()) {
    try {
      const blob = await Kuvat.hae(k);
      if (blob) kuvat[k] = await Kuvat.blobDataUrliksi(blob);
    } catch { /* ohitetaan puuttuva kuva */ }
  }
  const sisalto = { sovellus: "kauppalista", versio: 3, viety: new Date().toISOString(), tila, kuvat };
  const blob = new Blob([JSON.stringify(sisalto)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `kauppalista-varmuuskopio-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  ilmoita(`Varmuuskopio ladattu (${(blob.size / 1048576).toFixed(1)} Mt).`);
}

async function palautaVarmuuskopio(tiedosto) {
  if (!tiedosto) return;
  let tulos;
  let kuvat = {};
  try {
    if (tiedosto.size > 100 * 1048576) throw new Error("Tiedosto on liian suuri");
    const data = JSON.parse(await tiedosto.text());
    if (data?.sovellus === "kauppalista" && data.tila) {
      tulos = normalisoi(data.tila);
      kuvat = data.kuvat && typeof data.kuvat === "object" ? data.kuvat : {};
    } else {
      tulos = normalisoi(data);
    }
  } catch (e) {
    ilmoita(`Virheellinen varmuuskopio: ${e.message}`, { kesto: 6000 });
    return;
  }
  const t = tulos.tila;
  const varoitus = Synkka.kaytossa ? "\n\nHuom: palautus korvaa myös yhteisen listan tiedot toisella laitteella." : "";
  if (!confirm(`Korvataanko nykyiset tiedot varmuuskopiolla?\n\n${t.products.length} tuotetta, ${t.recipes.length} reseptiä, ${t.history.length} historiamerkintää.${varoitus}`)) return;

  await Kuvat.tyhjenna().catch(() => {});
  tila = t;
  const kaikkiKuvat = { ...tulos.kuvat, ...kuvat };
  const asetaKuva = (k, arvo) => {
    const r = pura(k);
    if (!r) return false;
    const olio = r.v || r.p;
    olio.hasImage = arvo;
    olio.imageVersion = arvo ? uusiKuvaversio() : "";
    if (arvo) Synkka.kirjaaKuva(k, olio.imageVersion);
    return true;
  };
  kaikkiKuvaavaimet().forEach((k) => asetaKuva(k, false));
  let epaonnistui = 0;
  for (const [k, dataUrl] of Object.entries(kaikkiKuvat)) {
    if (!pura(k)) continue;
    try {
      await Kuvat.tallenna(k, await Kuvat.dataUrlBlobiksi(dataUrl));
      asetaKuva(k, true);
    } catch { epaonnistui++; }
  }
  ajaMigraatiot();
  tallenna();
  ilmoita(`Varmuuskopio palautettu.${epaonnistui ? ` ${epaonnistui} kuvaa ohitettiin.` : ""}`);
}

// --- Yhteinen lista: kirjautuminen ---
function naytaKirjautuminen() {
  avaaDialogi(`
    <h2>Kirjaudu yhteiseen listaan</h2>
    <p class="himmea">Käytä tunnusta, joka on luotu Supabaseen (ks. SUPABASE_OHJE.md).</p>
    <label>Sähköposti<input id="kSahkoposti" type="email" autocomplete="username" inputmode="email" value="${esc(Synkka.kayttaja || "")}"></label>
    <label>Salasana<input id="kSalasana" type="password" autocomplete="current-password"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" id="kirjauduNappi" data-toiminto="kirjaudu">Kirjaudu</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>`);
}

async function kirjaudu() {
  const sahkoposti = $("kSahkoposti").value.trim();
  const salasana = $("kSalasana").value;
  if (!sahkoposti || !salasana) { ilmoita("Anna sähköposti ja salasana."); return; }
  if (!navigator.onLine) { ilmoita("Kirjautuminen vaatii verkkoyhteyden."); return; }
  const nappi = $("kirjauduNappi");
  nappi.disabled = true;
  nappi.textContent = "Kirjaudutaan…";
  try {
    const tulos = await Synkka.kirjaudu(sahkoposti, salasana);
    if (Synkka.kaytossa && Synkka.kotitalous === tulos.kotitalous) {
      await Synkka.jatka();
      suljeDialogi();
      piirra_();
      ilmoita("Kirjauduttu. Synkronointi jatkuu.");
      return;
    }
    if (tulos.palvelimella > 0) {
      const omia = Object.keys(tila.list).length;
      if (!confirm(`Yhteisellä listalla on jo tietoja. Tämän puhelimen tiedot korvataan yhteisillä tiedoilla.${omia ? `\n\nTämän puhelimen ostoslistalla on ${omia} riviä, jotka poistuvat.` : ""}\n\nJatketaanko?`)) {
        await Synkka.kirjauduUlos();
        suljeDialogi();
        return;
      }
      await Synkka.otaKayttoon(tulos, "hae");
      ajaMigraatiot();
      tallenna({ piirra: false });
    } else {
      await Synkka.otaKayttoon(tulos, "laheta");
    }
    suljeDialogi();
    piirra_();
    ilmoita("Yhteinen lista on käytössä.");
  } catch (e) {
    ilmoita(e.message || "Kirjautuminen epäonnistui.", { kesto: 6000 });
    nappi.disabled = false;
    nappi.textContent = "Kirjaudu";
  }
}

// ---------------------------------------------------------------------------
// Tapahtumat
// ---------------------------------------------------------------------------

const TOIMINNOT = {
  siirry: ({ sivu }) => {
    nakyma.sivu = sivu;
    nakyma.haku = "";
    piirra_();
    scrollTo(0, 0);
  },
  lahde: ({ tyyppi }) => {
    nakyma.tyyppi = tyyppi;
    TOIMINNOT.siirry({ sivu: "kauppa" });
  },
  vaihdaTyyppi: ({ tyyppi }) => { nakyma.tyyppi = tyyppi; piirra_(); },
  siru: ({ id }) => {
    const p = tuote(id);
    if (!p) return;
    if (p.variants.length) { avaaMuunnelmat(id); return; }
    const x = tila.list[id];
    if (x && x.status !== "done") { avaaMaaraikkuna(id); return; }
    tila.list[id] = { qty: 1, status: "open", note: "" };
    tallennaJaPaivitaTulokset();
  },
  muunnelmaMaara: ({ avain: k, muutos }) => {
    const x = tila.list[k];
    const nyt = x && x.status !== "done" ? x.qty : 0;
    const uusi = Math.min(999, Math.max(0, nyt + Number(muutos)));
    if (uusi) tila.list[k] = { qty: uusi, status: "open", note: x && x.status !== "done" ? x.note : "" };
    else delete tila.list[k];
    tallennaJaPaivitaTulokset();
    avaaMuunnelmat(k.split(EROTIN)[0], { sailytaKohta: true });
  },
  avaaMuunnelmienHallinta: ({ id }) => avaaMuunnelmienHallinta(id),
  muokkaaMuunnelmaa: ({ id, muunnelma }) => muokkaaMuunnelmaa(id, muunnelma),
  tallennaMuunnelma: ({ id, muunnelma }) => tallennaMuunnelma(id, muunnelma),
  poistaMuunnelma: ({ id, muunnelma }) => poistaMuunnelma(id, muunnelma),
  siirraMuunnelma: ({ id, muunnelma, suunta }) => siirraMuunnelma(id, muunnelma, Number(suunta)),
  tallennaMaara: ({ avain: k }) => {
    const x = tila.list[k];
    x.qty = Math.min(999, Math.max(1, Math.round(Number($("infoMaara").value)) || 1));
    x.note = $("infoOhje").value.trim();
    suljeDialogi();
    tallennaJaPaivitaTulokset();
  },
  poistaSirulta: ({ avain: k }) => {
    const vanha = tila.list[k];
    const nimi = pura(k) ? riviNimi(pura(k)) : "";
    delete tila.list[k];
    suljeDialogi();
    tallennaJaPaivitaTulokset();
    ilmoita(`${nimi} poistettu listalta.`, {
      painike: { teksti: "Kumoa", toiminto: () => { tila.list[k] = vanha; tallennaJaPaivitaTulokset(); } },
    });
  },
  kerays: ({ avain: k }, el) => {
    if (!tila.list[k]) return;
    tila.list[k].status = el.checked ? "done" : "open";
    tallenna();
  },
  tuoteinfo: ({ avain: k }) => naytaTuoteinfo(k),
  infoMaara: ({ muutos }) => {
    const kentta = $("infoMaara");
    kentta.value = Math.min(999, Math.max(1, (Number(kentta.value) || 1) + Number(muutos)));
  },
  tallennaInfo: ({ avain: k }) => {
    const x = tila.list[k];
    if (!x) { suljeDialogi(); return; }
    x.qty = Math.min(999, Math.max(1, Math.round(Number($("infoMaara").value)) || 1));
    x.note = $("infoOhje").value.trim();
    suljeDialogi();
    tallenna();
  },
  asetaTila: ({ avain: k, tila: uusi }) => {
    if (tila.list[k]) tila.list[k].status = uusi;
    suljeDialogi();
    tallenna();
  },
  poistaListalta: ({ avain: k }) => {
    const vanha = tila.list[k];
    const nimi = pura(k) ? riviNimi(pura(k)) : "";
    delete tila.list[k];
    suljeDialogi();
    tallenna();
    ilmoita(`${nimi} poistettu listalta.`, {
      painike: { teksti: "Kumoa", toiminto: () => { tila.list[k] = vanha; tallenna(); } },
    });
  },
  muokkaaTuotetta: ({ id, nimi }) => muokkaaTuotetta(id, nimi),
  tallennaTuote: ({ id, jatka }) => tallennaTuote(id, jatka),
  poistaTuote: ({ id }) => poistaTuote(id),
  muokkaaReseptia: ({ id }) => muokkaaReseptia(id),
  tallennaResepti: ({ id }) => tallennaResepti(id),
  poistaResepti: ({ id }) => poistaResepti(id),
  avaaResepti: ({ id }) => avaaResepti(id),
  paivitaReseptiLaskuri: () => {
    const n = $("dialogi").querySelectorAll('input[id^="rValitse"]:checked').length;
    const nappi = $("reseptiLisaa");
    nappi.disabled = !n;
    nappi.textContent = n ? `Lisää valitut listalle (${n})` : "Lisää valitut listalle";
  },
  lisaaReseptista: ({ id }) => lisaaReseptista(id),
  historiaListalle: ({ id }) => historiaListalle(id),
  valitseKaikki: () => $("dialogi").querySelectorAll("input[data-valinta]:not(:disabled)").forEach((c) => { c.checked = true; }),
  lisaaHistoriasta: ({ id }) => lisaaHistoriasta(id),
  muokkaaOsastoa: ({ id }) => muokkaaOsastoa(id === undefined || id === "" ? undefined : Number(id)),
  tallennaOsasto: ({ id }) => tallennaOsasto(id === "" ? undefined : Number(id)),
  poistaOsasto: ({ id }) => poistaOsasto(Number(id)),
  siirraOsasto: ({ id, suunta }) => siirraOsasto(Number(id), Number(suunta)),
  jaa: () => jaaLista(),
  kopioi: async () => {
    const t = $("dialogi").querySelector("textarea");
    try { await navigator.clipboard.writeText(t.value); ilmoita("Kopioitu."); } catch { t.select(); }
  },
  paataReissu: () => paataReissu(),
  vieVarmuuskopio: () => vieVarmuuskopio(),
  valitseVarmuuskopio: () => $("varmuuskopiotiedosto").click(),
  tyhjennaLista: () => {
    if (!Object.keys(tila.list).length) { ilmoita("Lista on jo tyhjä."); return; }
    if (!confirm("Tyhjennetäänkö koko ostoslista (myös apteekki)?")) return;
    tila.list = {};
    tallenna();
  },
  naytaKirjautuminen: () => naytaKirjautuminen(),
  kirjaudu: () => kirjaudu(),
  kirjauduUlos: async () => {
    if (!confirm("Kirjaudutaanko ulos? Tiedot jäävät tähän puhelimeen, mutta ne eivät enää päivity yhteiseltä listalta.")) return;
    await Synkka.kirjauduUlos();
    piirra_();
  },
  synkronoiNyt: async () => {
    await Synkka.synkronoi();
    piirra_();
  },
  suljeDialogi: () => suljeDialogi(),
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-toiminto]");
  if (!el || el.disabled) return;
  const f = TOIMINNOT[el.dataset.toiminto];
  if (f) f(el.dataset, el, e);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "kSalasana") kirjaudu();
});

document.addEventListener("input", (e) => {
  if (e.target.matches("[data-haku]")) {
    nakyma.haku = e.target.value;
    paivitaTulokset();
  } else if (e.target.matches("[data-reseptihaku]")) {
    nakyma.haku = e.target.value;
    $("reseptilista").innerHTML = reseptiOsumat().map(reseptirivi).join("") || `<div class="tyhja">Ei osumia.</div>`;
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.asetus === "storeName") {
    tila.settings.storeName = el.value.trim() || "Kauppa";
    tallenna({ piirra: false });
    ilmoita("Tallennettu.");
  } else if (el.dataset.muutos === "palautaVarmuuskopio") {
    palautaVarmuuskopio(el.files[0]);
    el.value = "";
  } else if (el.dataset.muutos === "reseptinTuote") {
    const i = el.dataset.rivi;
    $(`rUusi${i}`).hidden = el.value !== "__uusi";
    const valitse = $(`rValitse${i}`);
    if (el.value && !valitse.checked) { valitse.checked = true; TOIMINNOT.paivitaReseptiLaskuri(); }
  }
});

// Hakukenttä pysyy aktiivisena (näppäimistö auki), kun hakutuloksista napautetaan siruja.
document.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".siru") && document.activeElement?.id === "haku") e.preventDefault();
});

// Osastojen auki/kiinni-tila säilyy, kun sivulla liikutaan.
document.addEventListener("toggle", (e) => {
  const el = e.target;
  if (!(el instanceof HTMLDetailsElement) || el.dataset.osasto === undefined || nakyma.haku.trim()) return;
  const id = Number(el.dataset.osasto);
  if (el.open) nakyma.avoimet.add(id);
  else nakyma.avoimet.delete(id);
  sessionStorage.setItem("avoimet-osastot", JSON.stringify([...nakyma.avoimet]));
}, true);

// Dialogin sulkeminen taustaa napauttamalla.
$("dialogi").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) {
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) suljeDialogi();
  }
});
$("dialogi").addEventListener("close", () => { $("dialogi").dataset.muunnelmat = ""; });

// ---------------------------------------------------------------------------
// Service worker ja päivitykset
// ---------------------------------------------------------------------------

function rekisteroiServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  let paivitetaan = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (paivitetaan) location.reload();
  });
  const tarjoaPaivitys = (sw) => ilmoita("Uusi versio saatavilla.", {
    kesto: 0,
    painike: { teksti: "Päivitä", toiminto: () => { paivitetaan = true; sw.postMessage("SKIP_WAITING"); } },
  });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) tarjoaPaivitys(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const uusi = reg.installing;
      uusi?.addEventListener("statechange", () => {
        if (uusi.state === "installed" && navigator.serviceWorker.controller) tarjoaPaivitys(uusi);
      });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {});
    });
  }).catch((e) => console.warn("Service workerin rekisteröinti epäonnistui", e));
}

// ---------------------------------------------------------------------------
// Käynnistys
// ---------------------------------------------------------------------------

(async function kaynnista() {
  tila = await lataaTila();
  ajaMigraatiot();
  try { localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tila)); } catch { /* tila täynnä */ }
  piirra_();
  await Synkka.alusta(SynkkaRajapinta, window.TESTITAUSTA || luoSupabaseTausta);
  Synkka.kirjaaMuutokset(); // migraatioiden ja käynnistyksen muutokset jonoon
  navigator.storage?.persist?.().catch(() => {});
  rekisteroiServiceWorker();
})();
