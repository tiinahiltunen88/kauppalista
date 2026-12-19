// Tuotekuvien tallennus IndexedDB:hen.
// Kuvat pienennetään ja pakataan ennen tallennusta, jotta puhelimen tila ei täyty.
// localStorageen ei tallenneta kuvia (sen tila on vain noin 5 Mt).

const Kuvat = (() => {
  const KANTA = "kauppalista";
  const VARASTO = "kuvat";
  const MAKSIMI_SIVU = 1000; // px
  const LAATU = 0.8;
  const osoitteet = new Map(); // tuote-id -> objectURL

  let kantaLupaus = null;
  function kanta() {
    if (!kantaLupaus) {
      kantaLupaus = new Promise((resolve, reject) => {
        const pyynto = indexedDB.open(KANTA, 1);
        pyynto.onupgradeneeded = () => pyynto.result.createObjectStore(VARASTO);
        pyynto.onsuccess = () => resolve(pyynto.result);
        pyynto.onerror = () => reject(pyynto.error);
      });
    }
    return kantaLupaus;
  }

  async function toiminto(tila, tyo) {
    const db = await kanta();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VARASTO, tila);
      const tulos = tyo(tx.objectStore(VARASTO));
      tx.oncomplete = () => resolve(tulos && "result" in tulos ? tulos.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  // Pienentää kuvan ja palauttaa JPEG-blobin.
  async function pakkaa(tiedosto) {
    const kuva = await new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(tiedosto);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Kuvaa ei voitu lukea")); };
      img.src = url;
    });
    const suhde = Math.min(1, MAKSIMI_SIVU / Math.max(kuva.naturalWidth, kuva.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(kuva.naturalWidth * suhde);
    canvas.height = Math.round(kuva.naturalHeight * suhde);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(kuva, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", LAATU));
  }

  async function tallenna(id, blob) {
    await toiminto("readwrite", (s) => s.put(blob, id));
    vapauta(id);
  }

  async function hae(id) {
    return toiminto("readonly", (s) => s.get(id));
  }

  async function poista(id) {
    await toiminto("readwrite", (s) => s.delete(id));
    vapauta(id);
  }

  async function tyhjenna() {
    await toiminto("readwrite", (s) => s.clear());
    for (const id of [...osoitteet.keys()]) vapauta(id);
  }

  async function kaikkiAvaimet() {
    return (await toiminto("readonly", (s) => s.getAllKeys())) || [];
  }

  // Palauttaa näytettävän osoitteen tai null.
  async function osoite(id) {
    if (osoitteet.has(id)) return osoitteet.get(id);
    const blob = await hae(id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    osoitteet.set(id, url);
    return url;
  }

  function vapauta(id) {
    if (osoitteet.has(id)) {
      URL.revokeObjectURL(osoitteet.get(id));
      osoitteet.delete(id);
    }
  }

  function blobDataUrliksi(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }

  async function dataUrlBlobiksi(dataUrl) {
    if (typeof dataUrl !== "string" || !/^data:image\/(jpeg|png|webp|gif);base64,/.test(dataUrl)) {
      throw new Error("Virheellinen kuva");
    }
    return (await fetch(dataUrl)).blob();
  }

  return { pakkaa, tallenna, hae, poista, tyhjenna, kaikkiAvaimet, osoite, blobDataUrliksi, dataUrlBlobiksi };
})();
