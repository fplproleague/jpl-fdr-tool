---
description: Zoek blessures en schorsingen voor de Jupiler Pro League-clubs en stel wijzigingen voor aan data/availability.json
argument-hint: [na-speeldag | deadline | vrijdag] [optioneel: clubcodes, bv. CLU AND GNT]
---

Je werkt aan de beschikbaarheidsdata van FPL Pro League Tools. Volg `docs/beschikbaarheid/BESCHIKBAARHEID_SPEC.md`. **Correctheid gaat boven volledigheid: liever een melding minder dan een foute melding.**

Fase en clubs: $ARGUMENTS
- Geen clubs opgegeven: alle 18 clubs (GNK, KOR, USG, AND, CER, KVM, LOM, OHL, CLU, GNT, LLV, ANT, ZWA, BEV, CHA, STV, STA, WES).
- Fase `na-speeldag`: focus op rode kaarten, voorstellen en beslissingen van het bondsparket en Disciplinair Comité, en blessures uit de voorbije speeldag.
- Fase `deadline`: focus op persconferenties van de trainers en het laatste nieuws voor de komende speeldag.
- Fase `vrijdag`: de korte bijwerkronde samen met de Verwachte XI's (vrijdag voor 16u, zie de skill `verwachte-xi`, stap 5). Zie "Fase vrijdag" hieronder: alleen nieuws **sinds de laatste update** (`updatedAt` in `data/availability.json`), geen volledige ronde.

## Stappen

0. **Branch.** Werk op een eigen branch vanaf een bijgewerkte `main` (`git switch main && git pull && git switch -c beschikbaarheid/gw<nr>-<fase>`).

1. **Inlezen.** Lees `data/availability.json`, de huidige speeldag (`CURRENT_GW`, afgeleid uit `GW_DEADLINE_ISO` in `src/constants.js`) en de kalender (`FIXTURES`). Draai `npm run check:availability` (controle na de speeldag: speelde iemand die als out of geschorst stond?) en zet wat dat meldt **bovenaan** je antwoord. Pas zo'n melding nooit zelf aan; stel enkel voor.

1a. **De Google Sheet van DSK lezen.** DSK past meldingen zelf aan in het tabblad "Beschikbaarheid" (link: `AVAILABILITY_SHEET_CSV_URL` in `src/constants.js`; regels in `src/availabilityOverrides.js`). Haal de CSV op (`curl -sL "<link>"`) en toon de rijen kort bovenaan. Die rijen gaan **voor**: neem niets terug op wat DSK daar veranderde (bv. "beschikbaar"). Vind je nieuw nieuws over een speler die in de sheet staat (bv. op "beschikbaar" maar nu opnieuw geblesseerd), vraag DSK dan of hij die rij wist; de sheet passen we nooit zelf aan.

1b. **Siebe in Discord lezen (eerst, voor alle clubs).** Siebe (@5YSiebee) post in de server "JPL - Sorare - English" blessures en schorsingen voor alle clubs, op basis van de kranten. Nodig: Chrome open, ingelogd op Discord, Claude in Chrome verbonden. Lees met `scripts/availability/discord-team-news.js` (zet `SINCE` op ongeveer een week voor de vorige deadline) de kanalen **#injury-updates**, **#suspensions**, **#team-news** en de lijstjes "Injured / Doubtful / Suspended" onder de opstellingen in **#line-ups** (de kanaallinks staan in het snippet). Zo weet je per club waar je naar zoekt. Let op: het nieuwste bericht telt (een speler die eerst geblesseerd stond, kan twee dagen later fit gemeld zijn), en controleer schorsingen tegen het laatste nieuws over een beroep.
   - **Siebe volstaat alleen en hoeft niet goedgekeurd te worden** (beslissing DSK, 30-11-2026). Een melding die op Siebes nieuwste bericht steunt, krijgt `"trustedSource": true` en meteen `approvedAt`, en gaat zonder vraag mee in de commit.
   - **Siebe of Discord nooit als bron vermelden** (niet in `sources`, niet in de tekst): niet iedereen heeft toegang en het oogt niet professioneel. Zoek bij Siebes info het bijbehorende krantenartikel of clubbericht en zet dat als bron; vind je er geen, dan blijft `sources` leeg.
   - **Geldig t/m:** ligt de terugkeer zeker later (bv. kruisband = volgend seizoen, "begin februari"), zet `validThroughGW` dan op de laatste speeldag vóór die terugkeer, ook na GW16. Na GW17 nog geen kalender: reken met één speeldag per week.
   - **Wel per regel vragen:** meldingen die je enkel via andere bronnen vindt (Siebe zegt er niets over), en elke twijfel: bronnen die elkaar tegenspreken, Siebe tegen recenter nieuws in (bv. een beroep tegen een schorsing), of een bericht van Siebe dat over de vorige speeldag ging terwijl de speler die speeldag toch speelde.
   - Schorsingen na de 5de/10de/15de gele kaart toont de site al vanzelf uit de kaartendata: daar is geen melding voor nodig. Vermeld ze wel kort.

