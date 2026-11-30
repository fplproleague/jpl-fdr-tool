---
description: Zoek blessures en schorsingen voor de Jupiler Pro League-clubs en stel wijzigingen voor aan data/availability.json
argument-hint: [na-speeldag | deadline] [optioneel: clubcodes, bv. CLU AND GNT]
---

Je werkt aan de beschikbaarheidsdata van FPL Pro League Tools. Volg `docs/beschikbaarheid/BESCHIKBAARHEID_SPEC.md`. **Correctheid gaat boven volledigheid: liever een melding minder dan een foute melding.**

Fase en clubs: $ARGUMENTS
- Geen clubs opgegeven: alle 18 clubs (GNK, KOR, USG, AND, CER, KVM, LOM, OHL, CLU, GNT, LLV, ANT, ZWA, BEV, CHA, STV, STA, WES).
- Fase `na-speeldag`: focus op rode kaarten, voorstellen en beslissingen van het bondsparket en Disciplinair Comité, en blessures uit de voorbije speeldag.
- Fase `deadline`: focus op persconferenties van de trainers en het laatste nieuws voor de komende speeldag.

## Stappen

0. **Branch.** Werk op een eigen branch vanaf een bijgewerkte `main` (`git switch main && git pull && git switch -c beschikbaarheid/gw<nr>-<fase>`).

1. **Inlezen.** Lees `data/availability.json`, de huidige speeldag (`CURRENT_GW`, afgeleid uit `GW_DEADLINE_ISO` in `src/constants.js`) en de kalender (`FIXTURES`). Draai `npm run check:availability` (controle na de speeldag: speelde iemand die als out of geschorst stond?) en zet wat dat meldt **bovenaan** je antwoord. Pas zo'n melding nooit zelf aan; stel enkel voor.

2. **Zoeken in groepjes van 4 à 5 clubs.** Werk per groepje, niet alle clubs tegelijk. Zoek per club naar nieuws van de laatste 7 dagen (persconferentie, blessure, schorsing, bondsparket, Disciplinair Comité; voor Waalse clubs ook in het Frans). **Open elk artikel** voor je het gebruikt; een zoeksnippet is geen bron. Controleer telkens of de melding over de juiste speler en de komende speeldag gaat.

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

5. **Wachten op goedkeuring.** Vraag DSK per regelnummer: ja, nee of aanpassen. Wijzig niets aan `availability.json` voordat hij antwoordt.

6. **Verwerken.** Neem enkel de goedgekeurde regels over in `data/availability.json`, zet `approvedAt` op nu (met tijdzone, bv. `2026-12-11T14:00:00+01:00`), werk `clubsChecked` bij voor de clubs die volledig doorzocht zijn en `updatedAt`. Verwijder vervallen meldingen (VERWIJDEREN). Verwijder `availability.proposed.json`. Draai `npm run validate:availability`, `npm test` en `npm run build`. Maak een commit `Beschikbaarheid GW<nr> (<fase>)`.

7. **Niet pushen** tenzij DSK dat expliciet vraagt. Vraagt hij het, dan: pushen, PR naar `main`, en na zijn akkoord mergen; Vercel zet het dan online.

## Nooit

- Een speler als fit aanduiden of een melding afleiden uit het ontbreken van nieuws.
- Iets publiceren op basis van alleen Transfermarkt, X of geruchten.
- Blessuredata overnemen uit de Fantasy Pro League-API of API-Football: enkel goedgekeurde meldingen met bron.
- Letterlijke citaten of lange stukken uit artikels overnemen: `summary` is een korte parafrase in eigen woorden.
- Raden bij twijfel over de speler, de duur van een schorsing of de speeldag: zet het dan bij ONBEVESTIGD.
