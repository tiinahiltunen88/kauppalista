# Kauppalista – määrittely ja jatkokehitys

## Tavoite
Kahden aikuisen yhteinen suomenkielinen, puhelimeen asennettava PWA. Oma lähdekoodi, ei pakollisia kuukausimaksuja; maksuttomien ulkoisten palveluiden jatkuvuutta ei voida taata. Nopea arkikäyttö, tarkat tuotetiedot tarvittaessa, ei pakollista kotivaraston ylläpitoa.

## Käyttöliittymä
Salvianvihreä #557B65, tumma vihreä #284637, vaalea vihreä #E1E9DD, tausta #F5F5EF, kortit #FFFFFF. Pyöristetyt kortit, suuret tuotepainikkeet, näkyvät reunalliset plus- ja miinuspainikkeet, yhtenäiset viivakuvakkeet. Yhden käden käyttö. Etusivu: lähde kauppaan, lisää ostoksia, reseptit, tuotepankki, apteekki, historia ja asetukset. Haku tuotteisiin ja resepteihin. Suunnittelu- ja keräilytilat erillään.

## Tuotepankki ja kauppareitti
24 osastoa todellisessa kulkujärjestyksessä, apteekki erillinen. Tuotteen fyysinen sijainti ratkaisee. Osastot ja tuotteet muokattavissa, muutokset säilyvät. Tuotteita voi lisätä ja poistaa. Arkikieliset nimet ja laajat hakusanat. Ei turhia pakkauskoko- tai merkkiduplikaatteja, mutta tarpeelliset erot säilytetään. Vadelmat = tuoreet, Pakastevatut = pakastetut. Inkivääri tuoreena hedelmäosastolla, sushi sen lopussa. Skagen, katkaravut ja koirille ostettavat tuoreet naudan ydinluut lihaosastolla. Tortillaletut valmisruokien vieressä. Punainen maito erikseen riisipuuroa varten. Kukat ja satunnaiset vaateostokset eivät kuulu pysyvään pankkiin. Askartelutarvikkeiden sijainti avoin. Osa muista osastosijainneista alustavia.

## Ostokset
Valitse tuotteita painikkeilla ja muuta määrää. Kauppatilassa vain aktiiviset osastot, kerätyt pois aktiivinäkymästä. Tuotetta ei löytynyt -tila, tilapäiset ohjeet, historia ja aiempien ostosten uudelleenkäyttö. WhatsApp-tekstijako ja myöhemmin yhteisen listan linkki. Molemmilla samat käyttöoikeudet.

## Tuotetiedot
Valinnainen tarkka merkki, malli, maku, pakkauskoko, kuva, tuotesivulinkki, pysyvä ohje ja hakusanat. Korvattavuus: juuri tämä / mieluiten tämä / vapaa valinta. Tiedot avautuvat infopainikkeella, eivät kuormita listaa. Tarkkoja malleja ei päätellä epäselvistä kuittiriveistä. Kuvan voi ottaa itse; myöhemmin verkkohaku, linkin hyödyntäminen ja viivakoodihaku, mikäli tietolähde ja käyttöehdot sallivat. Ei oletusta kaikkien kuvien saatavuudesta tai käyttöoikeudesta.

## Reseptit
Tallenna koko resepti nimellä, ainesosat määrineen ja haluttaessa alkuperäinen kuva. Tekstisyöttö tai kuva kirjoitetusta reseptistä (ei ruoan tunnistamista). Tesseract.js suomenkieliseen OCR:ään, käyttäjän tarkistus ennen tallennusta. Haku esimerkiksi porkkanakakku. Jokaisella avauskerralla kaikki ainesosat aluksi valitsematta. Vain erikseen valitut ainesosat lisätään vahvistuspainikkeella. Alkuperäinen resepti ei muutu. Määrien muokkaus ja yhteensopivien yksiköiden yhdistely; grammoja ja desilitroja ei yhdistetä ilman luotettavaa muunnosta. Vadelmat oletuksena tuoreita, pakasteet erikseen.

## Nykyinen versio (1.1)
Lähdekoodi on luettava ja jaettu tiedostoihin. Tiedot tallentuvat paikallisesti: localStorageen tekstitiedot ja IndexedDB:hen pakatut kuvat. Toiminnot: lähtötuotepankki, osastojen järjestys, nimeäminen, lisäys ja poisto sekä asiointipaikka (ruokakauppa/apteekki); tuotteiden CRUD; määrävalinnat; keräily ja Ei löytynyt; tuotetiedot ja oma kuva; tekstireseptit muokkauksineen, tuote-ehdotukset ja pakollinen osasto uudelle ainesosalle; historia ja sen uudelleenkäyttö; haku; WhatsApp-jako ohjeineen ja korvattavuuksineen; varmuuskopio kuvineen; PWA, offline-tila ja päivitysilmoitus. Testattu Chromium-selaimella, ei vielä oikeilla puhelimilla. Muutokset on kirjattu tiedostoon MUUTOSLOKI.md.

## Vaiheistus
1. Siistiminen ja korjaukset – valmis (1.1).
2. Kahden puhelimen synkronointi (Supabase): kirjautuminen, kotitalous, tietokanta, RLS, yksityinen kuvatallennus. Ensimmäinen versio synkronoi, kun verkko on saatavilla. Kaupassa listaa voi käyttää ilman verkkoa, ja muutokset lähtevät, kun yhteys palaa.
3. Reseptien OCR (Tesseract.js), rakenteiset määrät ja yksiköt sekä käyttöliittymän viimeistely.

## Puuttuvat ja korjattavat
- Vaihe 2: Supabase Auth, kotitalouden jäsenyys, tietokanta, RLS ja kuvien yksityinen tallennus; synkronointi, offline-muutosjono ja ristiriitojen käsittely; yhteisen listan linkki.
- Vaihe 3: OCR ja reseptikuvan tallennus; määrät ja yksiköt rakenteisiksi ja yhteensopivien yksiköiden yhdistely. Nykyinen tuote-ehdotus on yksinkertainen nimivertailu, ja se on aina vahvistettava.
- Verkkotuotehaku ja tuotelinkin automaattinen käsittely: matala prioriteetti. Viivakoodeja ei tarvita (päätös 19.12.2026); kuvat riittävät.
- Osastojen sisäinen tuotejärjestys (nyt lisäysjärjestys).
- Muut asiointipaikat kuin ruokakauppa ja apteekki vaativat laajennuksen (nyt kaksi kiinteää tyyppiä).
- Asennettavuus ja toiminta testattava oikeilla Android- ja iPhone-puhelimilla.
- Ostotiheydet laskettava uudelleen, jos ominaisuus otetaan käyttöön. Aiemmat keskustelun arviot eivät ole tarkistettuja tilastoja.

## Rajaukset
Ei budjetointia, hintavertailua, automaattista ruokalistaa eikä kotivarastosaldoja ensimmäisessä versiossa.

## Hyväksymistestaus
Testaa tuotteiden valinta, määrä, poisto, uudelleenavaus, osastojärjestys, apteekki, kuvat, puuttuvat tuotteet, reseptin valitsemattomat oletukset, varmuuskopion palautus, offline-tila ja päivitys. Yhteiskäytössä testaa kaksi käyttäjää, samanaikaiset muutokset, verkkokatkos ja ettei ulkopuolinen pääse tietoihin.