1c. **Lichte controle met Siebes sheet** (toestemming DSK, 08-12-2026). Siebe houdt ook een Google Sheet bij: "JPL Injury & Suspension list 26/27" (id `18VgLvQFzmWsf6E7a8TGnNdL10g68Xltyob5CH1PcPfA`, tabbladen "Injuries" en "Suspensions"). Lees die (alleen lezen, nooit aanpassen) en leg ze naast `data/availability.json`. Verschillen zijn een aanwijzing om verder te zoeken, geen bron op zich: een speler die er niet (meer) op staat, of een zwaardere blessure dan bij ons (bv. "twijfel" bij ons, "breuk, terug in april" daar). Zoek dan het artikel of clubbericht en werk de melding daarmee bij. Ook deze sheet wordt nooit als bron vermeld.

2. **Zoeken in groepjes van 4 à 5 clubs.** Werk per groepje, niet alle clubs tegelijk. Zoek per club naar nieuws van de laatste 7 dagen (persconferentie, blessure, schorsing, bondsparket, Disciplinair Comité; voor Waalse clubs ook in het Frans). **Open elk artikel** voor je het gebruikt; een zoeksnippet is geen bron. Controleer telkens of de melding over de juiste speler en de komende speeldag gaat.
   - **Rond een wedstrijd: zoek de officiële wedstrijdselectie van de club** (website, X, app; meestal de dag voor de match). Wie er niet bij staat, met een reden van de club, is nuttige info; een speler die er wel bij staat terwijl hij als out of twijfel staat, meld je bovenaan.
   - **Bronnen voor opzoekwerk ≠ bronnen die op de site staan** (DSK, 08-12-2026). Om iets te vinden mag alles: Siebe, zijn sheet, Voetbalkrant, Voetbalprimeur, Voetbalfocus, ... Maar wat in `sources` komt en dus zichtbaar is, moet een degelijke bron zijn. Vind je iets via zo'n site, zoek dan het oorspronkelijke clubbericht of krantenartikel en zet dat als bron.
   - **Welke bron als zichtbare bron (voorkeur DSK, 01-12-2026):** eerst officieel clubnieuws (clubwebsite, officieel X-account van de club, persconferentie op het clubkanaal; zet `"official": true` op die bron), dan een Nederlandstalig medium (Sporza, HLN, Het Nieuwsblad, GvA, HBvL, regionale tv zoals RTV of TVL; de meeste volgers zijn Nederlandstalig), dan een Franstalig (DH, L'Avenir, RTBF, Walfoot, Le Soir, ...). Zoek dus ook bij een Waalse club eerst een Nederlandstalig artikel. **Voetbalkrant liever niet tonen:** enkel als er echt niets anders is (de site zet het altijd als laatste). De pagina toont één bron (de eerste in die volgorde, `preferredSource` in `src/availabilityReports.js`); de spelerskaart toont ze allemaal.
   - **HLN, Het Nieuwsblad, GvA en HBvL zijn de belangrijkste Vlaamse bronnen: altijd doorzoeken en als bron vermelden** (DSK, 08-12-2026). De gewone zoekfunctie kan ze niet doorzoeken, dus open ze in de ingebouwde browser (de eigenaar vroeg die sites expliciet). Zoeken: Nieuwsblad, GvA en HBvL via `/zoeken/?q=<naam>`, HLN via `/zoeken/?query=<naam>`. Handig: de wekelijkse "verwachte opstellingen" van Nieuwsblad/GvA/HBvL hebben per club een regel "Geblesseerd:" en "Geschorst:". Plus-artikels achter een betaalmuur (je ziet maar een paar zinnen) gebruik je niet als bron: je moet de melding zelf gelezen hebben. Sudinfo kan ook enkel via de browser.
   - **Cercle Brugge** post voor elke match "De selectie voor ..." met een medische update op `https://cerclebrugge.be/news/articles/` (de pagina laadt met JavaScript: lees ze in de browser).

3. **Beoordelen.** Ken elke bron een niveau toe (1, 2 of 3 volgens de spec). Een melding is publiceerbaar met één niveau-1-bron of twee **onafhankelijke** niveau-2-bronnen: twee artikels die hetzelfde Belga-bericht of hetzelfde ene citaat overnemen, tellen als één bron. Niveau 3 alleen is nooit publiceerbaar. Schorsing na rood zonder definitieve beslissing = `suspension_pending`.

4. **Voorstel schrijven.** Schrijf `data/availability.proposed.json` (zelfde schema, zonder `approvedAt` voor nieuwe of gewijzigde meldingen; het bestand staat in `.gitignore`). Per melding:
   - `playerId` = het veld `id` van de speler in `https://fplproleague.vercel.app/api/players` (dezelfde ID's als de Spelers-tab). Vind je de speler daar niet zeker terug, zet de melding dan bij ONBEVESTIGD.
   - `reason` en `expectedReturn` in de drie talen: `{ "nl": "...", "fr": "...", "en": "..." }` (`expectedReturn` mag `null`). Kort en feitelijk, in eigen woorden.
   - `validThroughGW`: bij `doubt` en `suspension_pending` enkel de komende speeldag. Bij `out` de laatste speeldag die de bron echt dekt; liever te kort en opnieuw bevestigen dan te lang. Bij `suspended` gelijk aan de laatste speeldag in `suspension.gws`.
   - `id`: `<club>-<achternaam>-<datum>` in kleine letters, bv. `clu-vanaken-2026-12-10`.

   Draai `npm run validate:availability -- --proposed` en los elke fout op voor je verdergaat. Toon dan in de chat één reviewtabel, gesorteerd per club:

   | # | Actie | Speler (club) | Status | Reden / terugkeer | Bronnen (niveau, datum, link) | Geldig t/m GW |
   | --- | --- | --- | --- | --- | --- | --- |

   Acties: NIEUW, GEWIJZIGD, VERLENGD (opnieuw bevestigd), VERWIJDEREN (hersteld of vervallen).
   Daaronder een aparte lijst **ONBEVESTIGD** met hints die niet publiceerbaar zijn, zodat DSK kan beslissen of hij verder zoekt. Die komen niet in het voorstelbestand.
   Vermeld per club of er gezocht is en niets gevonden werd ("geen meldingen gevonden").

5. **Goedkeuring.** Meldingen die op Siebe steunen zijn al goedgekeurd: toon ze in de tabel met actie + "(Siebe)", zonder vraag. Vraag DSK enkel voor de andere regels per regelnummer: ja, nee of aanpassen. Wacht met die regels tot hij antwoordt; de Siebe-meldingen mag je al verwerken.

6. **Verwerken.** Neem de Siebe-meldingen en de door DSK goedgekeurde regels over in `data/availability.json`, zet `approvedAt` op nu (met tijdzone, bv. `2026-12-11T14:00:00+01:00`), werk `clubsChecked` bij voor de clubs die volledig doorzocht zijn en `updatedAt`. Verwijder vervallen meldingen (VERWIJDEREN). Verwijder `availability.proposed.json`. Draai `npm run validate:availability`, `npm test` en `npm run build`. Maak een commit `Beschikbaarheid GW<nr> (<fase>)`.

7. **Online zetten.** Wat op Siebe steunt (en wat DSK per regel goedkeurde) mag zonder extra vraag online: pushen, PR naar `main` en mergen; Vercel zet het dan online. Verder niets pushen of mergen zonder dat DSK het vraagt.

## Fase vrijdag (samen met de Verwachte XI's)

Op vrijdag komt er vaak nieuws bij (persconferenties, wedstrijdselecties, de lijstjes onder Siebes
opstellingen). Deze ronde vult enkel de periode **sinds de laatste update** aan. Alle regels hierboven
blijven gelden (Siebe vertrouwd, bronvolgorde, publiceerbaarheid, per regel vragen, "Nooit"); enkel dit verschilt:

- **Venster:** `SINCE` = `updatedAt` uit `data/availability.json`. Zeg aan het begin wanneer de laatste
  update was ("laatste update: vrijdag 02:20, ik zoek nieuws van daarna"). Ligt die meer dan 4 dagen
  terug, zeg dat ook: dan is een gewone `deadline`-ronde beter, maar doe toch eerst deze korte ronde.
- **Branch:** geen eigen branch. Werk op de branch `xi/gw<gw>` van de Verwachte XI's, zodat alles samen om
  16u online gaat. Siebes lijstjes onder de opstellingen zijn pas om 16u openbaar: wat eruit komt, gaat
  dus nooit vroeger online.
- **Siebe (stap 1b):** de lijstjes "Injured / Doubtful / Suspended" en de tekst-updates staan al in
  `berichten.txt` van de Verwachte XI's; lees #line-ups dus niet opnieuw. Lees in dezelfde Chrome-sessie
  enkel **#injury-updates**, **#suspensions** en **#team-news** met `SINCE` = `updatedAt`.
- **Vergelijken per club:** leg Siebes lijstjes en de opstellingen naast `data/availability.json`:
  - Siebe noemt iemand Injured/Suspended en wij hebben niets (of iets lichters): NIEUW of GEWIJZIGD (Siebe).
  - Siebe noemt iemand Doubtful: `doubt` voor de komende speeldag (Siebe), tenzij we al iets zwaarders
    hebben met een recentere bron.
  - Wij hebben iemand als `out`/`doubt` en Siebe zet hem nu gewoon in zijn opstelling (zonder blessurenota):
    **niet zelf weghalen**, maar nazoeken en per regel vragen (een plaats in de opstelling is geen fitmelding).
- **Stap 1a, 1c en `npm run check:availability`:** wel doen (kort); meld enkel wat nieuw is sinds vorige keer.
- **Zoeken (stap 2), enkel artikels van na `SINCE`:**
  1. persconferenties van de trainers van donderdag/vrijdag (eerst de clubs die het eerst spelen);
  2. officiële wedstrijdselecties van de clubs die vrijdag of zaterdag spelen (Cercle: cerclebrugge.be);
  3. de nieuwe "verwachte opstellingen" van Nieuwsblad/GvA/HBvL (regels "Geblesseerd:" en "Geschorst:");
  4. per club met iets nieuws uit 1-3 of uit Siebe: het artikel of clubbericht als zichtbare bron.
  Geen volledige 7-dagenronde per club: wat vóór `SINCE` lag, is al gedaan.
- **Verwerken (stap 6):** `updatedAt` = nu. `clubsChecked` enkel bijwerken voor clubs waarvan je het
  nieuws sinds `SINCE` echt doorzocht hebt (persconferentie/selectie gelezen of niets gevonden na zoeken).
  Commit `Beschikbaarheid GW<nr> (vrijdag)` op de branch `xi/gw<gw>`. Niet zelf pushen: de geplande taak
  van de Verwachte XI's pusht en merget om 16u alles samen.
- **Tijd:** wat om **15:55** klaar én goedgekeurd is, staat gecommit op `xi/gw<gw>`. Is er dan nog niet
  alles klaar, commit dan niets meer op die branch en zet de rest opzij (`git stash`), zodat de geplande
  taak om 16u een schone werkmap heeft. Na die merge: `git fetch`, nieuwe branch
  `beschikbaarheid/gw<nr>-vrijdag` vanaf `origin/main`, `git stash pop`, afwerken en online zetten zoals
  in stap 7 (Siebe-meldingen en goedgekeurde regels mogen zonder extra vraag).

## Nooit

- Een speler als fit aanduiden of een melding afleiden uit het ontbreken van nieuws.
- Iets publiceren op basis van alleen Transfermarkt, X of geruchten.
- Blessuredata overnemen uit de Fantasy Pro League-API of API-Football: enkel goedgekeurde meldingen met bron.
- Letterlijke citaten of lange stukken uit artikels overnemen: `summary` is een korte parafrase in eigen woorden.
- Raden bij twijfel over de speler, de duur van een schorsing of de speeldag: zet het dan bij ONBEVESTIGD.
