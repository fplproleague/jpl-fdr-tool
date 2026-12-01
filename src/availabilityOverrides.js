// Aanpassingen van de eigenaar in Google Sheets, bovenop data/availability.json (beslissing DSK, 01-12-2026).
// DSK typt in het tabblad "Beschikbaarheid" per speler wat er anders moet (bv. "Nielsen: beschikbaar"),
// ook vanop de gsm. De site leest dat tabblad als CSV (AVAILABILITY_SHEET_CSV_URL in src/constants.js)
// en past het toe zonder nieuwe build. Dit bestand is puur (geen React, geen fetch) en getest.
//
// Kolommen (de volgorde maakt niet uit, hoofdletters ook niet):
//   speler   naam zoals op de site; de achternaam volstaat als die uniek is binnen de club
//   club     clubcode (GNT) of clubnaam (Gent); mag leeg als de naam uniek is in de hele competitie
//   status   beschikbaar | twijfel | blessure | ziek | geschorst, of leeg = enkel de tekst aanpassen
//   reden    korte uitleg (Nederlands); "reden fr" en "reden en" zijn optioneel (anders Nederlands)
//   terug    verwachte terugkeer (Nederlands); "terug fr" en "terug en" zijn optioneel
//   t/m gw   tot en met welke speeldag de rij geldt
//
// Regels:
//   - "beschikbaar" verbergt elke melding van die speler, ook een automatische schorsing uit de kaarten.
//     Het is GEEN "fit": de site zegt dan gewoon niets meer over die speler. Zonder "t/m gw" blijft de
//     rij gelden tot DSK ze wist (/blessure-check wijst op zo'n rij als er nieuws over de speler is).
//   - Een andere status vervangt de melding van die speler (of maakt er een). Lege vakjes nemen over wat
//     er al stond. Verandert de status, dan valt de bron weg (die ging over de oude status).
//     Zonder "t/m gw": wat er al stond, anders enkel de huidige speeldag.
//   - Een rij die niet klopt (speler niet gevonden, geen reden, ...) doet niets; ze staat in `problems`.
import { parseCsvRows, TEAMS } from './constants.js';
import { entryProblems, isReportActive } from './availabilityReports.js';

