// Gedeelde referentiedata en helper-functies voor de FDR-tool: teams, fixtures, uitgestelde
// wedstrijden, rating-kleuren, en de fixture-rekenlogica die zowel de hoofdtabel (FDRTab) als de
// mini-fixture-badges (MiniFixtureBadge: Spelers, Team Planner, de spelers- en clubkaart) nodig hebben.
// Bevat bewust GEEN JSX (zie gwHeaderCells/gwOptionElements in FDRTool.jsx/FDRTab.jsx) — dit is een
// plain .js-bestand en Vite/esbuild parsen JSX-syntax enkel in .jsx-bestanden.

export const TEAMS = [
  { code: 'AND', name: 'Anderlecht' },
  { code: 'ANT', name: 'Antwerp' },
  { code: 'BEV', name: 'SK Beveren' },
  { code: 'CER', name: 'Cercle Brugge' },
  { code: 'CHA', name: 'Charleroi' },
  { code: 'CLU', name: 'Club Brugge' },
  { code: 'GNK', name: 'Genk' },
  { code: 'GNT', name: 'Gent' },
  { code: 'KOR', name: 'KV Kortrijk' },
  { code: 'KVM', name: 'KV Mechelen' },
  { code: 'LLV', name: 'RAAL La Louvière' },
  { code: 'LOM', name: 'Lommel SK' },
  { code: 'OHL', name: 'OH Leuven' },
  { code: 'STA', name: 'Standard' },
  { code: 'STV', name: 'Sint-Truiden' },
  { code: 'USG', name: 'Union SG' },
  { code: 'WES', name: 'Westerlo' },
  { code: 'ZWA', name: 'Zulte Waregem' },
];

