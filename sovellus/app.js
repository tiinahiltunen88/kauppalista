// Kauppalista – sovelluslogiikka
// Tiedot tallennetaan tämän selaimen localStorageen (kuvat IndexedDB:hen, ks. kuvat.js).
// Synkronointi kahden puhelimen välillä lisätään myöhemmässä vaiheessa.

"use strict";

const SOVELLUKSEN_VERSIO = "1.1.0";
const TALLENNUSAVAIN = "kauppalista-v2";
const VANHA_AVAIN = "kauppalista-v1";
const KORVATTAVUUS = ["Vapaa valinta", "Mieluiten tämä", "Juuri tämä tuote"];
const TILAT = ["open", "done", "missing"];
const TYYPIT = { kauppa: "Ruokakauppa", apteekki: "Apteekki" };
const HISTORIAN_ENIMMAISMAARA = 100;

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

function pieneksi(s) {
  return String(s || "").toLocaleLowerCase("fi");
}

function onLinkki(url) {
  return /^https?:\/\//i.test(url || "");
}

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
  kamera: '<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
};

function ikoni(nimi) {
  return `<svg class="ikonikuva" viewBox="0 0 24 24" aria-hidden="true">${KUVAKKEET[nimi] || ""}</svg>`;
}

// ---------------------------------------------------------------------------
// Tietomalli: alustus, tarkistus ja vanhan version siirto
// ---------------------------------------------------------------------------

function alkutila() {
  const departments = [];
  const products = [];
  TUOTEPANKKI.forEach((osasto, i) => {
    departments.push({ id: i, name: osasto.osasto, type: osasto.tyyppi === "apteekki" ? "apteekki" : "kauppa" });
    osasto.tuotteet.forEach((t, j) => {
      const [nimi, hakusanat] = Array.isArray(t) ? t : [t, ""];
      products.push(uusiTuote({ id: `${i}-${j}`, name: nimi, dep: i, alias: hakusanat }));
    });
  });
  return {
    version: 2,
    settings: { storeName: "K-Citymarket Nummela" },
    departments,
    products,
    list: {},
    recipes: [],
    history: [],
  };
}

function uusiTuote(osat) {
  return {
    id: String(osat.id ?? uusiId()),
    name: teksti(osat.name, 120).trim(),
    dep: Number(osat.dep),
    alias: teksti(osat.alias),
    brand: teksti(osat.brand),
    size: teksti(osat.size, 120),
    note: teksti(osat.note),
    url: teksti(osat.url, 1000),
    rule: KORVATTAVUUS.includes(osat.rule) ? osat.rule : KORVATTAVUUS[0],
    hasImage: Boolean(osat.hasImage),
  };
}

