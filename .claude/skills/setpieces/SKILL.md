---
name: setpieces
description: De set-piece-lijst (penaltynemers, cornernemers, vrijetrapnemers per club) wekelijks bijwerken. Gebruik dit wanneer de eigenaar vraagt om "de set pieces", "de setpiece-lijst", "de nemers" bij te werken of na te kijken, en bij de wekelijkse geplande taak (dinsdagochtend, na de speeldag). Claude verzamelt de cijfers en maakt een voorstel; de eigenaar keurt goed; pas dan gaat het in de Google Sheet (en daarmee op de site).
---

# Set-piece-lijst bijwerken

De Set pieces-tab op de site leest het tabblad **"Set Pieces"** van de Google Sheet **FPL DATABASE**
(spreadsheet-ID `1oj8KLexodriumPb9nwmm-G6kUPx6iUy-DXQwj_5BffY`). Kolommen: Club | Penalties | Corners |
Free Kicks | Updated GW (enkel ingevuld op rij 2). Een wijziging in de sheet staat na een paar minuten op de
site, zonder deploy.

Werk in eenvoudig Nederlands met de eigenaar (geen programmeur). **Nooit iets in de sheet zetten zonder
zijn akkoord.** Hij keurt per regel goed, of alles in één keer ("alles ok").

## Afspraken met de eigenaar (december 2026)

- **Wie in de lijst staat, wordt ook in de basis verwacht** (staat in de Verwachte XI van Siebe in
  `src/predictedLineupsData.js`) en is niet geblesseerd of geschorst (`data/availability.json`).
  Bijvoorbeeld: Erenbjerg neemt soms corners, maar is geen basisspeler, dus hij staat er niet in.
- **Een penalty van iemand anders telt pas als wissel van nemer als de vaste nemer nog op het veld stond.**
  Bojang nam in GW11 de penalty, maar Scheidler was toen al gewisseld: Scheidler blijft de nemer. Zo ook
  Vermant/Tresoldi bij Club Brugge (Tresoldi is de vaste nemer).
- Is de vaste penaltynemer geblesseerd en is er geen duidelijke vervanger, dan beslist de eigenaar
  (voorbeeld: Standard, met Eckert én Nielsen geblesseerd).
- Een "?" in een cel betekent: niet zeker. Meerdere namen: "Eerste / Tweede".

## Bronnen

| Wat | Bron | Hoe |
|---|---|---|
| Penalty's, opstellingen, wissels, corners per ploeg | API-Football (sleutel `API_FOOTBALL_KEY` in `.env`) | script, `npm run setpieces:sync` |
| Corners per speler, rechtstreekse vrije trappen, penalty's | FotMob | **enkel in de ingebouwde browser**, pagina per pagina, met de snippets hieronder. Nooit via een script, `curl` of de FotMob-API |
| Verwachte basis | `src/predictedLineupsData.js` | het voorstelscript leest dit |
| Blessures en schorsingen | `data/availability.json` | het voorstelscript leest dit |

Controle: per ploeg moet de som van de corners per speler (FotMob) gelijk zijn aan het cornertotaal van
API-Football. `npm run setpieces:add` meldt elk verschil.

Beperking: **voorzetten uit een vrije trap** staan in geen enkele gratis bron. Alleen rechtstreekse schoten
uit een vrije trap zijn bekend. Voor vrije trappen blijft de lijst van de eigenaar dus het vertrekpunt;
het script voegt alleen iemand toe met minstens 2 rechtstreekse schoten, en haalt wie niet beschikbaar is weg.

De werkbestanden staan in `data/setpieces/` en gaan niet naar GitHub (behalve `decisions.json`). Gaan ze
verloren, dan bouwt deze werkwijze ze gewoon opnieuw op (de eerste keer ±37 FotMob-pagina's).

## Stappen

### 0. Voorbereiden

1. Zorg dat de Verwachte XI's en de blessurelijst actueel zijn: sta je op `main` zonder lokale
   wijzigingen, doe dan `git pull`. Anders: meld het aan de eigenaar en werk met wat er is.
2. Laad de browsertools (ToolSearch `mcp__Claude_Browser__`) als ze nog niet geladen zijn.

### 1. API-Football

`npm run setpieces:sync`. Dit vraagt alleen de nieuwe wedstrijden op (2 à 3 verzoeken per week). Een
wedstrijd die nog onvolledig is bij API-Football, wordt de volgende keer opnieuw gevraagd.

### 2. FotMob: welke wedstrijden?

1. Open in de ingebouwde browser `https://www.fotmob.com/leagues/40/matches/first-division`.
2. Voer met `javascript_tool` de inhoud van `scripts/setpieces/fotmob-fixtures.snippet.js` uit (zonder de
   commentaarregels mag ook).
3. Bewaar het resultaat (een JSON-lijst) als `data/setpieces/fotmob-fixtures.json`.
4. `npm run setpieces:todo` toont de wedstrijdpagina's die nog gelezen moeten worden (de laatste 4
   wedstrijden per club die nog niet bewaard zijn). Normaal een negental per week.