// De volledige kalender, GW1 t/m GW34, per team op array-index 0..33. Formaat per cel:
// "TEGENSTANDER-H" (thuis) of "TEGENSTANDER-A" (uit); een array i.p.v. een string betekent een dubbele
// speeldag (zie isDoubleGameweek hieronder). De // GW-markers achter elke regel zijn er enkel om bij
// het handmatig nakijken niet te hoeven tellen — index 0 blijft GW1.
//
// GW9-34 toegevoegd na de interlandbreak van september 2026, uit de officiële kalender. Gecontroleerd
// bij het invoeren: 306 wedstrijden, elk duel exact één keer thuis en één keer uit, elk team 17 thuis
// en 17 uit, en per speeldag negen thuisploegen. Uitgestelde wedstrijden kunnen dit later alsnog
// doorbreken (een blanco of een dubbele speeldag) — zie POSTPONED verderop voor hoe dat wordt gemeld.
export const FIXTURES = {
  // AND-KOR (GW3) is door de Europese voorrondes uitgesteld naar GW4, waar het een dubbele speeldag
  // (DGW) wordt naast de oorspronkelijke GW4-tegenstander. De GW3-cel zelf blijft hieronder ongewijzigd
  // staan (nog altijd 'KOR-H'/'AND-A') — die rendert als "/" doordat de key in POSTPONED zit, zie verderop.
  AND: [
    'LLV-H','BEV-A','KOR-H', ['USG-A','KOR-H'], 'GNK-H','KVM-A','ZWA-H','CER-A', // GW1-8
    'GNT-A','WES-H','CLU-A','OHL-H','ANT-A','CHA-H','STA-A','STV-H', // GW9-16
    'LOM-A','KOR-A','GNT-H','OHL-A','KVM-H','ZWA-A','CLU-H','WES-A', // GW17-24
    'LOM-H','STA-H','GNK-A','BEV-H','CHA-A','CER-H','STV-A','USG-H', // GW25-32
    'ANT-H','LLV-A', // GW33-34
  ],
  ANT: [
    'BEV-H','KOR-A','GNK-H','STV-H','STA-A','CLU-A','USG-H','WES-A', // GW1-8
    'CHA-H','CER-A','LOM-H','ZWA-A','AND-H','LLV-A','OHL-H','GNT-A', // GW9-16
    'KVM-H','CHA-A','CLU-H','GNK-A','KOR-H','OHL-A','ZWA-H','STV-A', // GW17-24
    'LLV-H','LOM-A','BEV-A','CER-H','USG-A','GNT-H','KVM-A','STA-H', // GW25-32
    'AND-A','WES-H', // GW33-34
  ],
  CER: [
    'STA-A','STV-H','CLU-A','LOM-H','GNT-H','OHL-A','CHA-A','AND-H', // GW1-8
    'USG-A','ANT-H','LLV-A','WES-H','KVM-H','BEV-A','ZWA-H','KOR-A', // GW9-16
    'GNK-H','GNT-A','STA-H','KVM-A','CHA-H','STV-A','OHL-H','ZWA-A', // GW17-24
    'USG-H','WES-A','LLV-H','ANT-A','KOR-H','AND-A','CLU-H','GNK-A', // GW25-32
    'BEV-H','LOM-A', // GW33-34
  ],
  CHA: [
    'OHL-H','LOM-A','KVM-H','KOR-A','USG-H','ZWA-A','CER-H','STA-A', // GW1-8
    'ANT-A','LLV-H','WES-A','STV-H','BEV-H','AND-A','GNK-H','CLU-A', // GW9-16
    'GNT-H','ANT-H','LLV-A','WES-H','CER-A','STA-H','BEV-A','GNT-A', // GW17-24
    'CLU-H','KVM-A','LOM-H','STV-A','AND-H','GNK-A','ZWA-H','OHL-A', // GW25-32
    'KOR-H','USG-A', // GW33-34
  ],
  CLU: [
    'KOR-H','OHL-A','CER-H','GNT-A','LOM-A','ANT-H','GNK-H','LLV-A', // GW1-8
    'STV-H','ZWA-A','AND-H','KVM-A','STA-A','WES-H','USG-A','CHA-H', // GW9-16
    'BEV-A','LLV-H','ANT-A',['STA-H','LLV-H'],'WES-A','LOM-H','AND-A','BEV-H', // GW17-24
    'CHA-A','GNT-H','KOR-A','OHL-H','GNK-A','USG-H','CER-A','KVM-H', // GW25-32
    'STV-A','ZWA-H', // GW33-34
  ],
  GNK: [
    'ZWA-A','WES-H','ANT-A','BEV-H','AND-A','GNT-H','CLU-A','KOR-H', // GW1-8
    'STA-H','KVM-A','USG-A','LLV-H','STV-A','OHL-H','CHA-A','LOM-H', // GW9-16
    'CER-A','ZWA-H','WES-A','ANT-H','BEV-A','KOR-A','USG-H','OHL-A', // GW17-24
    'STV-H','LLV-A','AND-H','LOM-A','CLU-H','CHA-H','GNT-A','CER-H', // GW25-32
    'STA-A','KVM-H', // GW33-34
  ],
  // GNT-OHL (GW3) is definitief uitgesteld naar GW4 (3 september) — zelfde patroon als AND-KOR hierboven.
  GNT: [
    'KVM-H','LLV-A','OHL-H', ['CLU-H','OHL-H'], 'CER-A','GNK-A','STA-H','ZWA-A', // GW1-8
    'AND-H','LOM-A','KOR-H','BEV-A','USG-A','STV-H','WES-A','ANT-H', // GW9-16
    'CHA-A','CER-H','AND-A','BEV-H','STV-A','LLV-H','STA-A','CHA-H', // GW17-24
    'ZWA-H','CLU-A','WES-H','KVM-A','LOM-H','ANT-A','GNK-H','KOR-A', // GW25-32
    'USG-H','OHL-A', // GW33-34
  ],
  // KOR-KVM (GW9) is afgelast en verplaatst naar woensdag 4 november, dus naar GW10, waar het een DGW
  // wordt naast de oorspronkelijke GW10-tegenstander — zelfde patroon als AND-KOR hierboven.
  KOR: [
    'CLU-A','ANT-H','AND-A', ['CHA-H','AND-A'], 'ZWA-H','LLV-A','BEV-H','GNK-A', // GW1-8
    'KVM-H', ['STA-A','KVM-H'],'GNT-A','USG-H','OHL-A','LOM-H','STV-A','CER-H', // GW9-16
    'WES-A','AND-H','BEV-A','LLV-H','ANT-A','GNK-H','LOM-A','KVM-A', // GW17-24
    'OHL-H','ZWA-A','CLU-H','STA-H','CER-A','WES-H','USG-A','GNT-H', // GW25-32
    'CHA-A','STV-H', // GW33-34
  ],
  // KOR-KVM (GW9) → DGW in GW10, zie KOR hierboven.
  KVM: [
    'GNT-A','STA-H','CHA-A','LLV-A','WES-H','AND-H','LOM-A','STV-H', // GW1-8
    'KOR-A', ['GNK-H','KOR-A'], 'OHL-A','CLU-H','CER-A','USG-H','BEV-A','ZWA-H', // GW9-16
    'ANT-A','LOM-H','STV-A','CER-H','AND-A','BEV-H','WES-A','KOR-H', // GW17-24
    'STA-A','CHA-H','USG-A','GNT-H','LLV-H','ZWA-A','ANT-H','CLU-A', // GW25-32
    'OHL-H','GNK-A', // GW33-34
  ],
  LOM: [
    'STV-A','CHA-H','WES-H','CER-A','CLU-H','USG-A','KVM-H','BEV-A', // GW1-8
    'OHL-A','GNT-H','ANT-A','STA-H','ZWA-H','KOR-A','LLV-H','GNK-A', // GW9-16
    'AND-H','KVM-A','OHL-H','ZWA-A','USG-H','CLU-A','KOR-H','LLV-A', // GW17-24
    'AND-A','ANT-H','CHA-A','GNK-H','GNT-A','STV-H','STA-A','BEV-H', // GW25-32
    'WES-A','CER-H', // GW33-34
  ],
  OHL: [
    'CHA-A','CLU-H','GNT-A', ['STA-H','GNT-A'], 'BEV-A','CER-H','LLV-H','USG-A', // GW1-8
    'LOM-H','STV-A','KVM-H','AND-A','KOR-H','GNK-A','ANT-A','WES-H', // GW9-16
    'ZWA-A','STV-H','LOM-A','AND-H','LLV-A','ANT-H','CER-A','GNK-H', // GW17-24
    'KOR-A','USG-H','ZWA-H','CLU-A','STA-A','BEV-H','WES-A','CHA-H', // GW25-32
    'KVM-A','GNT-H', // GW33-34
  ],
  LLV: [
    'AND-A','GNT-H','STA-A','KVM-H','STV-A','KOR-H','OHL-A','CLU-H', // GW1-8
    'ZWA-H','CHA-A','CER-H','GNK-A','WES-A','ANT-H','LOM-A','BEV-H', // GW9-16
    'USG-A','CLU-A','CHA-H',['KOR-A','CLU-A'],'OHL-H','GNT-A','STV-H','LOM-H', // GW17-24
    'ANT-A','GNK-H','CER-A','USG-H','KVM-A','STA-H','BEV-A','WES-H', // GW25-32
    'ZWA-A','AND-H', // GW33-34
  ],
  BEV: [
    'ANT-A','AND-H','ZWA-A','GNK-A','OHL-H','STV-H','KOR-A','LOM-H', // GW1-8
    'WES-A','USG-H','STA-A','GNT-H','CHA-A','CER-H','KVM-H','LLV-A', // GW9-16
    'CLU-H','USG-A','KOR-H','GNT-A','GNK-H','KVM-A','CHA-H','CLU-A', // GW17-24
    'WES-H','STV-A','ANT-H','AND-A','ZWA-H','OHL-A','LLV-H','LOM-A', // GW25-32
    'CER-A','STA-H', // GW33-34
  ],
  // GW4 (index 3) is voor STV en USG een dubbele speeldag (DGW): zie isDoubleGameweek() hieronder.
  STV: [
    'LOM-H','CER-A','USG-H', ['ANT-A','USG-H'], 'LLV-H','BEV-A','WES-H','KVM-A', // GW1-8
    'CLU-A','OHL-H','ZWA-H','CHA-A','GNK-H','GNT-A','KOR-H','AND-A', // GW9-16
    'STA-H','OHL-A','KVM-H','USG-A','GNT-H','CER-H','LLV-A','ANT-H', // GW17-24
    'GNK-A','BEV-H','STA-A','CHA-H','WES-A','LOM-A','AND-H','ZWA-A', // GW25-32
    'CLU-H','KOR-A', // GW33-34
  ],
  STA: [
    'CER-H','KVM-A','LLV-H','OHL-A','ANT-H','WES-A','GNT-A','CHA-H', // GW1-8
    'GNK-A','KOR-H','BEV-H','LOM-A','CLU-H','ZWA-A','AND-H','USG-H', // GW9-16
    'STV-A','WES-H','CER-A','CLU-A','ZWA-H','CHA-A','GNT-H','USG-A', // GW17-24
    'KVM-H','AND-A','STV-H','KOR-A','OHL-H','LLV-A','LOM-H','ANT-A', // GW25-32
    'GNK-H','BEV-A', // GW33-34
  ],
  USG: [
    'WES-A','ZWA-H','STV-A', ['AND-H','STV-A'], 'CHA-A','LOM-H','ANT-A','OHL-H', // GW1-8
    'CER-H','BEV-A','GNK-H','KOR-A','GNT-H','KVM-A','CLU-H','STA-A', // GW9-16
    'LLV-H','BEV-H','ZWA-A','STV-H','LOM-A','WES-H','GNK-A','STA-H', // GW17-24
    'CER-A','OHL-A','KVM-H','LLV-A','ANT-H','CLU-A','KOR-H','AND-A', // GW25-32
    'GNT-A','CHA-H', // GW33-34
  ],
  WES: [
    'USG-H','GNK-A','LOM-A','ZWA-H','KVM-A','STA-H','STV-A','ANT-H', // GW1-8
    'BEV-H','AND-A','CHA-H','CER-A','LLV-H','CLU-A','GNT-H','OHL-A', // GW9-16
    'KOR-H','STA-A','GNK-H','CHA-A','CLU-H','USG-A','KVM-H','AND-H', // GW17-24
    'BEV-A','CER-H','GNT-A','ZWA-A','STV-H','KOR-A','OHL-H','LLV-A', // GW25-32
    'LOM-H','ANT-A', // GW33-34
  ],
  ZWA: [
    'GNK-H','USG-A','BEV-H','WES-A','KOR-A','CHA-H','AND-A','GNT-H', // GW1-8
    'LLV-A','CLU-H','STV-A','ANT-H','LOM-A','STA-H','CER-A','KVM-A', // GW9-16
    'OHL-H','GNK-A','USG-H','LOM-H','STA-A','AND-H','ANT-A','CER-H', // GW17-24
    'GNT-A','KOR-H','OHL-A','WES-H','BEV-A','KVM-H','CHA-A','STV-H', // GW25-32
    'LLV-H','CLU-A', // GW33-34
  ],
};

// Een fixture-entry in FIXTURES is normaal een string ("OPP-VENUE" — één wedstrijd). Voor een dubbele
// speeldag (DGW) is diezelfde positie in plaats daarvan een ARRAY van zulke strings, bv. ['ANT-A','USG-H'].
// Dit zijn de enige twee plekken die dat onderscheid maken — alle andere code roept isDoubleGameweek()/
// getFixtureLegs() aan i.p.v. zelf te controleren of iets een array is. Om een nieuwe DGW toe te voegen:
// vervang de betreffende FIXTURES-positie door een array van 2+ "OPP-VENUE"-strings, verder niets.
export function isDoubleGameweek(fixtureEntry) {
  return Array.isArray(fixtureEntry);
}

