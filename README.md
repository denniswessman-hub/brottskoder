# Brottskoder

Mobilanpassad, installationsbar webbapp för iPhone, Samsung och andra Android-telefoner.

**Öppna appen: https://denniswessman-hub.github.io/brottskoder/**

- Sök brottsnamn, delar av namn eller fyrsiffrig brottskod. Inledande nollor bevaras.
- Kombinera sökord, exempelvis `misshandel flicka utomhus`.
- Sökorden `narkotikabrott`, `dopningsbrott`/`dopingbrott` och `drograttfylleri` kompletterar registrets lagbaserade benämningar. Träffen visar fortfarande källans lydelse.
- Filtrera på kategori, spara bokmärken lokalt och kopiera koder.
- Varje post länkar till tabell och nummerregister i källrapporten.
- App, register och PDF fungerar offline efter att statusen visar **Redo offline**.
- Inga konton, externa bibliotek, analysverktyg eller API-nycklar. Sökningar skickas inte till någon server. GitHub Pages hanterar vanlig webbtrafik.

## Installera

**iPhone:** öppna länken i Safari → Dela → Lägg till på hemskärmen.

**Samsung/Android:** öppna i Chrome → ⋮ → Lägg till på startskärmen / Installera app. I Samsung Internet: ☰ → Lägg till sida på → Hemskärm.

Detta är en PWA (webbapp), inte en app publicerad i App Store eller Google Play. Installation och permanent lagring styrs av webbläsaren. Favoriter följer inte automatiskt med mellan enheter.

## Underlag och kvalitet

Brå, **Klassificering av brott v. 14.1**, rapport **2026:18**, publicerad 2026-07-01. Källversion kontrollerad 2026-11-13.

Officiell källa: https://bra.se/rapporter/arkiv/2026-07-01-klassificering-av-brott

Registret har extraherats ur användarens PDF, vilken återges oförändrad som `bra-2026-18-v14.1.pdf`. `codes.json` innehåller 953 unika poster, inklusive 9 händelsekoder som inte avser brott. Samtliga koder har jämförts med koderna i rapportens tabeller. Lydelserna kommer från nummerregistret (tryckta s. 103–128). Radbrytningar och mjuka avstavningstecken har normaliserats. Kategorierna är navigeringshjälp och följer rapportavsnitten, inte en ny juridisk klassificering.

### Dokumenterad källavvikelse

Nummerregistret på s. 104 anger **0994** för människoexploatering av vuxen för tvångsarbete/arbete under orimliga villkor. Tabellen på s. 16 anger **0494**. Appen följer tabellens **0494**, med en synlig källanmärkning. **0994** behålls för övrigt bedrägeri enligt tabellen på s. 55 och registret på s. 108. Ingen annan lydelse har redaktionellt korrigerats.

Detta är ett fristående sökstöd, inte en officiell tjänst från Brå eller Polismyndigheten. Koder och juridiska regler kan ändras efter källversionen. Kontrollera villkor i originalrapporten. Knappen för appuppdatering söker efter en ny publicerad appversion, inte efter en ny Brå-rapport.

## Utveckling och publicering

Ingen byggprocess och inga npm-beroenden behövs. Node.js används enbart för lokal server och tester.

```sh
npm start
npm test
```

Lokal adress: http://127.0.0.1:4173/

Återskapa registret från den medföljande rapporten (Python med `pypdf`):

```sh
python build-data.py
```

Skriptet kontrollerar sidintervall, 953 unika koder, full täckning mot tabellerna, tillagda koder och den borttagna koden 0916. SHA-256 för original-PDF sparas i datans metadata.

GitHub Pages publicerar `main` från repositoryts rot, med `.nojekyll`. Alla länkar och PWA-sökvägar är relativa och fungerar under `/brottskoder/`.

Vid uppdatering av app eller data: uppdatera cachenamnet i `sw.js`, kör testerna och publicera. En ny service worker laddar först ner alla filer; den tidigare versionen fortsätter fungera tills den nya är redo. Användaren aktiverar den via **Om appen → Sök appuppdateringar** eller när alla gamla appfönster har stängts. Uppdaterad Brå-version kräver ny extraktion, granskning och uppdaterad metadata.

Sakuppgifterna och rapporten kommer från Brå. Källa anges i appen. Appens gränssnitt använder ingen officiell myndighetslogotyp.