### 3. FotMob: wedstrijden lezen

1. Per link: `navigate` naar de link (altijd de vorm `https://www.fotmob.com/match/<id>`; de gewone link met
   ploegnamen toont soms een bekermatch) en voer `scripts/setpieces/fotmob-match.snippet.js` uit. Doe er
   ±9 per `browser_batch`.
2. Zet alle resultaten samen in één JSON-lijst in `data/setpieces/inbox/<datum>.json`.
3. `npm run setpieces:add`. Lees de "let op"-regels:
   - *geen competitiewedstrijd*: de link was fout; zoek de juiste wedstrijd.
   - *nog geen spelersstatistieken*: FotMob is nog niet klaar; later opnieuw (blijft in `todo` staan).
   - *corners verschil*: een corner ontbreekt bij een van beide bronnen. Meld het in het voorstel; meestal
     verandert het niets aan wie de corners neemt.

### 4. Voorstel maken

`npm run setpieces:propose`. Dit schrijft `data/setpieces/proposal.md` en `data/setpieces/proposal.json`
en verandert zelf niets.

Toon de eigenaar een kort overzicht: per club die verandert, per kolom **nu → voorstel** en in één zin
waarom (bv. "Haspolat nam 11 van de 19 corners in de laatste 4 wedstrijden"). Zet de punten waar hij zelf
moet beslissen (⚠) apart bovenaan. Clubs zonder wijziging: één regel.

Kijk zelf ook kritisch: een voorstel dat er vreemd uitziet (bv. een speler die net vertrokken is), meld je
erbij in plaats van het blind over te nemen.

### 5. Goedkeuren en in de sheet zetten

1. Wacht op het akkoord van de eigenaar. Hij mag regels weigeren of zelf iets anders invullen.
2. Pas de waarden uit `proposal.json` (`values`) aan volgens zijn antwoord: een geweigerde regel krijgt
   de huidige waarde terug. Kolom E (Updated GW) blijft `GW<afterGw>` op rij 2.
3. Schrijf met de Google Sheets-tool `update_values` naar `proposal.json` → `range`
   (`'Set Pieces'!B2:E<laatste rij>`). Lees daarna met `get_values` terug of het klopt.
4. Lukt schrijven niet (geen rechten), geef de eigenaar dan de te wijzigen cellen in een lijstje.

### 6. Onthouden wat de eigenaar besliste

`data/setpieces/decisions.json` (per clubcode, bv. `"STA"`):

- Weigert hij een penaltywissel of vult hij zelf een nemer in:
  `"penalties": { "player": "<naam>", "since": "<datum van vandaag>" }`. Penalty's van vóór die datum
  tellen dan niet meer.
- Stond er een tijdelijke vervanger in omdat de vaste nemer geblesseerd is (`rememberRegular` in
  `proposal.json`): `"penalties": { "regular": "<vaste nemer>" }`. Komt die terug in de basis, dan stelt het
  script hem vanzelf weer voor. Haal `regular` weg zodra hij terug in de lijst staat.
- Wil hij een cel een tijd vastzetten: `"corners": { "value": "<cel>", "untilGw": <speeldag> }` (zelfde
  voor `penalties` en `freeKicks`).

Veranderde `decisions.json`, zet het dan via een kleine PR op `main` (dat mag zonder te vragen).

### 7. Afronden

Zeg in twee zinnen wat er veranderde en dat het binnen een paar minuten op de site staat
(https://fplproleague.vercel.app/set-pieces). Wat niet lukte (een pagina zonder data, een cornerverschil),
zeg je erbij.