// Normaliseert een fixture-entry naar een array van "OPP-VENUE"-strings: [fixture] voor een enkele
// speeldag, of de array zelf voor een DGW. Zo kan alle downstream-code (getFixtureInfo, getFixtureScores)
// hetzelfde .map()-patroon gebruiken ongeacht of het om 1 of meerdere wedstrijden gaat.
export function getFixtureLegs(fixtureEntry) {
  return isDoubleGameweek(fixtureEntry) ? fixtureEntry : [fixtureEntry];
}

export const POSTPONED = new Set([
  'STV-3', // Sint-Truiden vs Union SG, GW3 — uitgesteld naar 2 september
  'USG-3', // Union SG vs Sint-Truiden, GW3 — uitgesteld naar 2 september
  'AND-3', // Anderlecht vs Kortrijk, GW3 — uitgesteld naar 3 september (Europese voorrondes)
  'KOR-3', // Kortrijk vs Anderlecht, GW3 — uitgesteld naar 3 september (Europese voorrondes)
  'GNT-3', // Gent vs OH Leuven, GW3 — uitgesteld naar 3 september (Europese voorrondes)
  'OHL-3', // OH Leuven vs Gent, GW3 — uitgesteld naar 3 september (Europese voorrondes)
  'KOR-9', // Kortrijk vs KV Mechelen, GW9 — afgelast, verplaatst naar 4 november (GW10)
  'KVM-9', // KV Mechelen vs Kortrijk, GW9 — zelfde wedstrijd, andere kant
  'CLU-18', // Club Brugge vs RAAL La Louvière, GW18 — verplaatst naar dinsdag 9 februari 2027 (Europees programma)
  'LLV-18', // RAAL La Louvière vs Club Brugge, GW18 — zelfde wedstrijd, andere kant
]);
// Datum waarnaar uitgestelde wedstrijden verplaatst zijn (JJJJ-MM-DD), per teamcode-onafhankelijke
// (gesorteerde) paar-key — niet elke POSTPONED-wedstrijd valt op dezelfde datum. De zin in de tooltip
// wordt per taal opgebouwd in src/postponed.js.
export const POSTPONED_DATES = {
  'STV-USG': '2026-09-02',
  'AND-KOR': '2026-09-03',
  'GNT-OHL': '2026-09-03',
  'KOR-KVM': '2026-11-04',
  'CLU-LLV': '2027-02-09',
};
// Reden van het uitstel als sleutel (vertaald via 'fixture.reason.<sleutel>' in src/i18n.js), zelfde
// paar-key. Ontbreekt een paar, dan vermeldt de tooltip enkel de nieuwe datum. Bestaande sleutels:
// 'europe' (wegens de Europese voorrondes).
export const POSTPONED_REASONS = {
  'STV-USG': 'europe',
  'AND-KOR': 'europe',
  'GNT-OHL': 'europe',
  'CLU-LLV': 'europeBrugge',
};

// Nog niet zeker uitgesteld — kan verschuiven afhankelijk van Europese kwalificatie. Zelfde key-structuur als POSTPONED.
// USG-LOM (GW6) stond hier (afhankelijk van Union SG's Europees programma), maar is intussen bevestigd
// door te gaan zoals gepland — vandaar leeg i.p.v. verwijderd: dit blijft het mechanisme voor een
// volgende, nog onzekere wedstrijd.
export const POSSIBLY_POSTPONED = new Set([
  'GNT-14', // Gent vs Sint-Truiden, GW14 — kan schuiven door Gents Europese programma
  'STV-14', // Sint-Truiden vs Gent, GW14 — zelfde wedstrijd, andere kant
]);

// Eén reden per wedstrijd, opgezocht via een teamcode-onafhankelijke (gesorteerde) paar-key.
// reason: 'europeClub' (door de Europese wedstrijd van `club`) of 'europe' (door het Europese
// programma, ook de standaard als een paar hier ontbreekt). De zin staat in src/i18n.js.
export const POSSIBLY_POSTPONED_REASONS = {
  'GNT-STV': { reason: 'europeClub', club: 'GNT' },
};

export const DEFAULT_RATINGS = {
  LOM: 2, KOR: 1, BEV: 1,
  ZWA: 2, OHL: 2, CER: 2, LLV: 1,
  STA: 3, KVM: 2, WES: 3, CHA: 4, ANT: 2, STV: 3,
  GNK: 4, AND: 4, GNT: 4,
  USG: 5, CLU: 5,
};

// De standaard die live stond vóór de laatste aanpassing (vóór november 2026: ZWA 3, CHA 3). Enkel
// gebruikt bij de eenmalige migratie van de oude ratings-opslag (src/fdrRatings.js): wie een club
// bewaarde met de toen geldende standaard, paste die club niet zelf aan en krijgt nu de nieuwe waarde.
// Pas je DEFAULT_RATINGS later opnieuw aan, dan hoeft hier niets te veranderen: de nieuwe opslag
// bewaart enkel nog echte afwijkingen.
export const PREVIOUS_DEFAULT_RATINGS = {
  ...DEFAULT_RATINGS,
  ZWA: 3, CHA: 3,
};

// Thuisvoordeel staat standaard overal uit — per team aan/uit-schakelbaar, los van de sterkte-rating zelf.
export const DEFAULT_HOME_ADVANTAGE = Object.fromEntries(TEAMS.map(t => [t.code, false]));

export const RATING_STYLE = {
  1: { bg: '#1F7A4D', text: '#EAFBF1', label: 'Makkelijkst' },
  2: { bg: '#5BAE7A', text: '#0B2E1B', label: 'Makkelijk' },
  3: { bg: '#E8C547', text: '#3D2E00', label: 'Gemiddeld' },
  4: { bg: '#E08A3E', text: '#2E1500', label: 'Moeilijk' },
  // Wit i.p.v. het vroegere #FBEAE7: dat haalde maar 4.44:1 op deze rode achtergrond en zakte
  // daarmee net onder de WCAG AA-drempel (4.5:1) voor de kleine celtekst. #FFFFFF geeft 5.17:1.
  5: { bg: '#C2402C', text: '#FFFFFF', label: 'Moeilijkst' },
};

export const GW_COUNT = 34;

// Hoeveel speeldagen de hoofdtabel, "Beste fixture runs", "Vergelijk teams" en de watchlist standaard
// tonen, gerekend VANAF de huidige speeldag. Het eindpunt zelf is afgeleid (DEFAULT_GW_HORIZON_END,
// onderaan dit bestand na CURRENT_GW) en schuift dus elke week mee, zonder dat hier iets moet wijzigen.
//
// Waarom acht en niet het hele seizoen: tot GW7 was dit een vast eindpunt (GW7), omdat iedereen daarna
// onbeperkte gratis transfers kreeg en verder kijken zinloos was. Die grens is voorbij; er staan nu 34
// speeldagen in FIXTURES. Alle 27 resterende kolommen tegelijk tonen maakt de tabel onleesbaar breed
// (ze scrollt horizontaal, dus je ziet er nooit meer dan een handvol tegelijk) en is ook planmatig
// weinig waard — zo ver vooruit veranderen blessures, vorm en ratings alles nog. Acht kolommen is
// precies de breedte waarop de tabel vandaag al staat (zie --fdr-table-slot in src/tabs/FDRTab.css) en ongeveer twee
// maanden vooruit: ver genoeg voor transferplanning, kort genoeg om te lezen. Wie verder wil kijken,
// zet de selector gewoon op GW34.
export const DEFAULT_GW_HORIZON_LENGTH = 8;

export const MINILEAGUE_CODE = '19WN75';

