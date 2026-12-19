# Muutosloki

## 1.1.0 – 19.12.2026 (vaihe 1: siistiminen ja korjaukset)

### Rakenne
- Koodi kirjoitettu uudelleen luettavaksi ja jaettu tiedostoihin: `index.html`, `styles.css`, `app.js`, `kuvat.js`, `tuotepankki.js`, `sw.js`.
- Lähtötuotepankki omassa tiedostossaan (`tuotepankki.js`), muodostettu suoraan TUOTEPAANKKI.jsonista.
- Painikkeet käsitellään keskitetysti; tuotenimet eivät enää päädy JavaScript-koodiin HTML:n sisällä.

### Korjatut viat
- Kuvat pienennetään (enintään 1000 px, JPEG) ja tallennetaan IndexedDB:hen. Ne eivät enää täytä localStoragea.
- Reseptin uudelle ainesosalle on valittava osasto. Aiemmin se meni osastolle 0 (Kosmetiikka ja hygienia).
- Apteekki on osaston ominaisuus (asiointipaikka: ruokakauppa / apteekki), eikä se enää ole sidottu kiinteään numeroon 24.
- Service worker: versioitu välimuisti, vanhat välimuistit poistetaan, ja sovellus ilmoittaa ”Uusi versio saatavilla – Päivitä”.
- Varmuuskopion palautuksen tarkistus on vahvempi: virheelliset tai puuttuvat kentät siivotaan, ja orvot tuotteet siirretään olemassa olevalle osastolle.

### Uutta
- Osaston poisto, jossa osaston tuotteet siirretään valitulle osastolle.
- Reseptin muokkaus ja poisto. Reseptiriville ehdotetaan tuotetta nimen perusteella ja aiempi valinta muistetaan. Ainesosat ovat silti joka kerta aluksi valitsematta.
- Historian ostoksia voi valita uudelleen listalle.
- WhatsApp- ja jakoteksti sisältää myös tilapäisen ohjeen, pysyvän ohjeen, korvattavuuden, merkin ja koon.
- ”Ei löytynyt” -tuotteet näkyvät omana ryhmänään ja palaavat etsittäviksi, kun kauppareissu päätetään.
- Tuotepankin osastot ovat oletuksena kiinni, ja auki/kiinni-tila säilyy. Haku avaa osumat.
- Haulla, jolla ei löydy mitään, voi lisätä uuden tuotteen suoraan.
- Viivakuvakkeet, alanavigaatio peukalon ulottuvilla, Kumoa-toiminto listalta poistolle.
- Kaupan nimen voi muuttaa asetuksissa, ja asetuksissa näkyy tallennustilan tilanne.
- PNG-kuvakkeet (myös iPhone ja Android maskable) parantavat asennettavuutta.
- ChatGPT-version tiedot siirtyvät automaattisesti, jos sitä on käytetty samassa selaimessa ja samassa osoitteessa.

### Testattu
Chromium-selaimella puhelinkoossa: tuotteiden valinta ja määrät, haku, apteekki, keräily, ei löytynyt, kauppareissun päättäminen, historiasta uudelleenlisäys, resepti (valitsemattomat oletukset, uusi tuote vaatii osaston), tuotekuva, varmuuskopion vienti ja palautus kuvineen, osaston poisto, vanhan version tietojen siirto, offline-käynnistys ja päivitysilmoitus. Oikeilla puhelimilla (Android/iPhone) ei vielä testattu.
