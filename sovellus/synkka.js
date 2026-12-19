// Yhteinen lista: synkronointi Supabasen kautta.
//
// Periaate:
// - Sovellus toimii aina ensin paikallisesti (myös ilman verkkoa).
// - Jokainen osasto, tuote, listarivi, resepti, historiamerkintä ja asetukset on oma "kohde".
// - Tallennettaessa verrataan kohteita edelliseen tilaan; muuttuneet menevät lähtevien jonoon
//   ja lähetetään palvelimelle heti kun verkko on saatavilla.
// - Toisen käyttäjän muutokset tulevat reaaliajassa (Realtime) ja varmuudeksi aina kun sovellus
//   avataan tai verkko palaa.
// - Jos samaa kohdetta muutetaan yhtä aikaa, viimeisin tallennus jää voimaan.

const Synkka = (() => {
  const AVAIN = "kauppalista-synkka";
  const KUVAVERSIOT = "kauppalista-kuvaversiot";

  let tausta = null;     // palvelinyhteys (Supabase tai testitausta)
  let sovellus = null;   // sovelluksen rajapinta, ks. alusta()
  let tila = lataa();
  let lahetysAjastin = null;
  let kaynnissa = false;
  let tilanne = "pois"; // pois | ei-kirjautunut | yhdistetty | offline | virhe | synkronoi
  let virheviesti = "";

  function lataa() {
    try {
      const t = JSON.parse(localStorage.getItem(AVAIN));
      if (t && typeof t === "object") return { kuvajono: [], otos: {}, lahtevat: {}, ...t };
    } catch { /* alustetaan */ }
    return { kotitalous: null, kayttaja: null, kursori: null, otos: {}, lahtevat: {}, kuvajono: [], kaytossa: false };
  }

  function tallennaSisainen() {
    try { localStorage.setItem(AVAIN, JSON.stringify(tila)); } catch { /* tila täynnä */ }
  }

  function kuvaversiot() {
    try { return JSON.parse(localStorage.getItem(KUVAVERSIOT)) || {}; } catch { return {}; }
  }
  function asetaKuvaversio(avain, versio) {
    const v = kuvaversiot();
    if (versio) v[avain] = versio; else delete v[avain];
    localStorage.setItem(KUVAVERSIOT, JSON.stringify(v));
  }

  function asetaTilanne(uusi, viesti = "") {
    tilanne = uusi;
    virheviesti = viesti;
    sovellus?.tilanneMuuttui?.(tilanne, virheviesti);
  }

  const kohdeAvain = (laji, tunnus) => `${laji}|${tunnus}`;

  // JSON avaimet aakkosjärjestyksessä: palvelin (jsonb) voi palauttaa avaimet eri järjestyksessä.
  function vakaa(arvo) {
    if (arvo === null || typeof arvo !== "object") return JSON.stringify(arvo);
    if (Array.isArray(arvo)) return `[${arvo.map(vakaa).join(",")}]`;
    return `{${Object.keys(arvo).sort().filter((k) => arvo[k] !== undefined).map((k) => `${JSON.stringify(k)}:${vakaa(arvo[k])}`).join(",")}}`;
  }

  // --- Muutosten kirjaus ---------------------------------------------------

  // Vertaa sovelluksen nykyisiä kohteita edelliseen otokseen ja lisää muutokset lähteviin.
  function kirjaaMuutokset() {
    if (!tila.kaytossa) return;
    const nykyiset = sovellus.kohteet(); // Map kohdeAvain -> { laji, tunnus, data }
    let muutoksia = 0;
    for (const [k, kohde] of nykyiset) {
      const json = vakaa(kohde.data);
      if (tila.otos[k] !== json) {
        tila.otos[k] = json;
        tila.lahtevat[k] = { laji: kohde.laji, tunnus: kohde.tunnus, data: kohde.data };
        muutoksia++;
      }
    }
    for (const k of Object.keys(tila.otos)) {
      if (!nykyiset.has(k)) {
        const [laji, ...osat] = k.split("|");
        delete tila.otos[k];
        tila.lahtevat[k] = { laji, tunnus: osat.join("|"), data: null };
        muutoksia++;
      }
    }
    if (muutoksia) {
      tallennaSisainen();
      ajastaLahetys();
    }
  }

  function kirjaaKuva(avain, versio) {
    asetaKuvaversio(avain, versio);
    if (!tila.kaytossa) return;
    if (!tila.kuvajono.includes(avain)) tila.kuvajono.push(avain);
    tallennaSisainen();
    ajastaLahetys();
  }

  function ajastaLahetys() {
    clearTimeout(lahetysAjastin);
    lahetysAjastin = setTimeout(() => synkronoi().catch(() => {}), 400);
  }

  // --- Lähetys ja haku -----------------------------------------------------

  async function laheta() {
    const avaimet = Object.keys(tila.lahtevat);
    for (let i = 0; i < avaimet.length; i += 200) {
      const era = avaimet.slice(i, i + 200);
      const rivit = era.map((k) => {
        const m = tila.lahtevat[k];
        return { laji: m.laji, tunnus: m.tunnus, data: m.data, poistettu: m.data === null };
      });
      await tausta.laheta(tila.kotitalous, rivit);
      for (const k of era) {
        // Poistetaan jonosta vain, jos kohdetta ei muutettu lähetyksen aikana.
        const lahetetty = rivit.find((r) => kohdeAvain(r.laji, r.tunnus) === k);
        if (tila.lahtevat[k] && vakaa(tila.lahtevat[k].data) === vakaa(lahetetty.data)) delete tila.lahtevat[k];
      }
      tallennaSisainen();
    }
    while (tila.kuvajono.length) {
      const avain = tila.kuvajono[0];
      const blob = await Kuvat.hae(avain).catch(() => null);
      if (blob) await tausta.lahetaKuva(`${tila.kotitalous}/${polku(avain)}`, blob);
      tila.kuvajono.shift();
      tallennaSisainen();
    }
  }

  // Hakee palvelimelta rivit annetusta ajankohdasta alkaen (null = kaikki).
  async function haeRivit(alkaen) {
    const kaikki = [];
    for (;;) {
      const rivit = await tausta.hae(tila.kotitalous, alkaen);
      kaikki.push(...rivit);
      if (rivit.length < 1000) break;
      const viimeisin = rivit[rivit.length - 1].muutettu;
      if (viimeisin === alkaen) break;
      alkaen = viimeisin;
    }
    return kaikki;
  }

  // Aikaleimat verrataan aikoina (palvelin ja Realtime voivat muotoilla ne eri tavoin).
  const myohempi = (a, b) => !b || Date.parse(a) > Date.parse(b);

  function paivitaKursori(rivit) {
    for (const r of rivit) if (r.muutettu && myohempi(r.muutettu, tila.kursori)) tila.kursori = r.muutettu;
  }

  async function hae() {
    // Pieni limitys kursoriin, jotta samanaikaisesti tallentuneet rivit eivät jää välistä.
    const alkaen = tila.kursori ? new Date(new Date(tila.kursori).getTime() - 10000).toISOString() : null;
    const rivit = await haeRivit(alkaen);
    const muutettu = rivit.length ? sovellaRivit(rivit) : false;
    paivitaKursori(rivit);
    tallennaSisainen();
    return muutettu;
  }

  // Sovittaa palvelimelta tulleet rivit sovelluksen tilaan. Palauttaa true, jos jotain muuttui.
  function sovellaRivit(rivit) {
    const sovellettavat = [];
    for (const r of rivit) {
      const k = kohdeAvain(r.laji, r.tunnus);
      if (tila.lahtevat[k]) continue; // oma lähettämätön muutos voittaa, se lähtee pian
      const data = r.poistettu ? null : r.data;
      const json = data === null ? undefined : vakaa(data);
      if (tila.otos[k] === json) continue;
      sovellettavat.push({ laji: r.laji, tunnus: r.tunnus, data });
    }
    if (!sovellettavat.length) return false;
    sovellus.sovella(sovellettavat);
    // Otos päivitetään sovelluksen omasta (siivotusta) muodosta, ettei muutos kaiu takaisin.
    const nykyiset = sovellus.kohteet();
    for (const s of sovellettavat) {
      const k = kohdeAvain(s.laji, s.tunnus);
      const kohde = nykyiset.get(k);
      if (kohde) tila.otos[k] = vakaa(kohde.data);
      else delete tila.otos[k];
    }
    tallennaSisainen();
    return true;
  }

  async function synkronoi() {
    if (!tila.kaytossa || !tausta || !tila.kotitalous || kaynnissa) return;
    if (!navigator.onLine) { asetaTilanne("offline"); return; }
    kaynnissa = true;
    try {
      await laheta();
      const muutettu = await hae();
      if (muutettu) sovellus.muuttunutEtana();
      asetaTilanne(Object.keys(tila.lahtevat).length ? "synkronoi" : "yhdistetty");
    } catch (e) {
      console.warn("Synkronointi epäonnistui", e);
      asetaTilanne(navigator.onLine ? "virhe" : "offline", e?.message || String(e));
    } finally {
      kaynnissa = false;
    }
    if (Object.keys(tila.lahtevat).length && navigator.onLine && tilanne !== "virhe") ajastaLahetys();
  }

  // --- Kuvat ---------------------------------------------------------------

  const polku = (avain) => `${avain.replace(/[^a-zA-Z0-9_-]/g, "_")}.jpg`;

  // Hakee palvelimelta kuvan, jos paikallinen puuttuu tai on vanha.
  async function varmistaKuva(avain, versio) {
    if (!versio || kuvaversiot()[avain] === versio) return;
    if (!tila.kaytossa || !tausta || !tila.kotitalous || !navigator.onLine) return;
    try {
      const blob = await tausta.haeKuva(`${tila.kotitalous}/${polku(avain)}`);
      if (blob) {
        await Kuvat.tallenna(avain, blob);
        asetaKuvaversio(avain, versio);
      }
    } catch (e) {
      console.warn("Kuvan haku epäonnistui", avain, e);
    }
  }

  // --- Kirjautuminen ja käyttöönotto -----------------------------------------

  async function kirjaudu(sahkoposti, salasana) {
    const kayttaja = await tausta.kirjaudu(sahkoposti, salasana);
    const kotitalous = await tausta.kotitalous();
    if (!kotitalous) {
      await tausta.kirjauduUlos();
      throw new Error("Tunnusta ei ole liitetty kotitalouteen. Tarkista Supabase-ohjeen vaihe 6.");
    }
    const palvelimella = await tausta.laske(kotitalous);
    return { kayttaja, kotitalous, palvelimella };
  }

  // Ottaa yhteisen listan käyttöön tällä laitteella.
  // tapa = "laheta": tämän laitteen tiedot ladataan palvelimelle (ensimmäinen laite)
  // tapa = "hae":    tämän laitteen tiedot korvataan palvelimen tiedoilla
  async function otaKayttoon({ kayttaja, kotitalous }, tapa) {
    const uusi = { kotitalous, kayttaja, kursori: null, otos: {}, lahtevat: {}, kuvajono: [], kaytossa: true };
    if (tapa === "hae") {
      // Haetaan ensin kaikki; paikallisia tietoja ei tyhjennetä, jos haku epäonnistuu.
      const edellinen = tila;
      tila = uusi;
      let rivit;
      try {
        rivit = await haeRivit(null);
      } catch (e) {
        tila = edellinen;
        throw e;
      }
      sovellus.tyhjenna();
      sovellaRivit(rivit);
      paivitaKursori(rivit);
      tallennaSisainen();
    } else {
      tila = uusi;
      kirjaaMuutokset(); // tyhjä otos -> kaikki kohteet lähteviin
      tila.kuvajono = Object.keys(kuvaversiot());
      tallennaSisainen();
    }
    tilaa();
    await synkronoi();
  }

  // Uudelleenkirjautuminen samaan kotitalouteen: tiedot säilyvät, synkronointi jatkuu.
  async function jatka() {
    tilaa();
    await synkronoi();
  }

  async function kirjauduUlos() {
    try { await tausta?.kirjauduUlos(); } catch { /* ei verkkoa */ }
    tila = { kotitalous: null, kayttaja: null, kursori: null, otos: {}, lahtevat: {}, kuvajono: [], kaytossa: false };
    tallennaSisainen();
    asetaTilanne("ei-kirjautunut");
  }

  function tilaa() {
    tausta.tilaa(tila.kotitalous, (rivi) => {
      if (sovellaRivit([rivi])) {
        paivitaKursori([rivi]);
        tallennaSisainen();
        sovellus.muuttunutEtana();
      }
    }, (yhdistetty) => {
      if (yhdistetty) synkronoi();
    });
  }

  // --- Alustus -------------------------------------------------------------

  async function alusta(rajapinta, taustaTehdas) {
    sovellus = rajapinta;
    tausta = taustaTehdas ? taustaTehdas() : null;
    if (!tausta) { asetaTilanne("pois"); return; }
    window.addEventListener("online", () => synkronoi());
    window.addEventListener("offline", () => { if (tila.kaytossa) asetaTilanne("offline"); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") synkronoi();
    });
    if (!tila.kaytossa) { asetaTilanne("ei-kirjautunut"); return; }
    const istunto = await tausta.istunto().catch(() => null);
    if (!istunto && navigator.onLine) {
      // Istunto vanhentunut: paikalliset tiedot säilyvät, synkronointi odottaa kirjautumista.
      asetaTilanne("virhe", "Kirjaudu uudelleen asetuksista.");
      return;
    }
    tilaa();
    synkronoi();
  }

  return {
    alusta,
    kirjaudu,
    otaKayttoon,
    jatka,
    kirjauduUlos,
    get kotitalous() { return tila.kotitalous; },
    kirjaaMuutokset,
    kirjaaKuva,
    varmistaKuva,
    synkronoi,
    get kaytossa() { return tila.kaytossa; },
    get kayttaja() { return tila.kayttaja; },
    get tilanne() { return tilanne; },
    get virhe() { return virheviesti; },
    get lahtevia() { return Object.keys(tila.lahtevat).length; },
    get saatavilla() { return Boolean(tausta); },
  };
})();