// --- Gameweek-deadlines (enige handmatig bij te werken bron van waarheid voor "waar staan we") ---
//
// ISO-8601 mét expliciete offset (+02:00 = CEST, geldig voor augustus/september 2026). Eén échte
// datum per GW i.p.v. een kant-en-klare tekst: daaruit leiden we nu zowel de weergavestring
// (formatGwDeadline) als de "huidige" gameweek (CURRENT_GW) én de aftelklok in de header af. Vroeger
// stonden CURRENT_GW en de deadline-teksten als aparte, handmatig te synchroniseren constanten —
// precies daardoor kon de site "GW3" tonen terwijl een ander onderdeel nog op GW2 stond. Werk enkel
// dit object bij; al de rest volgt vanzelf.
//
// De deadline is het aftrapuur van de eerste wedstrijd van de speeldag. GW1 t/m GW26 zijn gekend;
// GW27-34 ontbreken gewoon, en een ontbrekende sleutel geeft null uit getGwDeadlineDate() en een lege
// string uit formatGwDeadline(). De site toont dan geen deadline en geen aftelklok i.p.v. een
// verzonnen datum. Aanvullen is genoeg: CURRENT_GW en de aftelklok volgen vanzelf.
export const GW_DEADLINE_ISO = {
  1: '2026-08-07T20:45:00+02:00',
  2: '2026-08-14T20:45:00+02:00',
  3: '2026-08-21T20:45:00+02:00',
  4: '2026-08-28T20:45:00+02:00',
  5: '2026-09-04T20:45:00+02:00',
  6: '2026-09-11T20:45:00+02:00',
  7: '2026-09-18T20:45:00+02:00',
  // Vanaf hier de kalender van na de interlandbreak. Let op de offset: de zomertijd eindigt op zondag
  // 25 oktober 2026, dus GW8 en GW9 staan nog op +02:00 (CEST) en alles daarna op +01:00 (CET). Eén
  // verkeerde offset verschuift de aftelklok een uur zonder dat er iets zichtbaar fout lijkt.
  8: '2026-10-09T20:45:00+02:00',
  9: '2026-10-24T16:00:00+02:00',
  10: '2026-10-30T20:45:00+01:00',
  11: '2026-11-06T20:45:00+01:00',
  12: '2026-11-20T20:45:00+01:00',
  13: '2026-11-27T20:45:00+01:00',
  14: '2026-12-11T20:45:00+01:00',
  15: '2026-12-18T20:45:00+01:00',
  16: '2026-12-26T13:30:00+01:00', // zaterdagmiddag, geen vrijdagavond — tweede kerstdag
  17: '2027-01-15T20:45:00+01:00',
  // GW18-26: de kalender die de Pro League op 11 december 2026 bekendmaakte (tot de interlandbreak van
  // maart). Telkens het aftrapuur van de eerste wedstrijd (vrijdag 20:45, winteruur +01:00; de zomertijd
  // begint pas op 28 maart). Club Brugge - RAAL (GW18) is verplaatst naar dinsdag 9 februari en telt mee
  // in GW20 (zie POSTPONED). GW27-34 volgen na de kalenderupdate van 9 februari.
  18: '2027-01-22T20:45:00+01:00',
  19: '2027-01-29T20:45:00+01:00',
  20: '2027-02-05T20:45:00+01:00',
  21: '2027-02-12T20:45:00+01:00',
  22: '2027-02-19T20:45:00+01:00',
  23: '2027-02-26T20:45:00+01:00',
  24: '2027-03-05T20:45:00+01:00',
  25: '2027-03-12T20:45:00+01:00',
  26: '2027-03-19T20:45:00+01:00',
};

// Deadlines worden ALTIJD in Belgische tijd getoond, ongeacht waar de bezoeker zit. Een Fantasy Pro
// League-deadline is nu eenmaal een Belgisch tijdstip; iemand die vanuit een andere tijdzone kijkt
// heeft niets aan een omgerekende klok en zou een afwijkende tijd als een fout lezen. De aftelklok
// zelf is een tijdsduur en dus sowieso tijdzone-onafhankelijk.
const BELGIAN_TIME_ZONE = 'Europe/Brussels';

const deadlineFormatter = new Intl.DateTimeFormat('nl-BE', {
  timeZone: BELGIAN_TIME_ZONE,
  weekday: 'long', day: '2-digit', month: 'long',
  hour: '2-digit', minute: '2-digit', hour12: false,
});

