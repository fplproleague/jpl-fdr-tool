// Maakt het wekelijkse set-piece-voorstel: leest de huidige lijst uit de Google Sheet, de penalty's en
// opstellingen (API-Football), de corners en vrije trappen (FotMob), de Verwachte XI's en de goedgekeurde
// blessures/schorsingen, en past de regels uit rules.js toe.
//
// Schrijft data/setpieces/proposal.md (om te tonen) en data/setpieces/proposal.json (met de waarden die na
// goedkeuring in de sheet komen, kolommen B t/m E). Verandert zelf niets aan de sheet of de site.
//
// Gebruik: npm run setpieces:propose
import fs from 'node:fs';
import path from 'node:path';
import { clubCodeFromApiName } from '../../api/_lib/apifootball.js';
import { CURRENT_GW, SET_PIECES_CSV_URL, TEAMS, PREDICTED_LINEUPS_GW, parseCsvRows } from '../../src/constants.js';
import { PREDICTED_LINEUPS } from '../../src/predictedLineupsData.js';
import { reportAppliesToGw, visibleReports } from '../../src/availabilityReports.js';
import { sameName } from './names.js';
import { proposeClub } from './rules.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../..');
const DIR = path.join(ROOT, 'data/setpieces');
const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);

const api = readJson(path.join(DIR, 'apifootball.json'), null);
if (!api) { console.error('Draai eerst npm run setpieces:sync.'); process.exit(1); }
const fotmob = readJson(path.join(DIR, 'fotmob.json'), { matches: {} });
const decisions = readJson(path.join(DIR, 'decisions.json'), {});
const availability = readJson(path.join(ROOT, 'data/availability.json'), { entries: [] });

// --- De huidige lijst -------------------------------------------------------------------------------
const csv = await (await fetch(SET_PIECES_CSV_URL)).text();
const rows = parseCsvRows(csv).filter(r => r.some(c => (c ?? '').trim()));
const [header, ...dataRows] = rows;
const col = (re, fallback) => { const i = header.findIndex(h => re.test(h ?? '')); return i === -1 ? fallback : i; };
const C = { club: col(/club/i, 0), pen: col(/penalt/i, 1), cor: col(/corner/i, 2), fk: col(/free kick|vrije trap/i, 3), gw: col(/updated|gw/i, 4) };
const sheet = dataRows.map((r, i) => ({
  sheetRow: i + 2,
  clubText: (r[C.club] ?? '').trim(),
  club: clubCodeFromApiName(r[C.club] ?? ''),
  penalties: (r[C.pen] ?? '').trim(),
  corners: (r[C.cor] ?? '').trim(),
  freeKicks: (r[C.fk] ?? '').trim(),
})).filter(r => r.clubText);
const sheetGw = dataRows.map(r => (r[C.gw] ?? '').trim()).find(Boolean) ?? '';
const listGw = Number(/(\d+)/.exec(sheetGw)?.[1] ?? 0);

// --- Beschikbaarheid --------------------------------------------------------------------------------
const gw = CURRENT_GW;
const reports = visibleReports(availability, gw).filter(e => reportAppliesToGw(e, gw));
const outFor = club => reports.filter(e => e.club === club && ['out', 'suspended'].includes(e.status)).map(e => e.player);
const doubtFor = club => reports.filter(e => e.club === club && e.status === 'doubt').map(e => e.player);
const startersFor = club => PREDICTED_LINEUPS.find(l => l.clubCode === club)?.slots.map(s => s.playerName).filter(Boolean) ?? null;

// --- Penalty's per club (API-Football, aangevuld met wat enkel FotMob heeft) ------------------------
const fotmobList = Object.values(fotmob.matches);
function penaltiesFor(club) {
  const list = [];
  for (const m of api.matches) {
    for (const p of m.penalties) {
      if (p.club !== club) continue;
      list.push({ gw: m.gw, date: m.date, minute: p.minute, player: p.player, outcome: p.outcome, lineup: m.lineups[club], label: `GW${m.gw} ${m.home}-${m.away}`, fixtureId: m.fixtureId });
    }
  }
  for (const f of fotmobList) {
    for (const p of f.pens) {
      if (p.club !== club) continue;
      const twin = api.matches.find(m => m.fixtureId === f.fixtureId);
      const known = list.some(x => x.fixtureId === f.fixtureId && (Math.abs(x.minute - p.minute) <= 4 || sameName(x.player, p.player)));
      if (known) {
        // FotMob weet soms wie een "onduidelijke" penalty nam en hoe hij afliep.
        const x = list.find(x => x.fixtureId === f.fixtureId && x.outcome === 'unclear' && Math.abs(x.minute - p.minute) <= 4);
        if (x) Object.assign(x, { player: p.player, outcome: p.outcome });
        continue;
      }
      list.push({ gw: f.gw, date: f.date, minute: p.minute, player: p.player, outcome: p.outcome, lineup: twin?.lineups[club] ?? null, label: `GW${f.gw} ${f.home}-${f.away}`, fixtureId: f.fixtureId });
    }
  }
  return list;
}
const fotmobFor = club => fotmobList.filter(m => m.home === club || m.away === club).sort((a, b) => (a.date < b.date ? 1 : -1));