// Supabase-tausta. Asetukset tulevat tiedostosta config.js.
function luoSupabaseTausta() {
  if (typeof PALVELIN === "undefined" || !PALVELIN.url || !PALVELIN.avain || typeof supabase === "undefined") return null;
  const sb = supabase.createClient(PALVELIN.url, PALVELIN.avain, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: "kauppalista-kirjautuminen" },
  });
  let kanava = null;
  const tarkista = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  return {
    async kirjaudu(sahkoposti, salasana) {
      const { data, error } = await sb.auth.signInWithPassword({ email: sahkoposti, password: salasana });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "Väärä sähköposti tai salasana." : error.message);
      return data.user.email;
    },
    async kirjauduUlos() {
      if (kanava) { await sb.removeChannel(kanava); kanava = null; }
      await sb.auth.signOut();
    },
    async istunto() {
      const { data } = await sb.auth.getSession();
      return data.session ? { sahkoposti: data.session.user.email } : null;
    },
    async kotitalous() {
      const rivit = tarkista(await sb.from("jasenet").select("kotitalous_id").limit(1));
      return rivit[0]?.kotitalous_id || null;
    },
    async laske(kotitalous) {
      const { count, error } = await sb.from("kohteet").select("tunnus", { count: "exact", head: true }).eq("kotitalous_id", kotitalous);
      if (error) throw new Error(error.message);
      return count || 0;
    },
    async hae(kotitalous, alkaen) {
      let kysely = sb.from("kohteet").select("laji,tunnus,data,poistettu,muutettu").eq("kotitalous_id", kotitalous);
      if (alkaen) kysely = kysely.gte("muutettu", alkaen);
      return tarkista(await kysely.order("muutettu", { ascending: true }).limit(1000));
    },
    async laheta(kotitalous, rivit) {
      const { error } = await sb.from("kohteet").upsert(
        rivit.map((r) => ({ ...r, kotitalous_id: kotitalous })),
        { onConflict: "kotitalous_id,laji,tunnus" },
      );
      if (error) throw new Error(error.message);
    },
    tilaa(kotitalous, kunRivi, kunYhteys) {
      if (kanava) sb.removeChannel(kanava);
      kanava = sb.channel(`kotitalous-${kotitalous}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "kohteet", filter: `kotitalous_id=eq.${kotitalous}` },
          (p) => { if (p.new && p.new.laji) kunRivi(p.new); })
        .subscribe((status) => kunYhteys(status === "SUBSCRIBED"));
    },
    async lahetaKuva(polku, blob) {
      const { error } = await sb.storage.from("kuvat").upload(polku, blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw new Error(error.message);
    },
    async haeKuva(polku) {
      const { data, error } = await sb.storage.from("kuvat").download(polku);
      if (error) return null;
      return data;
    },
  };
}
