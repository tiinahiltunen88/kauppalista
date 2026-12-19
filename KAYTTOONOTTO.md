# Käyttöönotto

## Testaus tietokoneella
Pura ZIP. Avaa sovellus/index.html selaimessa (Chrome tai Edge), ei tekstieditorissa. Sovellus toimii näin kokeiltavaksi, mutta PWA-asennus, offline-tila ja päivitysilmoitus edellyttävät localhostia tai HTTPS:ää. Huom: tiedostosta avattuna ja localhostista avattuna tiedot tallentuvat eri paikkoihin. Jos Python on asennettu, avaa komentorivi sovellus-kansiossa ja suorita `python -m http.server 8000` (Windowsissa vaihtoehtoisesti `py -m http.server 8000`). Avaa http://localhost:8000. Lopeta palvelin Ctrl+C.

## GitHub Pages – ehdotettu julkaisu
1. Kirjaudu GitHubiin ja luo repository kauppalista.
2. Maksuttomassa julkisessa repossa lähdekoodi ja lähtötuotepankki näkyvät kaikille. Jos tämä ei käy, valitse yksityisen lähdekoodin salliva muu julkaisutapa. Älä julkaise kuitteja, varmuuskopioita, henkilökohtaisia kuvia tai salaisia avaimia.
3. Lataa sovellus-kansion kaikki tiedostot (12 kpl) repositoryn juureen (Add file > Upload files), tee commit.
4. Settings > Pages > Deploy from a branch > main > / (root) > Save. Käyttöliittymän nimet voivat muuttua.
5. Avaa GitHubin ilmoittama HTTPS-osoite Chromessa. Valitse selaimen valikosta Asenna sovellus tai Lisää aloitusnäyttöön, jos tarjolla.
6. Testaa ennen oikeaa käyttöä. Paikalliset tiedot eivät siirry automaattisesti eri osoitteeseen tai toiselle puhelimelle; käytä varmuuskopiota.

## Päivitysten julkaisu
Kun sovelluksen tiedostoja muutetaan, kasvata sw.js-tiedoston VERSIO-numeroa (ja app.js:n SOVELLUKSEN_VERSIO). Lataa muuttuneet tiedostot GitHubiin. Asennettu sovellus näyttää seuraavalla avauksella ilmoituksen ”Uusi versio saatavilla” ja Päivitä-painikkeen. Tiedot säilyvät päivityksessä.

## Supabase – seuraava kehitysvaihe, ei vielä toteutettu
Luo oma projekti, määritä kirjautuminen kahdelle käyttäjälle ja yhteinen household-tunniste. Suunnitellut taulut: households, members, departments, products, list_items, recipes, recipe_ingredients, shopping_history. Kaikissa kotitalouskohtaisissa tiedoissa RLS-jäsenyystarkistus. Yksityinen Storage kuville. Julkinen asiakasavain voidaan käyttää selaimessa vain asianmukaisilla RLS-säännöillä; service_role-avainta ei koskaan selaimeen tai GitHubiin. Lisää Realtime, offline-muutosjono, päivitysversiot ja poistojen synkronointi. Testaa käyttöoikeudet ennen julkaisua. Maksuttoman tason ehdot tarkistettava käyttöönotossa. Nykyinen koodi ei vielä sisällä Supabase-integraatiota tai valmista SQL-skeemaa.