// --- Voorstel ---------------------------------------------------------------------------------------
const lastGw = Math.max(...api.matches.map(m => m.gw ?? 0));
const results = sheet.map(row => {
  if (!row.club) return { row, error: `club "${row.clubText}" niet herkend` };
  const starters = startersFor(row.club);
  return {
    row,
    starters,
    doubts: doubtFor(row.club),
    out: outFor(row.club),
    fotmobCount: fotmobFor(row.club).length,
    ...proposeClub({
      row, club: row.club, penalties: penaltiesFor(row.club), fotmobMatches: fotmobFor(row.club),
      starters, out: outFor(row.club), decision: decisions[row.club] ?? {}, gw, listGw,
    }),
  };
});

const KIND = { penalties: "Penalty's", corners: 'Corners', freeKicks: 'Vrije trappen' };
const lines = [];
lines.push(`# Set-piece-voorstel na GW${lastGw} (voor GW${gw})`, '');
lines.push(`Huidige lijst in de sheet: bijgewerkt ${sheetGw || '(onbekend)'} (penalty's van daarna tellen). Verwachte XI's van GW${PREDICTED_LINEUPS_GW}.`);
if (PREDICTED_LINEUPS_GW < gw - 1) lines.push(`**Let op:** de Verwachte XI's zijn van GW${PREDICTED_LINEUPS_GW}, dus misschien verouderd.`);
const badChecks = fotmobList.filter(m => m.cornerCheck !== 'ok');
if (badChecks.length) lines.push(`**Corner-controle niet in orde bij:** ${badChecks.map(m => `GW${m.gw} ${m.home}-${m.away} (${m.cornerCheck})`).join('; ')}`);
lines.push('');

const changed = results.filter(r => !r.error && ['penalties', 'corners', 'freeKicks'].some(k => r[k].changed || r[k].flags.length));
lines.push(`## Voorstellen (${changed.length} clubs)`, '');
for (const r of changed) {
  const team = TEAMS.find(t => t.code === r.row.club)?.name ?? r.row.clubText;
  lines.push(`### ${team}`);
  for (const k of ['penalties', 'corners', 'freeKicks']) {
    const x = r[k];
    if (!x.changed && !x.flags.length) continue;
    lines.push(`- **${KIND[k]}:** ${x.current || '(leeg)'} → **${x.value || '(leeg)'}**${x.changed ? '' : ' (ongewijzigd)'}`);
    for (const f of x.flags) lines.push(`  - ⚠ ${f}`);
    for (const n of x.notes) lines.push(`  - ${n}`);
  }
  if (r.doubts.length) lines.push(`- twijfel volgens de blessurelijst: ${r.doubts.join(', ')}`);
  lines.push('');
}
const same = results.filter(r => !r.error && !changed.includes(r));
if (same.length) lines.push(`## Ongewijzigd`, '', same.map(r => TEAMS.find(t => t.code === r.row.club)?.name ?? r.row.clubText).join(', '), '');
for (const r of results.filter(r => r.error)) lines.push(`⚠ ${r.error}`);

const md = lines.join('\n');
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(path.join(DIR, 'proposal.md'), md + '\n');
fs.writeFileSync(path.join(DIR, 'proposal.json'), JSON.stringify({
  createdAt: new Date().toISOString(),
  afterGw: lastGw,
  forGw: gw,
  // Klaar om te plakken in 'Set Pieces'!B2:E<n>: penalty's, corners, vrije trappen, en "GWx" enkel op rij 2.
  range: `'Set Pieces'!B2:E${sheet.at(-1).sheetRow}`,
  values: results.map((r, i) => [
    r.error || !r.penalties.changed ? r.row.penalties : r.penalties.value,
    r.error || !r.corners.changed ? r.row.corners : r.corners.value,
    r.error || !r.freeKicks.changed ? r.row.freeKicks : r.freeKicks.value,
    i === 0 ? `GW${lastGw}` : '',
  ]),
  clubs: results.map(r => ({ club: r.row.club, clubText: r.row.clubText, sheetRow: r.row.sheetRow, error: r.error ?? null,
    penalties: r.penalties ?? null, rememberRegular: r.penalties?.rememberRegular ?? null, corners: r.corners ? { ...r.corners, counts: undefined } : null, freeKicks: r.freeKicks ?? null })),
}, null, 1) + '\n');
console.log(md);