// Tarkistaa ja siivoaa tilan. Hyväksyy sekä version 1 (ChatGPT-prototyyppi) että version 2.
// Palauttaa { tila, kuvat }, jossa kuvat = vanhasta versiosta löytyneet data-URL-kuvat.
function normalisoi(raaka) {
  if (!raaka || typeof raaka !== "object") throw new Error("Tiedot puuttuvat");
  if (!Array.isArray(raaka.departments) || !Array.isArray(raaka.products)) throw new Error("Osastot tai tuotteet puuttuvat");

  const kuvat = {};
  const osastoIdt = new Set();
  const departments = [];
  for (const d of raaka.departments) {
    const id = Number(d?.id);
    const name = teksti(d?.name, 80).trim();
    if (!Number.isFinite(id) || !name || osastoIdt.has(id)) continue;
    let type = d.type;
    if (!TYYPIT[type]) type = /apteekki/i.test(name) || (raaka.version !== 2 && id === 24) ? "apteekki" : "kauppa";
    osastoIdt.add(id);
    departments.push({ id, name, type });
  }
  if (!departments.length) throw new Error("Osastoja ei löytynyt");
  const oletusosasto = (departments.find((d) => d.type === "kauppa") || departments[0]).id;

  const tuoteIdt = new Set();
  const products = [];
  for (const p of raaka.products) {
    const t = uusiTuote({ ...p, id: p?.id ?? uusiId() });
    if (!t.name || tuoteIdt.has(t.id)) continue;
    if (!osastoIdt.has(t.dep)) t.dep = oletusosasto;
    if (typeof p.image === "string" && p.image.startsWith("data:image/")) {
      kuvat[t.id] = p.image;
      t.hasImage = true;
    }
    tuoteIdt.add(t.id);
    products.push(t);
  }

  const list = {};
  for (const [id, x] of Object.entries(raaka.list && typeof raaka.list === "object" ? raaka.list : {})) {
    if (!tuoteIdt.has(id) || !x) continue;
    const qty = Math.min(999, Math.max(1, Math.round(Number(x.qty)) || 1));
    list[id] = { qty, status: TILAT.includes(x.status) ? x.status : "open", note: teksti(x.note) };
  }

  const recipes = (Array.isArray(raaka.recipes) ? raaka.recipes : []).map((r) => {
    const links = {};
    if (r?.links && typeof r.links === "object") {
      for (const [rivi, pid] of Object.entries(r.links)) if (tuoteIdt.has(pid)) links[rivi] = pid;
    }
    return {
      id: String(r?.id ?? uusiId()),
      name: teksti(r?.name, 120).trim(),
      lines: (Array.isArray(r?.lines) ? r.lines : []).map((l) => teksti(l).trim()).filter(Boolean),
      links,
    };
  }).filter((r) => r.name);

  const history = (Array.isArray(raaka.history) ? raaka.history : []).slice(0, HISTORIAN_ENIMMAISMAARA).map((h) => ({
    id: String(h?.id ?? uusiId()),
    date: teksti(h?.date, 60),
    type: TYYPIT[h?.type] ? h.type : "kauppa",
    items: (Array.isArray(h?.items) ? h.items : []).map((x) => ({
      id: String(x?.id ?? ""),
      name: teksti(x?.name, 120),
      qty: Math.max(1, Math.round(Number(x?.qty)) || 1),
      note: teksti(x?.note),
    })).filter((x) => x.name),
  }));

  const settings = { storeName: teksti(raaka.settings?.storeName, 80) || "K-Citymarket Nummela" };

  return { tila: { version: 2, settings, departments, products, list, recipes, history }, kuvat };
}

