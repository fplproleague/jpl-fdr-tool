# Specificatie: blessures en schorsingen (beschikbaarheid)

Doel: managers zien per speler of hij beschikbaar is, met bron en datum. **Er mag nooit foute info op de site staan.** Daarom zoekt Claude Code en stelt voor, en keurt DSK elke melding goed voordat ze online komt.

Deadline voor de eerste versie: vóór GW14 (vrijdag 11 december 2026, 20:45).

---

## 0. Eerst onderzoeken (Claude Code)

Bekijk voor je iets bouwt hoe de site nu data inleest (FPL DATABASE-sheet, Apps Script, build of runtime) en hoe spelers en clubs worden geïdentificeerd. Gebruik dezelfde speler-ID's en clubcodes als de rest van de site. Stel vragen als iets onduidelijk is; gok niet.

## 1. Opslag

- Bestand **`data/availability.json`** in de repo (pas het pad aan aan de bestaande structuur als er al een datamap is).
- Waarom in de repo en niet in de sheet: elke wijziging is een git-commit (historiek, terugdraaien kan), het nalezen gebeurt als diff, en Vercel deployt automatisch bij een push.
- Gele kaarten blijven uit de bestaande wekelijkse sheet-update komen; die worden niet dubbel opgeslagen.

### Schema

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-11T14:05:00+01:00",
  "clubsChecked": {
    "CLU": "2026-12-11T13:40:00+01:00"
  },
  "entries": [
    {
      "id": "clu-voorbeeldspeler-2026-12-10",
      "playerId": "<zelfde ID als in de spelersdata>",
      "player": "Voorbeeld Speler",
      "club": "CLU",
      "status": "out",
      "type": "injury",
      "reason": "Hamstringblessure",
      "expectedReturn": "Na de winterstop",
      "suspension": null,
      "sources": [
        {
          "url": "https://...",
          "outlet": "Persconferentie trainer (clubsite)",
          "tier": 1,
          "publishedAt": "2026-12-10",
          "summary": "Korte parafrase in eigen woorden, geen letterlijk citaat"
        }
      ],
      "validThroughGW": 14,
      "approvedAt": "2026-12-11T14:00:00+01:00"
    }
  ]
}
```

Velden:

| Veld | Waarden | Opmerking |
| --- | --- | --- |
| `status` | `out`, `doubt`, `suspended`, `suspension_pending` | Er bestaat bewust **geen** status "fit". |
| `type` | `injury`, `illness`, `suspension`, `personal`, `other` | |
| `suspension` | `null` of `{ "matches": 2, "gws": [15, 16], "decision": "accepted_settlement" \| "committee_ruling" \| "appeal_ruling" }` | Alleen bij `suspended`. |
| `sources[].tier` | `1` of `2` | Niveau 3 wordt nooit opgeslagen (zie §3). |
| `validThroughGW` | getal | Na deze speeldag wordt de melding verborgen, tenzij hij opnieuw bevestigd is. |
| `approvedAt` | tijdstip | Meldingen zonder `approvedAt` worden **nooit** getoond. |

Voeg een validatiescript toe (`npm run validate:availability` of iets gelijkaardigs) dat het schema controleert en faalt bij: ontbrekende bron, niveau 3, ontbrekende `approvedAt`, onbekende `playerId` of clubcode, `suspended` zonder `suspension`.

## 2. Regels voor tonen

1. **Geen melding is geen "fit".** Toon bij een speler zonder melding niets, en op het overzicht: "Geen meldingen bekend · gecontroleerd op [datum]".
2. **Vervallen meldingen verdwijnen.** Is `validThroughGW` voorbij, dan wordt de melding niet meer getoond. Bij een schorsing gebeurt dat zodra alle speeldagen in `suspension.gws` gespeeld zijn.
3. **Verouderde controle zichtbaar maken.** Is `clubsChecked` voor een club ouder dan de vorige speeldag, toon dan bij die club "nog niet gecontroleerd voor GWxx" in plaats van een lege lijst.
4. **Altijd bron en datum** in de tooltip of detailweergave.

## 3. Bronnen en publicatieregel

| Niveau | Bronnen | Regel |
| --- | --- | --- |
| 1 | Trainer op persconferentie, officiële clubkanalen, officiële beslissing van bondsparket of Disciplinair Comité | Volstaat alleen |
| 2 | Sporza, HLN, Het Nieuwsblad, Gazet van Antwerpen, Voetbalkrant; voor Waalse clubs Walfoot, DH/La Dernière Heure, Le Soir | Twee onafhankelijke niveau-2-bronnen nodig |
| 3 | Transfermarkt, berichten op X, fora, geruchtensites | Nooit publiceren; enkel een hint om verder te zoeken |

Schorsingen na een rode kaart: het bondsparket stelt een minnelijke schikking voor; aanvaardt de club die niet, dan beslist het Disciplinair Comité, en daarna is nog beroep mogelijk. Daarom:
- Rode kaart, nog geen beslissing → `suspension_pending`.
- Pas na aanvaarde schikking of uitspraak → `suspended` met het juiste aantal speeldagen.

## 4. Gele kaarten

- Toon per speler het aantal gele kaarten (uit de bestaande data).
- Een badge "schorsing bij volgende gele kaart" komt er **pas** als de regel geverifieerd is in het reglement van de KBVB (drempel, wanneer de teller reset, play-offs). Zet de drempel in een config-waarde die standaard `null` is; zolang ze `null` is, wordt er geen risicobadge getoond.

## 5. Weergave op de site

- **Spelers:** een statusicoon naast de naam (rood: out of geschorst; oranje: twijfel; oranje omlijnd: schorsing dreigt), met een tooltip voor reden, verwachte terugkeer, bron en datum. Een filter "verberg niet-beschikbare spelers".
- **Planner:** een waarschuwing op spelers in je selectie die niet beschikbaar zijn voor de gekozen speeldag, plus een melding bij de optimalisatie als die een niet-beschikbare speler opstelt.
- **XI's:** hetzelfde icoon bij spelers in de verwachte opstelling.
- **Nieuwe pagina `/beschikbaarheid`:** per club de meldingen, met "gecontroleerd op" per club, een legende en de zin "Geen melding betekent niet dat een speler zeker fit is."
- Houd het in de huisstijl en mobielvriendelijk. Kleur nooit als enige betekenisdrager: gebruik ook een icoon of een kort woord.

## 6. Controle na de speeldag

Vergelijk na de wekelijkse data-update de gespeelde minuten met de meldingen. Speelde een speler die `out` of `suspended` stond, dan komt hij als waarschuwing bovenaan de volgende `/blessure-check`. Dit wordt nooit automatisch aangepast, alleen gemeld.

## 7. Werkwijze bijwerken

Via de opdracht `/blessure-check` (zie `.claude/commands/blessure-check.md`), op aanvraag en niet gepland:
- **Na de speeldag (maandag/dinsdag):** rode kaarten, voorstellen van het bondsparket, uitspraken, blessures uit de match.
- **Op de dag van de deadline:** persconferenties van de trainers en laatste nieuws.

## 8. Klaar wanneer

- [ ] Schema, validatiescript en een leeg `availability.json` staan in de repo.
- [ ] Spelers, Planner, XI's en `/beschikbaarheid` tonen goedgekeurde meldingen correct en verbergen vervallen meldingen.
- [ ] `/blessure-check` werkt van begin tot eind voor minstens 4 clubs, inclusief goedkeuring en commit.
- [ ] Getest met een voorbeeldmelding van elke status, en daarna weer verwijderd.
- [ ] Niets wordt gepusht zonder dat DSK dat expliciet vraagt.

---

## 9. Aanpassingen bij het bouwen (30 november 2026)

Na onderzoek van de code (§0). Waar dit afwijkt van hierboven, geldt dit stuk.

- **Spelersdata.** De site leest spelers niet uit een sheet of Apps Script maar uit `/api/players` (de publieke Fantasy Pro League-API; de Google Sheet is enkel de reserve). `playerId` is het veld `id` daaruit, dezelfde ID als in de Spelers-tab. Clubcodes zijn die van `TEAMS` in `src/constants.js`.
- **Drie talen.** De site bestaat in het Nederlands, Frans en Engels. Daarom zijn `reason` en `expectedReturn` objecten: `{ "nl": "...", "fr": "...", "en": "..." }`. Het validatiescript eist alle drie.
- **Gele kaarten (§4).** De site toont al een waarschuwing "nog 1 kaart tot een schorsing" met de drempel 5, 10, 15, ... Die regel bevestigde de eigenaar in november 2026 (FUNCTIONALITEIT_SPEC B2, `src/kaarten.js`). Ze blijft dus staan; er komt geen tweede drempel in een config.
- **Automatische schorsing na rood of een 5e/10e/15e gele kaart** (uit de kaartdata) blijft ook bestaan voor de eerstvolgende speeldag. Een goedgekeurde `suspended`-melding gaat daarboven, met het juiste aantal speeldagen.
- **Twee niveau-2-bronnen** moeten onafhankelijk zijn: twee artikels die hetzelfde Belga-bericht overnemen, tellen als één bron. Het script controleert dat ze van twee verschillende media komen.
- **Ongeldig = onzichtbaar.** De site toont een melding enkel als ze volledig klopt (dezelfde controle als het script) én `approvedAt` heeft. Een fout in het bestand laat dus nooit een halve melding online komen. Bovendien draait de controle (zonder speler-ID's) bij elke build: een kapot bestand komt niet online.
- **Vervallen.** De browser rekent zelf met de huidige speeldag (de eerste speeldag waarvan de deadline nog niet voorbij is). Een melding t/m GW14 verdwijnt dus op het moment van de GW14-deadline, zonder nieuwe build.
- **Verouderde controle.** "Nog niet gecontroleerd voor GWxx" verschijnt als een club nooit gecontroleerd is, of vóór de deadline van de vorige speeldag.
- **Pagina.** `/beschikbaarheid` (ook `/fr/beschikbaarheid` en `/en/beschikbaarheid`, zelfde pad zoals bij de andere tabs) staat onder "Meer" in het menu en heeft een stap in de rondleiding.
- **Weergave.** Spelers: icoon naast de naam + schakelaar "Verberg niet-beschikbare spelers" in Filters (`?avail=1`; verbergt out en geschorst, twijfel blijft staan). Spelerskaart: rij "Beschikbaarheid" met reden, terugkeer en bronnen als link. Planner: icoon op het shirt voor de bekeken speeldag, een rode regel "Niet beschikbaar in GWxx: ..." en een melding als "Optimaliseer opstelling" toch een niet-beschikbare speler moet opstellen. De opstellingsscore telt de meldingen mee (out/geschorst 0, schorsing dreigt 0.5, twijfel 0.7). XI's: icoon in het overzicht en onder de naam op het veld (zonder het "1 kaart"-icoon, om het veld rustig te houden).
- **Scripts.** `npm run validate:availability` (volledig, met speler-ID's; `-- --offline`, `-- --proposed`), `npm run check:availability` (controle na de speeldag, §6).
- **Opdracht.** `.claude/commands/blessure-check.md`, bijgewerkt met het bovenstaande.
- **Siebe als bron (30-11-2026, op vraag van DSK).** Siebe (@5YSiebee) post in Discord blessures en schorsingen voor alle clubs (#injury-updates, #suspensions, #team-news en de lijstjes bij #line-ups). Die worden bij elke check eerst gelezen (`scripts/availability/discord-team-news.js`) en volstaan alleen (veld `trustedSource: true`, zonder zichtbare bron): wat op Siebe steunt mag zonder aparte goedkeuring op de site. Siebe of Discord wordt **nooit** als bron getoond; enkel kranten en clubberichten, of geen bron (DSK: "een heel betrouwbare bron", ook voor langlopende blessures waar geen recent artikel over is). Meldingen die enkel uit andere bronnen komen, en elke twijfel (tegenstrijdige bronnen, verouderd bericht), keurt DSK nog per regel goed.
- **Bronvoorkeur (01-12-2026, DSK).** Als zichtbare bron eerst officieel clubnieuws (clubwebsite, officieel X-account, persconferentie op het clubkanaal; veld `official: true` op de bron), dan een Nederlandstalig medium (de meeste volgers zijn Nederlandstalig), dan een Franstalig. De pagina toont per melding één bron (`preferredSource`), de spelerskaart alle bronnen in die volgorde. Rond wedstrijden zoekt /blessure-check ook de officiële wedstrijdselectie van de club.
- **Opzoekwerk ≠ zichtbare bron (08-12-2026, DSK).** Om nieuws te vinden mag elke site (ook Voetbalkrant, Siebe, Siebes sheet). Als zichtbare bron liever geen Voetbalkrant: `sourceRank` zet die altijd als laatste (rang 4, na "ander"), zodat ze enkel verschijnt als er niets anders is. Regionale tv (RTV, TVL) telt als Nederlandstalig medium.
- **Vlaamse kranten altijd doorzoeken (08-12-2026, DSK).** HLN, Het Nieuwsblad, GvA en HBvL zijn de belangrijkste Vlaamse bronnen: altijd doorzoeken (via de ingebouwde browser) en als bron vermelden. Cercle Brugge post voor elke match zijn selectie met een medische update op cerclebrugge.be.
- **Siebes sheet als lichte controle (08-12-2026, DSK).** "JPL Injury & Suspension list 26/27" van Siebe wordt bij /blessure-check gelezen (nooit aangepast) en naast de meldingen gelegd; verschillen zijn een aanleiding om verder te zoeken, geen zichtbare bron.
- **Zelf aanpassen via Google Sheets (01-12-2026, DSK).** Een apart gepubliceerd tabblad "Beschikbaarheid" (`AVAILABILITY_SHEET_CSV_URL`) met de kolommen Speler, Club, Status, Reden, Terug, T/M GW (optioneel Reden FR/EN, Terug FR/EN). De site leest het bij elk bezoek en past het toe bovenop `data/availability.json` (`src/availabilityOverrides.js`, puur en getest). "beschikbaar" verbergt elke melding van de speler, ook de automatische schorsing uit de kaarten (nooit een fit-melding); een andere status vervangt of maakt een melding, lege vakjes nemen over wat er stond. Een rij die niet klopt doet niets. /blessure-check leest de sheet eerst en past ze nooit zelf aan.

### Bestanden

| Bestand | Wat |
| --- | --- |
| `data/availability.json` | De goedgekeurde meldingen |
| `src/availabilityReports.js` | De regels: controle, tonen, vervallen, verouderde controle (puur, getest) |
| `src/availability.js` | Eén status per speler, met de meldingen als hoogste voorrang |
| `src/data/availabilityData.js` | Leest het bestand in de site |
| `src/tabs/BeschikbaarheidTab.jsx` | De pagina `/beschikbaarheid`: jouw Team Planner bovenaan, zoeken op speler of club, per club compacte regels |
| `src/availabilityPage.js` | Rekenkant van die pagina (puur, getest): regels, automatische schorsingen, jouw team, zoeken |
| `src/components/AvailabilityReport.jsx` | Reden, terugkeer en bronnen (spelerskaart en pagina) |
| `src/availabilityOverrides.js` | De aanpassingen van DSK uit de Google Sheet lezen en toepassen (puur, getest) |
| `scripts/availability/validate.mjs` | Validatiescript |
| `scripts/availability/check-played.mjs` | Controle na de speeldag |
| `scripts/availability/discord-team-news.js` | Browser-snippet: de berichten van Siebe uit Discord lezen |
| `src/availabilityReports.test.js` | Tests, met een voorbeeldmelding van elke status |
