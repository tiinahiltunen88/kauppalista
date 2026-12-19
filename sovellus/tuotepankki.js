// Lähtötuotepankki. Käytetään vain ensimmäisellä käynnistyskerralla.
// Osastot kulkujärjestyksessä. Tuote on "nimi", ["nimi", "hakusanat"] tai ["nimi", "hakusanat", "kiinteä tunnus"].
const TUOTEPANKKI = [
 {
  "osasto": "Kosmetiikka ja hygienia",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Kuukautissiteet",
   "Tamponit",
   "Shampoo",
   "Hoitoaine",
   "Kuivashampoo",
   "Suihkusaippua",
   "Nestesaippua",
   "Hammasharjat",
   "Hammastahna",
   "Deodorantti",
   "Hiusklipsit",
   "Korvakorut",
   "Huuliöljy"
  ]
 },
 {
  "osasto": "Kodin pesuaineet ja paperit",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Pesuaineet",
   "Pyykinpesukapselit",
   "Talouspaperi",
   "Vessapaperi",
   "Roskapussit",
   "Biopussit"
  ]
 },
 {
  "osasto": "Mehut",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Mehu"
  ]
 },
 {
  "osasto": "Hedelmät, vihannekset ja juurekset",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Omenat",
   "Banaanit",
   "Kurkku",
   "Paprika",
   "Punainen paprika",
   "Vihreä paprika",
   "Tomaatit",
   "Miniluumutomaatit",
   "Perunat",
   "Uuniperunat",
   "Porkkanat",
   "Kesäkurpitsa",
   "Sipuli",
   "Punasipuli",
   "Valkosipuli",
   "Korianteri",
   "Ruohosipuli",
   "Kukkakaali",
   [
    "Vadelmat",
    "vattu vattuja tuoreet vadelmat vadelmia"
   ],
   "Mango",
   "Mandariinit",
   "Sitruuna",
   "Lime",
   "Viinirypäleet",
   "Basilika",
   "Minttu",
   "Inkivääri",
   "Bimi",
   "Herkkusienet",
   "Avomaankurkku",
   "Omenapäärynä",
   "Sushi"
  ]
 },
 {
  "osasto": "Juustot",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Polar",
   "Juustoraaste",
   [
    "Tuorejuusto",
    "cream cheese creamcheese"
   ],
   "Juusto",
   "Aamupala",
   "Cheddar-sulatejuusto",
   "Mozzarella",
   "Mozzarellaraaste"
  ]
 },
 {
  "osasto": "Leipä",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Reissumies",
   "Ruisleipä",
   "Paahtoleipä",
   "Pågen",
   "Hapankorput",
   "Ciabatta",
   "Hot dog -sämpylät",
   "Berliininmunkit",
   "Patonki",
   "Esipaistettu patonki",
   "Täytekeksit"
  ]
 },
 {
  "osasto": "Liha ja kala",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Jauheliha",
   "Kana",
   "Pihvi",
   "Katkaravut",
   "Skagen",
   "Kanan reisikoivet",
   [
    "Naudan ydinluut",
    "koiran luut"
   ],
   "Broilerin paistileike",
   "Broilerin fileesuikaleet"
  ]
 },
 {
  "osasto": "Valmisruoat ja leikkeleet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Kinkku",
   "Nakit",
   "Pekoni",
   "Tortillaletut",
   "Red Thai Curry",
   "Tikka Masala",
   "Valmishampurilaiset",
   "Lihapiirakat",
   "Meetvursti",
   "Valkosipulimeetvursti",
   "Kanaruukku",
   "Kinkku-pekoniruukku",
   "Kana-sitruunarisotto"
  ]
 },
 {
  "osasto": "Maito ja munat",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Maito",
   [
    "Punainen maito",
    "puuromaito täysmaito 3 % maito"
   ],
   [
    "Kananmunat",
    "mulkkuja munat kananmuna"
   ],
   "Raejuusto",
   "Kermaviili",
   "Kuohukerma",
   "Ruokakerma",
   "Maustettu ruokakerma",
   [
    "Crème fraîche",
    "creme fresh ranskankerma"
   ],
   "Proteiinipirtelö",
   "Appelsiinituoremehu"
  ]
 },
 {
  "osasto": "Jogurtit",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Jogurtti",
   "Kreikkalainen jogurtti",
   "Mansikkariisi",
   "Omena-kaneliriisi",
   "L. Casei -jogurttijuoma"
  ]
 },
 {
  "osasto": "Voit ja levitteet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Voi",
   "Oivariini",
   "Valkosipulivoi"
  ]
 },
 {
  "osasto": "Limut ja juomat",
  "tyyppi": "kauppa",
  "tuotteet": [
   [
    "Vissy",
    "vichy kivennäisvesi"
   ],
   "Pepsi",
   "Dr Pepper",
   "Limua",
   "Muumilimsa"
  ]
 },
 {
  "osasto": "Keksit, sokerit, kahvit ja teet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Digestive-keksit",
   "Hunaja",
   "Vaahterasiirappi",
   "Kaakao",
   "Tomusokeri",
   "Earl Grey -tee",
   "Jaffa-keksit",
   "Sokeri",
   "Kahvi"
  ]
 },
 {
  "osasto": "Jauhot ja puurot",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Mysli",
   [
    "Maizena",
    "maissitärkkelys"
   ],
   "Perunajauho",
   "Vehnäjauho",
   "Kaurahiutaleet"
  ]
 },
 {
  "osasto": "Leivonta ja mausteet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Vaniljauute",
   "Kuivahiiva",
   "Neilikka",
   "Pomeranssinkuori",
   "Suola",
   "Pippuri",
   "Leivinjauhe"
  ]
 },
 {
  "osasto": "Öljyt ja ketsupit",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Öljy",
   "Ketsuppi"
  ]
 },
 {
  "osasto": "Aasialaiset",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Kookosmaito",
   "Sushiriisi",
   "Soijakastike"
  ]
 },
 {
  "osasto": "Pastat, riisit ja nuudelit",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Nuudelit",
   "Pasta",
   "Spagetti",
   "Makaroni",
   "Jasmiiniriisi",
   "Simpukkapasta",
   "Gnocchi-kuviopasta",
   "Riisi",
   "Tomaattikastike"
  ]
 },
 {
  "osasto": "Jauhe- ja purkkiruoat",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Mansikkahillo",
   [
    "Béarnaisekastike",
    "bernaiskastike bearnaise"
   ],
   "Tonnikala",
   "Kurkkusalaatti",
   "Italianpata",
   "Juustopasta"
  ]
 },
 {
  "osasto": "Koiranruoat ja tarvikkeet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Koiran namit",
   "Purutikut",
   "Lihamakupalat",
   "Herkkutangot",
   "Koiranruoka"
  ]
 },
 {
  "osasto": "Namit",
  "tyyppi": "kauppa",
  "tuotteet": [
   [
    "Irtokarkit",
    "irtiksii irttarit"
   ],
   "Tutti Frutti",
   "Pätkis",
   "Karkkikepit",
   "Tikkarit",
   "Fazerin suklaalevy",
   "Skittles"
  ]
 },
 {
  "osasto": "Sipsit ja suolaiset naposteltavat",
  "tyyppi": "kauppa",
  "tuotteet": [
   [
    "Popcorn",
    "popparit poppareita"
   ],
   "Sipsit",
   "Pringles",
   "Broadway-sipsit",
   "Ranch-sipsit",
   "Ranch-dippi",
   "Hot Rod"
  ]
 },
 {
  "osasto": "Pakasteet",
  "tyyppi": "kauppa",
  "tuotteet": [
   [
    "Pakastevatut",
    "pakastevadelmat pakastetut vadelmat"
   ],
   "Ranskalaiset",
   "Tikkuperunat",
   "Jäätelö",
   "Mars-jäätelöpatukat",
   "Snickers-jäätelöpatukat",
   "Twix-jäätelöpatukat"
  ]
 },
 {
  "osasto": "Keittiötarvikkeet",
  "tyyppi": "kauppa",
  "tuotteet": [
   "Leivinpaperi",
   [
    "Minigrip-pussit",
    "amergrip"
   ],
   "Kauha",
   "Eväsrasiat"
  ]
 },
 {
  "osasto": "Apteekki",
  "tyyppi": "apteekki",
  "tuotteet": [
   ["Burana", "ibuprofeeni särkylääke kipulääke", "apteekki-burana"],
   ["Panadol", "parasetamoli särkylääke kipulääke", "apteekki-panadol"],
   ["Aspiriini", "asetyylisalisyylihappo särkylääke", "apteekki-aspiriini"],
   ["Hammasväliharjat", "väliharjat", "apteekki-hammasvaliharjat"],
   ["Rennie", "närästys", "apteekki-rennie"],
   ["Bepanthen", "bebanderi voide", "apteekki-bepanthen"],
   ["Haavanpuhdistusaine", "desinfiointi", "apteekki-haavanpuhdistusaine"],
   ["Laastarit", "laastari", "apteekki-laastarit"],
   ["Kyypakkaus", "kyy käärme hydrokortisoni", "apteekki-kyypakkaus"],
   ["Vitamiinit", "vitamiini d-vitamiini monivitamiini", "apteekki-vitamiinit"]
  ]
 }
];