async function tallennaVanhatKuvat(kuvat) {
  for (const [id, dataUrl] of Object.entries(kuvat)) {
    try {
      await Kuvat.tallenna(id, await Kuvat.dataUrlBlobiksi(dataUrl));
    } catch {
      const p = tila.products.find((x) => x.id === id);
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
  // Siirto ChatGPT-prototyypin tallennuksesta.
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
// Tila ja tallennus
// ---------------------------------------------------------------------------

let tila = alkutila();
const nakyma = {
  sivu: "koti",
  tyyppi: "kauppa", // kauppa | apteekki
  haku: "",
  avoimet: new Set(JSON.parse(sessionStorage.getItem("avoimet-osastot") || "[]")),
};

function tallenna({ piirra = true } = {}) {
  try {
    localStorage.setItem(TALLENNUSAVAIN, JSON.stringify(tila));
  } catch (e) {
    ilmoita("Tallennus epäonnistui: selaimen tila on täynnä. Vie varmuuskopio Asetuksista.", { kesto: 8000 });
  }
  if (piirra) piirra_();
}

const osasto = (id) => tila.departments.find((d) => d.id === id);
const tuote = (id) => tila.products.find((p) => p.id === id);
const osastonTyyppi = (depId) => osasto(depId)?.type || "kauppa";
const onApteekkia = () => tila.departments.some((d) => d.type === "apteekki");

function listanTuotteet(tyyppi, ehto = () => true) {
  return tila.products.filter((p) => tila.list[p.id] && osastonTyyppi(p.dep) === tyyppi && ehto(tila.list[p.id], p));
}

function jaljella(tyyppi) {
  const tyypit = tyyppi ? [tyyppi] : Object.keys(TYYPIT);
  return tyypit.reduce((s, t) => s + listanTuotteet(t, (x) => x.status !== "done").length, 0);
}

function muutaMaaraa(id, muutos) {
  const x = tila.list[id] || { qty: 0, status: "open", note: "" };
  x.qty = Math.min(999, Math.max(0, x.qty + muutos));
  x.status = "open";
  if (x.qty) tila.list[id] = x;
  else delete tila.list[id];
  tallenna();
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

function piirra_() {
  if (!onApteekkia()) nakyma.tyyppi = "kauppa";
  const sivu = SIVUT[nakyma.sivu] || SIVUT.koti;
  $("otsikko").textContent = sivu.otsikko;
  const n = jaljella();
  $("laskuri").textContent = n ? `${n} listalla` : "Lista tyhjä";
  piirraNavigaatio(n);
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
    <p class="himmea">Tiedot tallentuvat tähän laitteeseen. Puhelinten välinen synkronointi tulee myöhemmin.</p>`;
}

function hakukentta(paikka) {
  return `<input id="haku" type="search" placeholder="${paikka}" value="${esc(nakyma.haku)}" data-haku autocomplete="off">`;
}

function piirraLisaa() {
  const n = jaljella(nakyma.tyyppi);
  return `${tyyppivalinta()}
    ${hakukentta("Hae tuotetta tai reseptiä")}
    <div id="tulokset"></div>
    ${n ? `<button class="ensisijainen leveä" data-toiminto="siirry" data-sivu="kauppa">${ikoni("lista")} Ostoslistalle (${n})</button>` : ""}`;
}

function piirraPankki() {
  return `${tyyppivalinta()}
    ${hakukentta("Hae tuotetta")}
    <div class="rivi-painikkeet"><button data-toiminto="muokkaaTuotetta">${ikoni("lisaa")} Uusi tuote</button></div>
    <div id="tulokset"></div>`;
}

// Hakutulokset päivitetään erikseen, jotta hakukenttä säilyttää kohdistuksen.
function paivitaTulokset() {
  const haku = pieneksi(nakyma.haku.trim());
  const osumat = tila.products.filter((p) => osastonTyyppi(p.dep) === nakyma.tyyppi
    && (!haku || pieneksi(`${p.name} ${p.alias} ${p.brand}`).includes(haku)));

  let html = osastoittain(osumat, (tuotteet) => nakyma.sivu === "lisaa"
    ? `<div class="ruudukko">${tuotteet.map(tuoteruutu).join("")}</div>`
    : tuotteet.map(pankkirivi).join(""), { avattava: true, kaikkiAuki: Boolean(haku) });

  if (haku && nakyma.sivu === "lisaa") {
    const reseptit = tila.recipes.filter((r) => pieneksi(r.name).includes(haku));
    if (reseptit.length) {
      html += `<div class="osasto-otsikko">Reseptit</div>` + reseptit.map(reseptirivi).join("");
    }
  }
  if (!osumat.length) {
    html += `<div class="tyhja">Ei osumia.${haku ? `<br><br><button data-toiminto="muokkaaTuotetta" data-nimi="${esc(nakyma.haku.trim())}">${ikoni("lisaa")} Lisää ”${esc(nakyma.haku.trim())}” uutena tuotteena</button>` : ""}</div>`;
  }
  $("tulokset").innerHTML = html;
}

// Ryhmittelee tuotteet osastoittain kulkujärjestyksessä.
function osastoittain(tuotteet, sisalto, { avattava = false, kaikkiAuki = false } = {}) {
  return tila.departments.map((d) => {
    const osaston = tuotteet.filter((p) => p.dep === d.id);
    if (!osaston.length) return "";
    if (!avattava) return `<div class="osasto-otsikko">${esc(d.name)}</div>${sisalto(osaston)}`;
    const valittuja = osaston.filter((p) => tila.list[p.id]).length;
    const auki = kaikkiAuki || nakyma.avoimet.has(d.id);
    return `<details class="osasto" data-osasto="${d.id}" ${auki ? "open" : ""}>
      <summary>${esc(d.name)} <span class="himmea">${valittuja ? `${valittuja} valittu · ` : ""}${osaston.length}</span></summary>
      ${sisalto(osaston)}
    </details>`;
  }).join("");
}

function tuoteruutu(p) {
  const n = tila.list[p.id]?.qty || 0;
  return `<div class="tuote ${n ? "valittu" : ""}">
    <button class="nimi" data-toiminto="maara" data-id="${esc(p.id)}" data-muutos="1">${esc(p.name)}</button>
    <div class="maara">
      <button aria-label="Vähennä" data-toiminto="maara" data-id="${esc(p.id)}" data-muutos="-1">−</button>
      <b>${n}</b>
      <button aria-label="Lisää" data-toiminto="maara" data-id="${esc(p.id)}" data-muutos="1">+</button>
    </div>
  </div>`;
}

function pankkirivi(p) {
  const lisatieto = [p.brand, p.size].filter(Boolean).join(", ");
  return `<div class="rivi">
    <div class="teksti"><span>${esc(p.name)}</span>${p.hasImage ? `<span class="merkki">kuva</span>` : ""}
      ${lisatieto ? `<small>${esc(lisatieto)}</small>` : ""}</div>
    <button class="ikoni" aria-label="Muokkaa" data-toiminto="muokkaaTuotetta" data-id="${esc(p.id)}">${ikoni("muokkaa")}</button>
  </div>`;
}

function tuotteenLisatiedot(p, x) {
  return [
    [p.brand, p.size].filter(Boolean).join(", "),
    x?.note,
    p.note,
    p.rule !== KORVATTAVUUS[0] ? p.rule : "",
  ].filter(Boolean).map(esc).join(" · ");
}

function listarivi(p) {
  const x = tila.list[p.id];
  const lisa = tuotteenLisatiedot(p, x);
  return `<div class="rivi ${x.status === "done" ? "keratty" : ""} ${x.status === "missing" ? "puuttuu" : ""}">
    <input type="checkbox" aria-label="Kerätty: ${esc(p.name)}" ${x.status === "done" ? "checked" : ""} data-toiminto="kerays" data-id="${esc(p.id)}">
    <div class="teksti" data-toiminto="tuoteinfo" data-id="${esc(p.id)}">
      <span>${esc(p.name)}</span>${x.qty > 1 ? ` <b>× ${x.qty}</b>` : ""}
      ${p.rule === "Juuri tämä tuote" ? `<span class="merkki varoitus">juuri tämä</span>` : ""}
      ${lisa ? `<small>${lisa}</small>` : ""}
    </div>
    <button class="ikoni" aria-label="Tiedot" data-toiminto="tuoteinfo" data-id="${esc(p.id)}">${ikoni("info")}</button>
  </div>`;
}

function piirraKauppa() {
  const t = nakyma.tyyppi;
  const etsittavat = listanTuotteet(t, (x) => x.status === "open");
  const puuttuvat = listanTuotteet(t, (x) => x.status === "missing");
  const keratyt = listanTuotteet(t, (x) => x.status === "done");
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

  if (puuttuvat.length) {
    html += `<div class="osasto-otsikko">Ei löytynyt (${puuttuvat.length})</div>${puuttuvat.map(listarivi).join("")}`;
  }
  if (keratyt.length) {
    html += `<details class="osasto"><summary>Kerätyt <span class="himmea">${keratyt.length}</span></summary>${keratyt.map(listarivi).join("")}</details>`;
  }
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

function piirraReseptit() {
  const haku = pieneksi(nakyma.haku.trim());
  const reseptit = tila.recipes
    .filter((r) => !haku || pieneksi(`${r.name} ${r.lines.join(" ")}`).includes(haku))
    .sort((a, b) => a.name.localeCompare(b.name, "fi"));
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

function piirraAsetukset() {
  const osastorivit = (tyyppi) => tila.departments.filter((d) => d.type === tyyppi).map((d, i, a) => `
    <div class="rivi">
      <div class="teksti"><span>${esc(d.name)}</span><small>${tila.products.filter((p) => p.dep === d.id).length} tuotetta</small></div>
      <button class="ikoni" aria-label="Siirrä ylös" data-toiminto="siirraOsasto" data-id="${d.id}" data-suunta="-1" ${i === 0 ? "disabled" : ""}>${ikoni("ylos")}</button>
      <button class="ikoni" aria-label="Siirrä alas" data-toiminto="siirraOsasto" data-id="${d.id}" data-suunta="1" ${i === a.length - 1 ? "disabled" : ""}>${ikoni("alas")}</button>
      <button class="ikoni" aria-label="Muokkaa" data-toiminto="muokkaaOsastoa" data-id="${d.id}">${ikoni("muokkaa")}</button>
    </div>`).join("");

  return `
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
  const kuvia = tila.products.filter((p) => p.hasImage).length;
  let osa = `${tila.products.length} tuotetta, ${kuvia} kuvaa, ${tila.recipes.length} reseptiä.`;
  try {
    const arvio = await navigator.storage?.estimate?.();
    if (arvio?.usage != null) osa += ` Käytössä noin ${(arvio.usage / 1048576).toFixed(1)} Mt.`;
    const pysyva = await navigator.storage?.persisted?.();
    if (pysyva === false) osa += " Selain voi poistaa tiedot tilan loppuessa – vie varmuuskopio säännöllisesti.";
  } catch { /* ei tukea */ }
  kentta.textContent = osa;
}

// ---------------------------------------------------------------------------
// Dialogit ja ilmoitukset
// ---------------------------------------------------------------------------

function avaaDialogi(html) {
  const d = $("dialogi");
  d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

function suljeDialogi() {
  $("dialogi").close();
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

// --- Tuotteen tiedot ostoslistalta ---
async function naytaTuoteinfo(id) {
  const p = tuote(id);
  const x = tila.list[id];
  if (!p || !x) return;
  const kuva = p.hasImage ? await Kuvat.osoite(p.id) : null;
  avaaDialogi(`
    <h2>${esc(p.name)}</h2>
    ${kuva ? `<img class="tuotekuva" src="${esc(kuva)}" alt="">` : ""}
    ${[p.brand, p.size].some(Boolean) ? `<p>${esc([p.brand, p.size].filter(Boolean).join(", "))}</p>` : ""}
    <p><span class="merkki ${p.rule === "Juuri tämä tuote" ? "varoitus" : ""}">${esc(p.rule)}</span></p>
    ${p.note ? `<p>${esc(p.note)}</p>` : ""}
    ${onLinkki(p.url) ? `<p><a href="${esc(p.url)}" target="_blank" rel="noopener">Avaa tuotesivu</a></p>` : ""}
    <label>Määrä
      <div class="maara" style="margin:4px 0 10px">
        <button data-toiminto="infoMaara" data-muutos="-1">−</button>
        <input id="infoMaara" type="number" inputmode="numeric" min="1" max="999" value="${x.qty}" style="text-align:center;margin:0 8px">
        <button data-toiminto="infoMaara" data-muutos="1">+</button>
      </div>
    </label>
    <label>Ohje tälle kerralle<input id="infoOhje" value="${esc(x.note)}" placeholder="esim. iso pakkaus"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaInfo" data-id="${esc(id)}">Tallenna</button>
      ${x.status === "missing"
        ? `<button data-toiminto="asetaTila" data-id="${esc(id)}" data-tila="open">Etsi uudelleen</button>`
        : `<button data-toiminto="asetaTila" data-id="${esc(id)}" data-tila="missing">Ei löytynyt</button>`}
    </div>
    <div class="dialogi-alapalkki">
      <button data-toiminto="muokkaaTuotetta" data-id="${esc(id)}">${ikoni("muokkaa")} Muokkaa tuotetta</button>
      <button class="vaara" data-toiminto="poistaListalta" data-id="${esc(id)}">Poista listalta</button>
    </div>
    <div class="dialogi-alapalkki"><button data-toiminto="suljeDialogi">Sulje</button></div>`);
}

// --- Tuotteen muokkaus ---
async function muokkaaTuotetta(id, oletusnimi = "") {
  const olemassa = tuote(id);
  const oletusosasto = (tila.departments.find((d) => d.type === nakyma.tyyppi) || tila.departments[0]).id;
  const p = olemassa || uusiTuote({ name: oletusnimi, dep: oletusosasto });
  const kuva = p.hasImage ? await Kuvat.osoite(p.id) : null;
  avaaDialogi(`
    <h2>${olemassa ? "Muokkaa tuotetta" : "Uusi tuote"}</h2>
    <label>Nimi<input id="tNimi" value="${esc(p.name)}" maxlength="120"></label>
    <label>Osasto${osastovalinta("tOsasto", p.dep)}</label>
    <label>Merkki ja malli<input id="tMerkki" value="${esc(p.brand)}" placeholder="esim. Valio Eila"></label>
    <label>Pakkauskoko<input id="tKoko" value="${esc(p.size)}" placeholder="esim. 1 l"></label>
    <label>Korvattavuus<select id="tSaanto">${KORVATTAVUUS.map((s) => `<option ${p.rule === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
    <label>Pysyvä ohje<input id="tOhje" value="${esc(p.note)}"></label>
    <label>Hakusanat<input id="tHaku" value="${esc(p.alias)}" placeholder="muut nimet, välilyönnillä erotettuna"></label>
    <label>Tuotesivun linkki<input id="tLinkki" type="url" value="${esc(p.url)}" placeholder="https://"></label>
    ${kuva ? `<img class="tuotekuva" src="${esc(kuva)}" alt="">
      <div class="rivi"><input type="checkbox" id="tPoistaKuva"><div class="teksti">Poista kuva</div></div>` : ""}
    <label>${kuva ? "Vaihda kuva" : "Tuotekuva"}<input id="tKuva" type="file" accept="image/*"></label>
    <div class="dialogi-alapalkki">
      <button class="ensisijainen" data-toiminto="tallennaTuote" data-id="${esc(olemassa ? p.id : "")}">Tallenna</button>
      <button data-toiminto="suljeDialogi">Peruuta</button>
    </div>
    ${olemassa ? `<div class="dialogi-alapalkki"><button class="vaara" data-toiminto="poistaTuote" data-id="${esc(p.id)}">${ikoni("roskakori")} Poista tuote pankista</button></div>` : ""}`);
}

async function tallennaTuote(id) {
  const nimi = $("tNimi").value.trim();
  if (!nimi) { ilmoita("Anna tuotteelle nimi."); $("tNimi").focus(); return; }
  const vanha = tuote(id);
  const p = uusiTuote({
    ...(vanha || {}),
    id: vanha ? vanha.id : uusiId(),
    name: nimi,
    dep: Number($("tOsasto").value),
    brand: $("tMerkki").value.trim(),
    size: $("tKoko").value.trim(),
    rule: $("tSaanto").value,
    note: $("tOhje").value.trim(),
    alias: $("tHaku").value.trim(),
    url: $("tLinkki").value.trim(),
  });
  const tiedosto = $("tKuva").files[0];
  try {
    if (tiedosto) {
      await Kuvat.tallenna(p.id, await Kuvat.pakkaa(tiedosto));
      p.hasImage = true;
    } else if ($("tPoistaKuva")?.checked) {
      await Kuvat.poista(p.id);
      p.hasImage = false;
    }
  } catch (e) {
    ilmoita("Kuvan tallennus epäonnistui. Muut tiedot tallennettiin.");
  }
  if (vanha) Object.assign(vanha, p);
  else tila.products.push(p);
  suljeDialogi();
  tallenna();
  ilmoita(vanha ? "Tuote tallennettu." : `${p.name} lisätty tuotepankkiin.`);
}

async function poistaTuote(id) {
  const p = tuote(id);
  if (!p || !confirm(`Poistetaanko ${p.name} tuotepankista?`)) return;
  tila.products = tila.products.filter((x) => x.id !== id);
  delete tila.list[id];
  for (const r of tila.recipes) for (const [rivi, pid] of Object.entries(r.links)) if (pid === id) delete r.links[rivi];
  if (p.hasImage) await Kuvat.poista(id).catch(() => {});
  suljeDialogi();
  tallenna();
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
      const osuu = runko.length >= 4
        ? kokoRivi.includes(runko)
        : sanat.includes(runko);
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
      const tuotteet = tila.products.filter((p) => p.dep === d.id);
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
      const p = uusiTuote(v.uusi);
      tila.products.push(p);
      pid = p.id;
    }
    r.links[v.rivi] = pid; // muistetaan valinta seuraavaa kertaa varten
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
function historiaListalle(id) {
  const h = tila.history.find((x) => x.id === id);
  if (!h) return;
  avaaDialogi(`
    <h2>Lisää listalle</h2>
    <p class="himmea">${esc(paivays(h.date))}</p>
    <div class="rivi-painikkeet"><button data-toiminto="valitseKaikki">Valitse kaikki</button></div>
    ${h.items.map((x, i) => {
      const olemassa = tuote(x.id) || tila.products.find((p) => p.name === x.name);
      return `<div class="rivi">
        <input type="checkbox" id="hValitse${i}" data-valinta ${olemassa ? "" : "disabled"}>
        <label for="hValitse${i}" class="teksti" style="font-size:16px;color:inherit">${esc(x.name)}${x.qty > 1 ? ` × ${x.qty}` : ""}
          ${olemassa ? (tila.list[olemassa.id] && tila.list[olemassa.id].status !== "done" ? `<small>Jo listalla</small>` : "") : `<small>Tuote poistettu pankista</small>`}</label>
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
    const p = tuote(x.id) || tila.products.find((q) => q.name === x.name);
    if (!p) return;
    const nykyinen = tila.list[p.id];
    if (nykyinen && nykyinen.status !== "done") return;
    tila.list[p.id] = { qty: x.qty, status: "open", note: "" };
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
  if (d && $("oKohde")) {
    const oma = $("oKohde").querySelector(`option[value="${d.id}"]`);
    if (oma) oma.remove();
  }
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
    tila.departments.push({ id: Math.max(-1, ...tila.departments.map((x) => x.id)) + 1, name: nimi, type: tyyppi });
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
  const j = samat.indexOf(d) + suunta;
  if (j < 0 || j >= samat.length) return;
  const a = tila.departments.indexOf(d);
  const b = tila.departments.indexOf(samat[j]);
  [tila.departments[a], tila.departments[b]] = [tila.departments[b], tila.departments[a]];
  tallenna();
}

// --- Jakaminen ---
async function jaaLista() {
  const t = nakyma.tyyppi;
  const otsikko = t === "apteekki" ? "Apteekki" : `Kauppalista – ${tila.settings.storeName}`;
  const osat = tila.departments.filter((d) => d.type === t).map((d) => {
    const tuotteet = tila.products.filter((p) => p.dep === d.id && tila.list[p.id] && tila.list[p.id].status !== "done");
    if (!tuotteet.length) return "";
    return `${d.name}\n` + tuotteet.map((p) => {
      const x = tila.list[p.id];
      const lisa = [
        [p.brand, p.size].filter(Boolean).join(", "),
        x.note,
        p.note,
        p.rule !== KORVATTAVUUS[0] ? p.rule.toLowerCase() : "",
        x.status === "missing" ? "ei löytynyt viimeksi" : "",
      ].filter(Boolean).join("; ");
      return `- ${p.name}${x.qty > 1 ? ` × ${x.qty}` : ""}${lisa ? ` (${lisa})` : ""}${onLinkki(p.url) ? ` ${p.url}` : ""}`;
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
  const keratyt = listanTuotteet(t, (x) => x.status === "done");
  if (!keratyt.length) return;
  if (!confirm(`Siirretäänkö ${keratyt.length} kerättyä tuotetta historiaan?`)) return;
  tila.history.unshift({
    id: uusiId(),
    date: new Date().toISOString(),
    type: t,
    items: keratyt.map((p) => ({ id: p.id, name: p.name, qty: tila.list[p.id].qty, note: tila.list[p.id].note })),
  });
  tila.history = tila.history.slice(0, HISTORIAN_ENIMMAISMAARA);
  keratyt.forEach((p) => delete tila.list[p.id]);
  // Löytymättömät palaavat etsittäviksi seuraavaa kertaa varten.
  listanTuotteet(t, (x) => x.status === "missing").forEach((p) => { tila.list[p.id].status = "open"; });
  tallenna();
  ilmoita("Kauppareissu tallennettu historiaan.");
}

// --- Varmuuskopio ---
async function vieVarmuuskopio() {
  ilmoita("Valmistellaan varmuuskopiota…", { kesto: 0 });
  const kuvat = {};
  for (const p of tila.products.filter((x) => x.hasImage)) {
    try {
      const blob = await Kuvat.hae(p.id);
      if (blob) kuvat[p.id] = await Kuvat.blobDataUrliksi(blob);
    } catch { /* ohitetaan puuttuva kuva */ }
  }
  const sisalto = { sovellus: "kauppalista", versio: 2, viety: new Date().toISOString(), tila, kuvat };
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
      tulos = normalisoi(data); // ChatGPT-prototyypin varmuuskopio
    }
  } catch (e) {
    ilmoita(`Virheellinen varmuuskopio: ${e.message}`, { kesto: 6000 });
    return;
  }
  const t = tulos.tila;
  if (!confirm(`Korvataanko nykyiset tiedot varmuuskopiolla?\n\n${t.products.length} tuotetta, ${t.recipes.length} reseptiä, ${t.history.length} historiamerkintää.`)) return;

  await Kuvat.tyhjenna().catch(() => {});
  tila = t;
  const kaikkiKuvat = { ...tulos.kuvat, ...kuvat };
  const tunnetut = new Set(tila.products.map((p) => p.id));
  tila.products.forEach((p) => { p.hasImage = false; });
  let epaonnistui = 0;
  for (const [id, dataUrl] of Object.entries(kaikkiKuvat)) {
    if (!tunnetut.has(id)) continue;
    try {
      await Kuvat.tallenna(id, await Kuvat.dataUrlBlobiksi(dataUrl));
      tuote(id).hasImage = true;
    } catch { epaonnistui++; }
  }
  tallenna();
  ilmoita(`Varmuuskopio palautettu.${epaonnistui ? ` ${epaonnistui} kuvaa ohitettiin.` : ""}`);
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
  maara: ({ id, muutos }) => muutaMaaraa(id, Number(muutos)),
  kerays: ({ id }, el) => {
    tila.list[id].status = el.checked ? "done" : "open";
    tallenna();
  },
  tuoteinfo: ({ id }) => naytaTuoteinfo(id),
  infoMaara: ({ muutos }) => {
    const kentta = $("infoMaara");
    kentta.value = Math.min(999, Math.max(1, (Number(kentta.value) || 1) + Number(muutos)));
  },
  tallennaInfo: ({ id }) => {
    const x = tila.list[id];
    x.qty = Math.min(999, Math.max(1, Math.round(Number($("infoMaara").value)) || 1));
    x.note = $("infoOhje").value.trim();
    suljeDialogi();
    tallenna();
  },
  asetaTila: ({ id, tila: uusi }) => {
    tila.list[id].status = uusi;
    suljeDialogi();
    tallenna();
  },
  poistaListalta: ({ id }) => {
    const vanha = tila.list[id];
    delete tila.list[id];
    suljeDialogi();
    tallenna();
    ilmoita(`${tuote(id)?.name} poistettu listalta.`, {
      painike: { teksti: "Kumoa", toiminto: () => { tila.list[id] = vanha; tallenna(); } },
    });
  },
  muokkaaTuotetta: ({ id, nimi }) => muokkaaTuotetta(id, nimi),
  tallennaTuote: ({ id }) => tallennaTuote(id),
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
  suljeDialogi: () => suljeDialogi(),
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-toiminto]");
  if (!el || el.disabled) return;
  const f = TOIMINNOT[el.dataset.toiminto];
  if (f) f(el.dataset, el, e);
});

document.addEventListener("input", (e) => {
  if (e.target.matches("[data-haku]")) {
    nakyma.haku = e.target.value;
    paivitaTulokset();
  } else if (e.target.matches("[data-reseptihaku]")) {
    nakyma.haku = e.target.value;
    const haku = pieneksi(nakyma.haku.trim());
    const osumat = tila.recipes.filter((r) => !haku || pieneksi(`${r.name} ${r.lines.join(" ")}`).includes(haku))
      .sort((a, b) => a.name.localeCompare(b.name, "fi"));
    $("reseptilista").innerHTML = osumat.map(reseptirivi).join("") || `<div class="tyhja">Ei osumia.</div>`;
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
    // Tarkistetaan päivitykset, kun sovellus palaa näkyviin.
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
  piirra_();
  navigator.storage?.persist?.().catch(() => {});
  rekisteroiServiceWorker();
})();

