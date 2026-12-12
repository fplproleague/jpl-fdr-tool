// Haalt bij API-Football alle gespeelde competitiewedstrijden van dit seizoen op, met penalty's, opstellingen,
// wissels en het aantal corners per ploeg. Schrijft data/setpieces/apifootball.json. Een wedstrijd die al in
// dat bestand staat, wordt niet opnieuw gevraagd: na de eerste keer kost dit 2 à 3 verzoeken per week.
//
// Gebruik: npm run setpieces:sync   (leest API_FOOTBALL_KEY uit .env)
import fs from 'node:fs';
import path from 'node:path';
import { API_BASE, FINISHED_STATUSES, JUPILER_PRO_LEAGUE, clubCodeFromApiName, currentSeason } from '../../api/_lib/apifootball.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../..');
const OUT = path.join(ROOT, 'data/setpieces/apifootball.json');

function readEnv() {
  const file = path.join(ROOT, '.env');
  const env = { ...process.env };
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const i = line.indexOf('=');
      if (i < 1 || line.trim().startsWith('#')) continue;
      const key = line.slice(0, i).trim();
      if (!env[key]) env[key] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  return env;
}

const env = readEnv();
if (!env.API_FOOTBALL_KEY) {
  console.error('API_FOOTBALL_KEY ontbreekt (in .env of als omgevingsvariabele).');
  process.exit(1);
}
const season = Number(env.API_FOOTBALL_SEASON) || currentSeason();
let requests = 0;

async function get(pathAndQuery) {
  requests++;
  const res = await fetch(API_BASE + pathAndQuery, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
  if (!res.ok) throw new Error(`API-Football antwoordde ${res.status} op ${pathAndQuery}`);
  const json = await res.json();
  const errors = json.errors && (Array.isArray(json.errors) ? json.errors : Object.values(json.errors));
  if (errors?.length) throw new Error(`API-Football: ${JSON.stringify(json.errors)}`);
  return json.response ?? [];
}

function roundNumber(round) {
  const m = /(\d+)\s*$/.exec(round ?? '');
  return m ? Number(m[1]) : null;
}

// Een penalty die de VAR toekende maar nergens als goal of misser staat, krijgt "unclear" (bv. Zeneli tegen
// Gent in GW13). FotMob vult zo'n gat soms aan.
function penaltiesOf(fixture) {
  const events = fixture.events ?? [];
  const list = [];
  for (const e of events) {
    if (e.type !== 'Goal') continue;
    if (e.detail === 'Penalty') list.push({ team: e.team.name, player: e.player?.name, minute: e.time.elapsed + (e.time.extra ?? 0) / 100, outcome: 'scored' });
    if (e.detail === 'Missed Penalty') list.push({ team: e.team.name, player: e.player?.name, minute: e.time.elapsed + (e.time.extra ?? 0) / 100, outcome: 'missed' });
  }
  for (const e of events) {
    if (e.type !== 'Var' || !/penalty confirmed/i.test(e.detail ?? '')) continue;
    const near = list.some(p => p.team === e.team.name && Math.abs(p.minute - e.time.elapsed) <= 4);
    if (!near) list.push({ team: e.team.name, player: e.player?.name, minute: e.time.elapsed, outcome: 'unclear' });
  }
  return list.map(p => ({ ...p, club: clubCodeFromApiName(p.team) })).filter(p => p.player);
}

// In API-Football is bij een wissel "player" wie eruit gaat en "assist" wie erin komt.
function lineupsOf(fixture) {
  const out = {};
  for (const l of fixture.lineups ?? []) {
    const code = clubCodeFromApiName(l.team.name);
    if (!code) continue;
    out[code] = {
      starters: (l.startXI ?? []).map(p => p.player.name),
      subs: (fixture.events ?? [])
        .filter(e => e.type === 'subst' && e.team.name === l.team.name)
        .map(e => ({ minute: e.time.elapsed + (e.time.extra ?? 0) / 100, out: e.player?.name, in: e.assist?.name })),
    };
  }
  return out;
}

function cornersOf(fixture) {
  const out = {};
  for (const s of fixture.statistics ?? []) {
    const code = clubCodeFromApiName(s.team.name);
    const v = s.statistics.find(x => x.type === 'Corner Kicks')?.value;
    if (code) out[code] = v == null ? null : Number(v);
  }
  return out;
}

const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { season, matches: [] };
if (cache.season !== season) { cache.season = season; cache.matches = []; }
const known = new Set(cache.matches.map(m => m.fixtureId));

const all = await get(`/fixtures?league=${JUPILER_PRO_LEAGUE}&season=${season}&status=${FINISHED_STATUSES.join('-')}`);
const todo = all.map(f => f.fixture.id).filter(id => !known.has(id));
for (let i = 0; i < todo.length; i += 20) {
  const details = await get(`/fixtures?ids=${todo.slice(i, i + 20).join('-')}`);
  for (const f of details) {
    const home = clubCodeFromApiName(f.teams.home.name);
    const away = clubCodeFromApiName(f.teams.away.name);
    const lineups = lineupsOf(f);
    const corners = cornersOf(f);
    // Een wedstrijd zonder opstellingen of statistieken is nog niet volledig verwerkt bij de bron: later opnieuw.
    if (!lineups[home] || !lineups[away] || corners[home] == null) {
      console.warn(`  nog onvolledig bij API-Football, volgende keer opnieuw: ${f.teams.home.name} - ${f.teams.away.name}`);
      continue;
    }
    cache.matches.push({
      fixtureId: f.fixture.id,
      round: f.league.round,
      gw: roundNumber(f.league.round),
      date: f.fixture.date.slice(0, 10),
      home, away,
      score: `${f.goals.home}-${f.goals.away}`,
      corners,
      penalties: penaltiesOf(f).map(({ team, ...p }) => p),
      lineups,
    });
  }
}
cache.matches.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.fixtureId - b.fixtureId));
cache.updatedAt = new Date().toISOString();
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(cache, null, 1) + '\n');
const pens = cache.matches.reduce((n, m) => n + m.penalties.length, 0);
console.log(`API-Football: ${cache.matches.length} wedstrijden (${todo.length} nieuw gevraagd), ${pens} penalty's, ${requests} verzoeken.`);