const norm = (v) => String(v ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();

// Kolomnamen die we herkennen (na norm()).
const COLUMNS = {
  player: ['speler', 'naam', 'player', 'joueur'],
  club: ['club', 'ploeg', 'team'],
  status: ['status', 'actie'],
  reasonNl: ['reden', 'reden nl', 'reason', 'raison'],
  reasonFr: ['reden fr', 'raison fr'],
  reasonEn: ['reden en', 'reason en'],
  returnNl: ['terug', 'terug nl', 'terugkeer', 'return', 'retour'],
  returnFr: ['terug fr', 'terugkeer fr', 'retour fr'],
  returnEn: ['terug en', 'terugkeer en', 'return en'],
  throughGw: ['t/m gw', 't/m', 'tm gw', 'tot gw', 'tot en met gw', 'geldig t/m gw', 'geldig t/m', 'gw'],
};

// Statuswoorden (na norm()) -> wat er gebeurt.
const STATUS_WORDS = {
  clear: ['beschikbaar', 'available', 'disponible', 'verwijder', 'verwijderen', 'weg', 'geen'],
  doubt: ['twijfel', 'twijfelachtig', 'doubt', 'doubtful', 'incertain', 'onzeker'],
  out: ['blessure', 'geblesseerd', 'out', 'injured', 'blesse', 'afwezig'],
  illness: ['ziek', 'ziekte', 'ill', 'malade'],
  suspended: ['geschorst', 'schorsing', 'suspended', 'suspendu'],
};
const STATUS_OF_WORD = new Map(Object.entries(STATUS_WORDS).flatMap(([kind, words]) => words.map(w => [w, kind])));

function clubCodeOf(value) {
  const v = norm(value);
  if (!v) return null;
  const byCode = TEAMS.find(t => t.code.toLowerCase() === v);
  if (byCode) return byCode.code;
  const exact = TEAMS.find(t => norm(t.name) === v);
  if (exact) return exact.code;
  const partial = TEAMS.filter(t => norm(t.name).includes(v) || v.includes(norm(t.name)));
  return partial.length === 1 ? partial[0].code : null;
}

const toGw = (value) => {
  const m = String(value ?? '').match(/\d+/);
  return m ? Number(m[0]) : null;
};

// Ruwe CSV-tekst -> een lijst rijen. Rijen zonder spelernaam vallen weg.
export function parseOverridesCsv(text) {
  const rows = parseCsvRows(String(text ?? '')).filter(row => row.some(cell => (cell ?? '').trim() !== ''));
  if (rows.length === 0) return [];
  const header = rows[0].map(norm);
  const col = {};
  for (const [field, names] of Object.entries(COLUMNS)) {
    const i = header.findIndex(h => names.includes(h));
    if (i >= 0) col[field] = i;
  }
  if (col.player == null) return [];
  const cell = (row, field) => (col[field] != null ? String(row[col[field]] ?? '').trim() : '');
  const text3 = (row, nl, fr, en) => {
    const base = cell(row, nl);
    if (!base) return null;
    return { nl: base, fr: cell(row, fr) || base, en: cell(row, en) || base };
  };
  return rows.slice(1).map((row, i) => ({
    line: i + 2,
    player: cell(row, 'player'),
    club: cell(row, 'club'),
    statusText: cell(row, 'status'),
    reason: text3(row, 'reasonNl', 'reasonFr', 'reasonEn'),
    expectedReturn: text3(row, 'returnNl', 'returnFr', 'returnEn'),
    throughGw: toGw(cell(row, 'throughGw')),
  })).filter(r => r.player !== '');
}

// Zoekt de speler van een rij in de databank: volledige naam, korte naam of achternaam, binnen de club.
export function findOverridePlayer(row, playerDatabase = []) {
  const club = row.club ? clubCodeOf(row.club) : null;
  if (row.club && !club) return { error: `club "${row.club}" niet herkend` };
  const pool = playerDatabase.filter(p => p.id != null && (!club || p.teamCode === club));
  const want = norm(row.player);
  const names = (p) => [p.name, p.fullName].filter(Boolean).map(norm);
  const tests = [
    (p) => names(p).includes(want),
    (p) => names(p).some(n => n.endsWith(` ${want}`) || n.startsWith(`${want} `)),
    (p) => names(p).some(n => n.split(' ').includes(want)),
  ];
  for (const test of tests) {
    const hits = pool.filter(test);
    if (hits.length === 1) return { player: hits[0] };
    if (hits.length > 1) return { error: `"${row.player}" is niet uniek${club ? '' : ' (vul de club in)'}` };
  }
  return { error: `speler "${row.player}"${club ? ` (${club})` : ''} niet gevonden` };
}

// Een geldig tijdstip voor approvedAt van een nieuwe melding uit de sheet (DSK keurt ze zelf goed).
const SHEET_APPROVED_AT = '2026-12-01T00:00:00+01:00';

// Past de rijen toe op de zichtbare meldingen.
// Geeft { reports, clearedPlayerIds (Set met speler-ID's als tekst), applied, problems }.
export function applyAvailabilityOverrides({ reports = [], rows = [], playerDatabase = [], currentGw }) {
  let out = [...reports];
  const clearedPlayerIds = new Set();
  const problems = [];
  const applied = [];
  for (const row of rows) {
    const fail = (message) => problems.push({ line: row.line, player: row.player, message });
    const kind = row.statusText ? STATUS_OF_WORD.get(norm(row.statusText)) : 'edit';
    if (!kind) { fail(`status "${row.statusText}" niet herkend`); continue; }
    if (row.throughGw != null && row.throughGw < currentGw) continue; // vervallen rij: niets doen
    const found = findOverridePlayer(row, playerDatabase);
    if (found.error) { fail(found.error); continue; }
    const p = found.player;
    const id = String(p.id);
    const mine = out.filter(r => String(r.playerId) === id);
    const existing = mine[0] ?? null;

    if (kind === 'clear') {
      out = out.filter(r => String(r.playerId) !== id);
      clearedPlayerIds.add(id);
      applied.push({ line: row.line, playerId: id, kind });
      continue;
    }
    if (kind === 'edit' && !existing) { fail('geen status ingevuld en er is geen melding om aan te passen'); continue; }

    const status = kind === 'edit' ? existing.status
      : kind === 'illness' ? 'out' : kind;
    const type = status === 'suspended' ? 'suspension'
      : kind === 'illness' ? 'illness'
      : kind === 'edit' || existing?.status === status ? (existing?.type ?? 'injury') : 'injury';
    const sameStatus = existing?.status === status;
    const existingThrough = existing && existing.status !== 'suspended' ? existing.validThroughGW : null;
    const through = row.throughGw ?? (sameStatus ? existingThrough : null) ?? currentGw;
    const entry = {
      id: `sheet-${p.teamCode.toLowerCase()}-${id}`,
      playerId: p.id,
      player: p.fullName || p.name,
      club: p.teamCode,
      status,
      type,
      reason: row.reason ?? existing?.reason ?? null,
      expectedReturn: row.expectedReturn ?? (sameStatus ? existing?.expectedReturn ?? null : null),
      suspension: null,
      sources: sameStatus ? (existing?.sources ?? []) : [],
      trustedSource: true,
      validThroughGW: through,
      approvedAt: existing?.approvedAt ?? SHEET_APPROVED_AT,
      fromSheet: true,
    };
    if (status === 'suspended') {
      const gws = [];
      for (let g = currentGw; g <= through; g += 1) gws.push(g);
      entry.suspension = { matches: Math.max(gws.length, 1), gws, decision: 'accepted_settlement' };
      if (!entry.reason) entry.reason = { nl: 'Geschorst', fr: 'Suspendu', en: 'Suspended' };
    }
    const bad = entryProblems(entry);
    if (bad.length > 0) { fail(entry.reason ? bad.join('; ') : 'geen reden ingevuld'); continue; }
    if (!isReportActive(entry, currentGw)) continue;
    out = [...out.filter(r => String(r.playerId) !== id), entry];
    applied.push({ line: row.line, playerId: id, kind: status });
  }
  return { reports: out, clearedPlayerIds, applied, problems };
}

// De spelersdatabank zonder de automatische schorsing van spelers die DSK op "beschikbaar" zette.
export function withoutClearedSuspensions(playerDatabase, clearedPlayerIds) {
  if (!clearedPlayerIds || clearedPlayerIds.size === 0) return playerDatabase;
  return playerDatabase.map(p => (p.suspension && clearedPlayerIds.has(String(p.id)) ? { ...p, suspension: null } : p));
}