// Geeft de Date van een GW-deadline, of null als die niet gekend is (GW8).
export function getGwDeadlineDate(gw) {
  const iso = GW_DEADLINE_ISO[gw];
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Nederlandse weergavestring ("vrijdag 21 augustus 20:45"), afgeleid uit de echte datum i.p.v.
// handmatig getypt. formatToParts i.p.v. format(): de exacte volgorde en scheidingstekens van de
// nl-BE-locale liggen niet vast tussen browsers/versies, en we willen precies dezelfde tekst als
// vroeger — niet "vrijdag 21 augustus om 20:45" of een variant met komma's.
export function formatGwDeadline(gw) {
  const date = getGwDeadlineDate(gw);
  if (!date) return '';
  const parts = Object.fromEntries(
    deadlineFormatter.formatToParts(date)
      .filter(p => p.type !== 'literal')
      .map(p => [p.type, p.value])
  );
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.hour}:${parts.minute}`;
}

// "Laatst bijgewerkt"-datum in de footer ("28 augustus 2026" / "28 août 2026").
//
// Geschiedenis van deze regel, want ze is twee keer om een goede reden veranderd:
//   1. Eerst een handmatige constante (LAST_UPDATED) — die liep stelselmatig achter zodra iemand
//      vergat ze bij te werken.
//   2. Daarna new Date(): nooit meer vergeten, maar de footer beweerde dan élke dag dat de site
//      "vandaag" bijgewerkt was, ook als er al twee weken niets veranderd was. Voor een tool waarvan
//      de hele waarde verse data is, is dat het duurste soort onjuistheid: het vertrouwenssignaal
//      klopt niet meer, en een bezoeker kan niet zien of de cijfers van deze of van vorige speeldag
//      zijn.
//   3. Nu de build-datum (__BUILD_DATE__, geïnjecteerd door Vite — zie vite.config.js). Die is
//      automatisch (dus nooit vergeten) én waar: een nieuwe deploy is precies het moment waarop de
//      data/inhoud van de site effectief verandert. In `vite dev` bestaat de constante niet, dan
//      vallen we terug op vandaag.
const LAST_UPDATED_FORMATTERS = {
  nl: new Intl.DateTimeFormat('nl-BE', { timeZone: BELGIAN_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' }),
  fr: new Intl.DateTimeFormat('fr-BE', { timeZone: BELGIAN_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' }),
  en: new Intl.DateTimeFormat('en-GB', { timeZone: BELGIAN_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' }),
};

// Losse functie i.p.v. een module-constante, zodat een ongeldige/ontbrekende __BUILD_DATE__ nooit een
// "Invalid Date" in de footer kan zetten.
function resolveLastUpdatedDate() {
  if (typeof __BUILD_DATE__ === 'string') {
    const parsed = new Date(__BUILD_DATE__);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function formatLastUpdatedLong(language) {
  const formatter = LAST_UPDATED_FORMATTERS[language] ?? LAST_UPDATED_FORMATTERS.nl;
  return formatter.format(resolveLastUpdatedDate());
}

// De eerste GW waarvan de deadline nog niet verstreken is — dát is de gameweek waar een bezoeker mee
// bezig is. Valt terug op GW_COUNT zodra alle gekende deadlines voorbij zijn. `now` is injecteerbaar
// zodat dit testbaar is en niet stiekem van de systeemklok afhangt.
export function resolveCurrentGw(now = new Date()) {
  let laatsteGekend = 0;
  for (let gw = 1; gw <= GW_COUNT; gw++) {
    const deadline = getGwDeadlineDate(gw);
    if (!deadline) continue;
    if (deadline.getTime() > now.getTime()) return gw;
    laatsteGekend = gw;
  }
  // Geen enkele deadline meer in de toekomst. Terugvallen op GW_COUNT was juist zolang er acht
  // speeldagen in dit bestand stonden, maar met 34 zou de site nu naar GW34 springen zodra de laatst
  // ingevulde deadline verstrijkt — en dat is precies de situatie tussen twee updates in. De speeldag
  // ná de laatste gekende deadline is het eerlijke antwoord: die is bezig of komt eraan.
  return Math.min(GW_COUNT, laatsteGekend + 1) || 1;
}

// Afgeleid i.p.v. handmatig ingesteld (zie resolveCurrentGw hierboven). Wordt één keer bij het laden
// van de module berekend — ruim genoeg voor een sessie, en de aftelklok in de header hertelt sowieso
// elke seconde zelf.
export const CURRENT_GW = resolveCurrentGw();

// --- Wekelijkse update van de spelersdatabank-sheet (statistieken voor Bonuspunten) ---
//
// De statistiek-kolommen in de spelersdatabank-sheet worden elke maandagmiddag na een speeldag
// automatisch bijgewerkt. De CSV zelf zegt niet tot welke GW de cijfers lopen, dus leiden we dat af
// uit GW_DEADLINE_ISO: een speeldag telt als "verwerkt" vanaf de maandag na zijn deadline om
// STATS_UPDATE_HOUR (Belgische tijd). Bewust wat ruim na de middag gekozen: springt het label te
// vroeg, dan beweert de tab een GW die nog niet in de cijfers zit; te laat kost enkel een paar uur.
// Weken zonder speeldag (interlandbreak) hebben geen deadline en dus ook geen update: het label
// blijft dan gewoon op de vorige GW staan.
const STATS_UPDATE_HOUR = 17;

const brusselsPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: BELGIAN_TIME_ZONE,
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
});

function brusselsParts(date) {
  return Object.fromEntries(
    brusselsPartsFormatter.formatToParts(date)
      .filter(p => p.type !== 'literal')
      .map(p => [p.type, Number(p.value)])
  );
}

// Een Belgisch kloktijdstip (jaar, maand 1-12, dag, uur) als Date, met de juiste zomer-/wintertijd.
// Eerst doen alsof het UTC is, dan corrigeren met het verschil dat Brussel op dat moment toont.
function brusselsWallTimeToDate(year, month, day, hour) {
  const guess = Date.UTC(year, month - 1, day, hour);
  const p = brusselsParts(new Date(guess));
  const shownAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return new Date(guess - (shownAsUtc - guess));
}

// Het moment waarop de sheet de cijfers van deze GW bevat: de eerste maandag ná de deadline (in
// Belgische tijd) om STATS_UPDATE_HOUR. Null als de deadline niet gekend is.
export function getStatsUpdateDate(gw) {
  const deadline = getGwDeadlineDate(gw);
  if (!deadline) return null;
  const p = brusselsParts(deadline);
  const weekday = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(); // 0 = zondag, 1 = maandag
  const daysToMonday = ((1 - weekday + 7) % 7) || 7;
  const monday = new Date(Date.UTC(p.year, p.month - 1, p.day + daysToMonday));
  return brusselsWallTimeToDate(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate(), STATS_UPDATE_HOUR);
}

// De laatste GW waarvan de maandag-update al voorbij is, of 0 als dat nog voor geen enkele GW zo is.
// `now` is injecteerbaar, net als bij resolveCurrentGw.
export function resolveStatsUpdatedGw(now = new Date()) {
  let laatste = 0;
  for (let gw = 1; gw <= GW_COUNT; gw++) {
    const update = getStatsUpdateDate(gw);
    if (update && update.getTime() <= now.getTime()) laatste = gw;
  }
  return laatste;
}

// Het eindpunt van de standaardhorizon: de huidige speeldag plus DEFAULT_GW_HORIZON_LENGTH - 1, nooit
// voorbij het einde van het seizoen. Afgeleid i.p.v. handmatig ingesteld, zodat het venster elke week
// vanzelf meeschuift — vroeger stond hier een vast getal (7) dat na elke speeldag opnieuw fout stond.
//
// Uitzondering: tot en met speeldag 19 (LAST_GW_BEFORE_FREE_WILDCARD) loopt de standaard altijd tot GW19,
// want vanaf GW20 is de wildcard gratis voor iedereen en kijkt niemand verder dan dat. Is GW19 voorbij,
// dan geldt weer het rollende venster.
export const LAST_GW_BEFORE_FREE_WILDCARD = 19;
export const DEFAULT_GW_HORIZON_END = CURRENT_GW <= LAST_GW_BEFORE_FREE_WILDCARD
  ? LAST_GW_BEFORE_FREE_WILDCARD
  : Math.min(GW_COUNT, CURRENT_GW + DEFAULT_GW_HORIZON_LENGTH - 1);

// Behouden voor bestaande aanroepers (Team Planner toont dit onder de GW-navigator): nu volledig
// afgeleid uit GW_DEADLINE_ISO i.p.v. een tweede, apart bij te werken lijst.
export const GW_DEADLINES = Object.fromEntries(
  Array.from({ length: GW_COUNT }, (_, i) => [i + 1, formatGwDeadline(i + 1)])
);

// De gameweek waarvoor de voorspelde opstellingen in predictedLineupsData.js gelden. Handmatig bij te
// werken samen met die data. Zolang deze waarde ACHTERLOOPT op CURRENT_GW toont de Predicted
// Lineups-tab een expliciete waarschuwing dat de opstellingen van een vorige speeldag zijn — zo kan
// verouderde team-info nooit meer stilzwijgend als actueel gepresenteerd worden.
export const PREDICTED_LINEUPS_GW = 14;

// Wanneer de Verwachte XI's voor een speeldag normaal online komen: de vrijdag vóór de deadline om
// 16:00 Belgische tijd. Valt de deadline zelf vóór vrijdag 16:00 (bv. een speeldag die al op
// donderdag begint), dan 3 uur vóór de deadline. Een afwijkend tijdstip zet je hieronder per GW, bv.
// { 14: '2026-12-04T12:00:00+01:00' }.
export const PREDICTED_LINEUPS_RELEASE_OVERRIDES = {};

// Belgische kloktijd (jaar, maand, dag, uur, minuut, weekdag) van een Date.
function brusselsWallClock(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: BELGIAN_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23',
    }).formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, p.value])
  );
  return {
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
    hour: Number(parts.hour), minute: Number(parts.minute),
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday),
  };
}

// Een Belgische kloktijd omzetten naar een echte Date (houdt rekening met zomer- en wintertijd).
function dateFromBrusselsWallClock(year, month, day, hour, minute) {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const wall = brusselsWallClock(new Date(guess));
  const offset = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute) - guess;
  return new Date(guess - offset);
}

export function getPredictedLineupsRelease(gw) {
  const override = PREDICTED_LINEUPS_RELEASE_OVERRIDES[gw];
  if (override) {
    const date = new Date(override);
    if (!Number.isNaN(date.getTime())) return date;
  }
  const deadline = getGwDeadlineDate(gw);
  if (!deadline) return null;
  const wall = brusselsWallClock(deadline);
  const daysBack = (wall.weekday - 5 + 7) % 7; // 5 = vrijdag
  const friday = new Date(Date.UTC(wall.year, wall.month - 1, wall.day - daysBack, 12));
  const release = dateFromBrusselsWallClock(friday.getUTCFullYear(), friday.getUTCMonth() + 1, friday.getUTCDate(), 16, 0);
  if (release.getTime() >= deadline.getTime()) return new Date(deadline.getTime() - 3 * 60 * 60 * 1000);
  return release;
}

// TEAMS is al alfabetisch op code — eenmalig gesorteerde kopie voor UI-lijsten die dat expliciet willen.
export const TEAMS_ALPHA = [...TEAMS].sort((a, b) => a.code.localeCompare(b.code));
export const GW_INDEXES = Array.from({ length: GW_COUNT }, (_, i) => i);

export function average(numbers) {
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

// Effectieve rating van een tegenstander voor één fixture: de basis-sterkte, eventueel verhoogd
// door Thuisvoordeel. Dit vervangt de vroegere simpele "ratings[opp] ?? 3"-lookup overal waar de
// moeilijkheidsgraad van een fixture bepaald wordt (celkleur, tooltip, gemiddelde-berekeningen).
export function getEffectiveRating(opp, venue, ratings, homeAdvantage) {
  const base = ratings[opp] ?? 3;
  // Thuisvoordeel telt alléén mee wanneer de tegenstander (opp) thuis speelt tegen de rij-team
  // (venue 'A'), én enkel als de tegenstander zélf de toggle heeft aangezet. Venue 'H' verandert nooit.
  if (venue === 'A' && homeAdvantage[opp]) {
    return Math.min(base + 1, 5);
  }
  return base;
}

export function getFixtureScores(teamCode, fixtures, ratings, homeAdvantage, startGW) {
  return fixtures.map((f, idx) => {
    const gwNumber = startGW + idx;
    if (POSTPONED.has(`${teamCode}-${gwNumber}`)) return 5; // gemiste speeldag = nadeel, telt als moeilijkst
    // DGW = altijd de gunstigste rating in gemiddelde-berekeningen: een extra speeldag levert altijd
    // extra puntenkansen op, ongeacht wie de tegenstanders zijn. Geldt voor elke plek die het gemiddelde
    // berekent (teamAvgDifficulty, bestRuns), want die lopen allebei via deze functie.
    if (isDoubleGameweek(f)) return 1;
    const [opp, venue] = f.split('-');
    return getEffectiveRating(opp, venue, ratings, homeAdvantage);
  });
}

export function splitHomeAway(teamCode, opp, venue) {
  const team = TEAMS.find(t => t.code === teamCode)?.name ?? teamCode;
  const oppTeam = TEAMS.find(t => t.code === opp)?.name ?? opp;
  return venue === 'H' ? [team, oppTeam] : [oppTeam, team];
}

// De tooltipteksten voor (mogelijk) uitgestelde wedstrijden staan sinds de functionaliteitsrework in
// src/postponed.js: ze zijn per taal, en dus geen vaste Nederlandse zin meer. getFixtureInfo geeft
// daarom enkel de gegevens mee (teamCode, opp, venue, isPostponed, ...).

export function getFixtureInfo(teamCode, fixture, gwNumber, ratings, homeAdvantage) {
  const key = `${teamCode}-${gwNumber}`;
  const isPostponed = POSTPONED.has(key);
  const isPossiblyPostponed = !isPostponed && POSSIBLY_POSTPONED.has(key);

  // DGW-tak: levert meerdere "legs" (elk hun eigen opp/venue/style) i.p.v. één opp/venue/style.
  // POSTPONED/POSSIBLY_POSTPONED werken op het niveau van de hele speeldag (key = teamCode-gwNumber),
  // niet per individuele wedstrijd binnen een DGW. Een POSTPONED DGW-speeldag valt daarom door naar het
  // enkele-GW-pad hieronder en gedraagt zich als een normale uitgestelde cel (legs worden genegeerd).
  // Tooltips voor mogelijk-uitgesteld tonen we bewust niet op DGW-cellen: 2 tegenstanders passen niet in
  // 1 reden-tekst, en de cel toont z'n eigen twee kleurvakjes al als visueel signaal.
  if (isDoubleGameweek(fixture) && !isPostponed) {
    const legs = getFixtureLegs(fixture).map(f => {
      const [opp, venue] = f.split('-');
      // `rating` (1-5) gaat mee naast `style`: de cel toont de moeilijkheid vandaag enkel via de
      // achtergrondkleur, en kleur alleen is geen toegankelijke drager (kleurenblindheid, screenreaders).
      // FDRTab.jsx rendert er het cijfer en het aria-label mee; zie de toelichting bij FixtureCell daar.
      const rating = getEffectiveRating(opp, venue, ratings, homeAdvantage);
      return { opp, venue, rating, style: RATING_STYLE[rating] };
    });
    return {
      isDoubleGameweek: true, legs, teamCode, gw: gwNumber,
      isPostponed: false, isPossiblyPostponed,
    };
  }

  // Enkele-GW-pad (bestaand gedrag). getFixtureLegs(...)[0] pakt bij een (toevallig) POSTPONED DGW de
  // eerste wedstrijd, zodat de "was het tegen wie"-tooltiptekst nog altijd zinvol is.
  const [opp, venue] = getFixtureLegs(fixture)[0].split('-');
  const rating = isPostponed ? null : getEffectiveRating(opp, venue, ratings, homeAdvantage);
  const style = rating === null ? null : RATING_STYLE[rating];
  // gw: voor de aftraptijd in de tooltip (spec F4, zie FdrCell).
  return { isDoubleGameweek: false, teamCode, gw: gwNumber, opp, venue, rating, isPostponed, isPossiblyPostponed, style };
}

// --- Team Planner: spelregels voor de 15-koppige selectie (Fase 1, handmatige invoer) ---

// Positie-volgorde (canoniek — TEAM_PLANNER_SLOT_POSITIONS hieronder en de veld-lay-out in
// TeamPlannerTab.jsx gebruiken deze volgorde; de veld-lay-out zelf gebruikt lokaal een omgekeerde
// volgorde daar).
export const POSITIONS = ['GK', 'DEF', 'MID', 'FWD'];

// Vereist aantal spelers per positie voor een geldige 15-koppige selectie.
export const POSITION_REQUIREMENTS = { GK: 2, DEF: 5, MID: 5, FWD: 3 };

// Vaste positie per slot-index (0-14): de eerste 2 slots zijn altijd GK, de volgende 5 altijd DEF,
// enzovoort — POSITION_REQUIREMENTS'  aantallen liggen toch al vast, dus de gebruiker hoeft de
// positie niet meer zelf te kiezen per speler (voorheen een dropdown in TeamPlannerTab.jsx).
export const TEAM_PLANNER_SLOT_POSITIONS = POSITIONS.flatMap(pos => Array(POSITION_REQUIREMENTS[pos]).fill(pos));

export const TEAM_PLANNER_SQUAD_SIZE = 15;
export const TEAM_PLANNER_BUDGET = 100; // in miljoenen, zelfde eenheid als de watchlist-prijzen
export const TEAM_PLANNER_MAX_PER_CLUB = 3;

// Aantal bankspelers per GW (15 - 11 basisspelers). Bank-samenstelling is per GW instelbaar.
export const TEAM_PLANNER_BENCH_SIZE = 4;

// Geldige formaties als [DEF, MID, FWD]-telling onder de basisploeg (GK is altijd 1, niet in de tripel).
export const VALID_FORMATIONS = [
  [3, 4, 3], [3, 5, 2], [4, 3, 3], [4, 4, 2], [4, 5, 1], [5, 3, 2], [5, 4, 1],
];

// --- Team Planner: transfer-budget (gratis transfers + puntenkost), FPL-stijl ---

// Max. aantal gratis transfers dat tegelijk kan opgestapeld staan.
export const TEAM_PLANNER_FREE_TRANSFER_CAP = 3;
// Puntenkost per transfer die BOVEN het gratis aantal in een GW gemaakt wordt.
export const TEAM_PLANNER_TRANSFER_PENALTY = 4;

// Speeldagen waarop iedereen automatisch een geactiveerde Recharge heeft, zonder er een booster aan
// te moeten opofferen. Stond hier vroeger als `gw === GW_COUNT`: met acht speeldagen in het bestand
// wees dat toevallig naar GW8, maar met de volledige kalender zou het GW34 aanwijzen — en de laatste
// speeldag van het seizoen is géén Recharge-GW. Nu expliciet opgesomd i.p.v. afgeleid.
export const AUTO_RECHARGE_GWS = new Set([8, 20, 27]);

// Is Recharge actief op GW `gw`? Dit is de ENIGE plek waar deze regel bepaald wordt — zowel de UI
// (bv. de Recharge-banner/het Recharge-icoontje in TeamPlannerTab.jsx) als de transfer-budget-
// berekening hieronder roepen dit aan, in plaats van de voorwaarde los te herhalen. Zo kan de "wat
// telt als een Recharge-GW"-regel nooit op twee plekken uit sync raken.
export function isRechargeActiveForGw(boosters, gw) {
  return boosters.recharge === gw || AUTO_RECHARGE_GWS.has(gw);
}

// Na de zomerstop kreeg iedereen vanaf GW8 al zijn boosters opnieuw: elk 1× in GW1-7 en elk 1× vanaf GW8.
// Een booster die in de eerste periode (vóór GW8) is opgeslagen, telt dus niet als verbruikt voor een
// speeldag vanaf GW8. De opslag houdt per booster één speeldag bij; dit is de enige plek die bepaalt
// of die speeldag in dezelfde periode valt als `gw`.
export const BOOSTER_RESET_GW = 8;
export function usedBoosterGwFor(boosters, key, gw) {
  const used = boosters[key];
  if (used == null) return null;
  return (used >= BOOSTER_RESET_GW) === (gw >= BOOSTER_RESET_GW) ? used : null;
}

// Berekent, voor elke GW2..GW_COUNT, hoeveel gratis transfers de gebruiker had opgebouwd VOOR die GW
// begon (freeAvailable), hoeveel transfers hij er effectief in gebruikte (used), en welke puntenkost
// dat opleverde (pointsCost). Puur afgeleid van reeds bestaande state (transferHistory + boosters,
// beide al elders de bron van waarheid) — geen eigen parallelle telling, dus dit kan nooit uit sync
// raken met wat de Transfers-sectie of de Recharge-status effectief tonen. Herberekent vanzelf zodra
// de aanroeper (useMemo in FDRTool.jsx) een gewijzigde transferHistory/boosters doorgeeft.
//
// Spelregels (FPL-stijl, bevestigd door de gebruiker — LET OP bij latere aanpassingen, dit is subtiel):
// - GW1 is de initiële teamopbouw, geen "echte" transfers in de zin van dit systeem — volledig
//   buiten dit budget gehouden (geen entry in de teruggegeven map, geen invloed op GW2's startsaldo).
// - Vanaf GW2: elke GW +1 nieuwe gratis transfer, opstapelend tot een plafond van
//   TEAM_PLANNER_FREE_TRANSFER_CAP. GW2 zelf start dus met exact 1 gratis transfer.
// - Elke transfer BOVEN het op dat moment gratis aantal in een GW kost TEAM_PLANNER_TRANSFER_PENALTY
//   punten per extra transfer.
// - Een Recharge-GW (zie isRechargeActiveForGw hierboven) maakt transfers die GW volledig gratis
//   (pointsCost altijd 0, ongeacht hoeveel transfers er gebeurden), MAAR "bespaar je geen transfer":
//   het gratis-saldo waarmee je de Recharge-GW inging blijft ONGEWIJZIGD staan voor de GW erna — die
//   Recharge-GW telt simpelweg niet mee in de opbouw-rekening, alsof hij was overgeslagen (net zoals
//   een wildcard/free hit-chip in echte FPL geen extra vrije transfer oplevert of kost).
//
// Startpunt en ijkpunten (FUNCTIONALITEIT_SPEC C1), via `options`:
// - startGw 1 (standaard): de regel hierboven, GW2 begint met 1 gratis transfer.
// - startGw > 1 (wie zijn team pas later invult): de startspeeldag zelf begint met startFreeTransfers.
// - checkpoints[gw].freeTransfers: de echte waarde aan het begin van die speeldag, door de bezoeker
//   ingevuld. Die vervangt het berekende saldo vanaf die speeldag; alles ervoor blijft hetzelfde.
// Zonder options geeft de functie exact hetzelfde resultaat als vóór fase C (zie de test).
export function computeTeamPlannerTransferBudget(transferHistory, boosters, options = {}) {
  const { startGw = 1, startFreeTransfers = 1, checkpoints = {} } = options;
  const clampFree = (v) => Math.min(TEAM_PLANNER_FREE_TRANSFER_CAP, Math.max(0, v));
  // Aantal effectief geplande transfers per GW — geteld uit de bestaande, platte transfer-tijdlijn
  // (teamPlannerTransferHistory in FDRTool.jsx, één entry per transfer met een .gw-veld), NIET los
  // herteld, om nooit uit sync te kunnen raken met wat de Transfers-sectie zelf toont.
  const transfersUsedByGw = {};
  transferHistory.forEach(entry => {
    transfersUsedByGw[entry.gw] = (transfersUsedByGw[entry.gw] ?? 0) + 1;
  });

  const budgetByGw = {};
  const firstGw = startGw <= 1 ? 2 : startGw;
  let freeAvailable = startGw <= 1 ? 1 : clampFree(startFreeTransfers); // startsaldo van de eerste GW
  for (let gw = firstGw; gw <= GW_COUNT; gw++) {
    const checkpointFree = checkpoints[gw]?.freeTransfers;
    if (Number.isInteger(checkpointFree)) freeAvailable = clampFree(checkpointFree);
    const isRecharge = isRechargeActiveForGw(boosters, gw);
    const used = transfersUsedByGw[gw] ?? 0;
    const pointsCost = isRecharge ? 0 : Math.max(0, used - freeAvailable) * TEAM_PLANNER_TRANSFER_PENALTY;
    budgetByGw[gw] = { freeAvailable, used, pointsCost, isRecharge };

    // Opbouw voor de VOLGENDE GW: een Recharge-GW bevriest het saldo (zie uitleg hierboven — deze GW
    // telt niet mee). Anders normale FPL-opbouw: wat je effectief van je gratis transfers gebruikte
    // (nooit meer dan wat er was) gaat eraf, +1 nieuwe, geplafonneerd op TEAM_PLANNER_FREE_TRANSFER_CAP.
    if (!isRecharge) {
      const consumed = Math.min(used, freeAvailable);
      freeAvailable = Math.min(TEAM_PLANNER_FREE_TRANSFER_CAP, freeAvailable - consumed + 1);
    }
  }
  return budgetByGw;
}

// Bank, kapitein en vice per GW nemen over (FUNCTIONALITEIT_SPEC C2): een GW zonder eigen keuze krijgt
// die van de dichtstbijzijnde vorige GW, startGw inbegrepen. `byGw` = { [gw]: waarde }; een waarde null
// telt als keuze ("bewust leeg vanaf hier"). undefined = nergens een keuze.
export function resolveForGw(byGw, gw, startGw = 1) {
  if (!byGw) return undefined;
  for (let g = gw; g >= startGw; g--) {
    if (Object.prototype.hasOwnProperty.call(byGw, g)) return byGw[g];
  }
  return undefined;
}

// --- Team Planner: transfers zijn tijdgebonden ---
// Een transfer op een slot geldt vanaf zijn geplande GW en blijft van kracht voor alle latere GW's,
// tot een nieuwe transfer op datzelfde slot het opnieuw wijzigt. Het team is dus geen vaste lijst
// meer, maar per slot een tijdlijn van "wie zit hier vanaf welke GW". Deze ene functie is de enige
// plek waar die tijdlijn wordt opgelost naar "wie zit hier op GW X" — alle andere code (veld-weergave,
// transfer-UI, geschiedenis) bouwt hierop voort, zodat er maar één plek is om te controleren/aan te
// passen als deze regel ooit verandert.

// `transfersForSlot`: array van { gw, player }, één entry per geplande transfer op dit ene slot
// (player = de speler die vanaf die GW instroomt). Retourneert wie het slot bezet op GW `atGw`: de
// meest recente transfer met transfer.gw <= atGw, of `basePlayer` (de oorspronkelijke, in GW1
// ingevulde speler) als er nog geen enkele transfer op of vóór atGw gepland is.
export function resolveSlotPlayerAtGw(basePlayer, transfersForSlot, atGw) {
  let current = basePlayer;
  let currentGw = -Infinity; // basePlayer geldt "vanaf het prille begin", dus altijd eerst overschreven
  for (const transfer of transfersForSlot) {
    if (transfer.gw <= atGw && transfer.gw > currentGw) {
      current = transfer.player;
      currentGw = transfer.gw;
    }
  }
  return current;
}

// --- Spelersdatabank (Team Planner): CSV-parsing voor de publieke Google Sheet met alle spelers ---
// Herbruikbaar voor zowel de initiële 15-koppige teaminvoer (PlayerSearchInput in de spelerstabel)
// als de latere transfer-functie in Team Planner — vandaar hier i.p.v. lokaal in TeamPlannerTab.jsx.
// De fetch zelf gebeurt in FDRTool.jsx (state blijft daar, zie het architecturale patroon van de rest
// van de app); dit bestand bevat enkel de pure parsing-logica.

// Publiek gepubliceerde Google Sheet (CSV-export) met naam/team/positie/prijs van elke speler. De
// gebruiker werkt deze sheet regelmatig bij tijdens de zomermercato — elke fetch in FDRTool.jsx
// gebeurt daarom met cache: 'no-store', zodat nooit een verouderde, gecachete versie getoond wordt.
// Bevat sinds kort ook 7 statistiek-kolommen (Gele kaarten/Duels gewonnen/.../Bonuspunten, zie
// parsePlayerDatabaseCsv hieronder) — deze voeden nu ook de Kaarten- en Bonuspunten-tab (zie
// src/kaarten.js/src/bonuspunten.js), die voorheen elk hun eigen aparte werkblad-CSV nodig hadden.
export const PLAYER_DATABASE_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_PSoy3cpm-nckncN8C8lmxg0PfxYpANthYfLFccxft2UuBbmCvOa8SXrlwyJkBWUu0ek3QMBsIknU/pub?gid=0&single=true&output=csv';

// Set Pieces-tab (zie src/tabs/SetPiecesTab.jsx, src/setPieces.js): een APARTE, apart gepubliceerde CSV-
// export van een NIEUW werkblad/tabblad binnen dezelfde Google Sheet als hierboven (andere gid — een
// aparte "Publish to web"-link per werkblad). Kolommen: Club | Penalties | Corners | Free Kicks |
// (optioneel) Updated GW.
export const SET_PIECES_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_PSoy3cpm-nckncN8C8lmxg0PfxYpANthYfLFccxft2UuBbmCvOa8SXrlwyJkBWUu0ek3QMBsIknU/pub?gid=1124774550&single=true&output=csv';

// Beschikbaarheid: het tabblad waarin de eigenaar zelf meldingen aanpast (src/availabilityOverrides.js),
// tabblad "Beschikbaarheid" in FPL DATABASE, gepubliceerd als CSV (eigen gid). Leeg = uitgeschakeld: de
// site toont dan enkel data/availability.json.
export const AVAILABILITY_SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_PSoy3cpm-nckncN8C8lmxg0PfxYpANthYfLFccxft2UuBbmCvOa8SXrlwyJkBWUu0ek3QMBsIknU/pub?gid=1206202612&single=true&output=csv';

// Eenvoudige RFC4180-achtige CSV-tokenizer (i.p.v. text.split(',')): velden tussen aanhalingstekens
// kunnen komma's en regeleindes bevatten, en "" binnen zo'n veld is een ontsnapt aanhalingsteken.
// Geeft een array van rijen terug, elke rij een array van ruwe (nog niet-getrimde) celwaarden.
export function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field); field = '';
    } else if (char === '\n') {
      row.push(field); rows.push(row); row = []; field = '';
    } else if (char === '\r') {
      // negeren — \r\n regeleindes worden door de \n-tak hierboven afgehandeld
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

// Haalt uit een prijscel een plain getal, ongeacht of de sheet "8.5", "8.5M" of "€8.5m" bevat — alles
// behalve cijfers/punt/min wordt weggegooid vóór het parsen. Geeft null terug bij een lege of
// onbruikbare waarde, zodat de aanroeper zelf een fallback/weergave ("—") kan kiezen.
function parsePriceValue(raw) {
  const cleaned = (raw ?? '').replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const value = parseFloat(cleaned);
  return Number.isFinite(value) ? value : null;
}

// Zet een statistiek-cel (Gele kaarten/Duels gewonnen/.../Bonuspunten) om naar een getal. Anders dan
// parsePriceValue hierboven (die null teruggeeft bij een lege/onbruikbare cel, zodat de UI zelf een
// "—"-weergave kan kiezen) valt dit terug op 0 — deze velden worden rechtstreeks in tellingen/sortering
// gebruikt (Kaarten-/Bonuspunten-tab), waar een NaN of null silent een hele rij/som zou laten verdwijnen.
// Een lege cel betekent hier gewoon "nog geen [statistiek] voor deze speler", niet "onbekend".
function parseStatValue(raw) {
  const cleaned = (raw ?? '').replace(/[^0-9.-]/g, '');
  if (!cleaned) return 0;
  const value = parseFloat(cleaned);
  return Number.isFinite(value) ? value : 0;
}

// Zet de ruwe CSV-tekst van de spelersdatabank om naar een array van genormaliseerde speler-
// objecten ({ name, teamCode, teamName, position, price, yellowCards, duelsWon, duelsLost, headers,
// recoveries, bigChances, bonusPoints, games }). Kolommen worden op hun EXACTE headertekst opgezocht
// i.p.v. blind op vaste index, met een index-fallback voor het geval een header onverhoopt ontbreekt —
// zo blijft de parsing ook werken als de kolomvolgorde in de sheet ooit verandert, zolang de headers
// zelf niet hernoemd worden. De 8 statistiek-kolommen (Gele kaarten/Duels gewonnen/Duels verloren/
// Kopballen/Recoveries/Grote kansen/Bonuspunten/Games) staan in die exacte volgorde na de bestaande
// Name/Team/Position/Price-kolommen, vandaar hun fallback-index 4-11. Rijen zonder naam (lege of
// malformed rijen, of de header-rij zelf) worden stilzwijgend genegeerd i.p.v. te crashen.
export function parsePlayerDatabaseCsv(text) {
  const rows = parseCsvRows(text).filter(row => row.some(cell => (cell ?? '').trim() !== ''));
  if (rows.length === 0) return [];
  const [headerRow, ...dataRows] = rows;
  const trimmedHeaders = headerRow.map(h => (h ?? '').trim());
  const columnIndex = (headerName, fallbackIndex) => {
    const found = trimmedHeaders.indexOf(headerName);
    return found === -1 ? fallbackIndex : found;
  };
  const nameCol = columnIndex('Name', 0);
  const teamCol = columnIndex('Team', 1);
  const positionCol = columnIndex('Position', 2);
  const priceCol = columnIndex('Price', 3);
  const yellowCardsCol = columnIndex('Gele kaarten', 4);
  const duelsWonCol = columnIndex('Duels gewonnen', 5);
  const duelsLostCol = columnIndex('Duels verloren', 6);
  const headersCol = columnIndex('Kopballen', 7);
  const recoveriesCol = columnIndex('Recoveries', 8);
  const bigChancesCol = columnIndex('Grote kansen', 9);
  const bonusPointsCol = columnIndex('Bonuspunten', 10);
  const gamesCol = columnIndex('Games', 11);

  return dataRows
    .map(row => {
      const name = (row[nameCol] ?? '').trim();
      const teamCode = (row[teamCol] ?? '').trim().toUpperCase();
      const position = (row[positionCol] ?? '').trim().toUpperCase();
      const team = TEAMS.find(t => t.code === teamCode);
      return {
        name, teamCode, teamName: team?.name ?? teamCode, position, price: parsePriceValue(row[priceCol]),
        yellowCards: parseStatValue(row[yellowCardsCol]),
        duelsWon: parseStatValue(row[duelsWonCol]),
        duelsLost: parseStatValue(row[duelsLostCol]),
        headers: parseStatValue(row[headersCol]),
        recoveries: parseStatValue(row[recoveriesCol]),
        bigChances: parseStatValue(row[bigChancesCol]),
        bonusPoints: parseStatValue(row[bonusPointsCol]),
        games: parseStatValue(row[gamesCol]),
      };
    })
    .filter(p => p.name);
}
