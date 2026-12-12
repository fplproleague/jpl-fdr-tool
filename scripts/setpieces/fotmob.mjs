// De FotMob-kant van het set-piece-voorstel. FotMob mag niet via een script uitgelezen worden: Claude opent
// de pagina's in de ingebouwde browser en leest ze met de twee .snippet.js-bestanden. Dit script doet de rest.
//
//   npm run setpieces:todo   welke wedstrijdpagina's moeten nog gelezen worden (uit data/setpieces/fotmob-fixtures.json)
//   npm run setpieces:add    de gelezen wedstrijden uit data/setpieces/inbox/*.json controleren en bewaren
//
// De controle: per ploeg moet de som van de corners per speler (FotMob) gelijk zijn aan het cornertotaal van
// API-Football. Zo weten we dat er geen corner ontbreekt. Draai daarom eerst npm run setpieces:sync.
import fs from 'node:fs';
import path from 'node:path';
import { clubCodeFromApiName } from '../../api/_lib/apifootball.js';
import { CORNER_WINDOW } from './rules.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../..');
const DIR = path.join(ROOT, 'data/setpieces');
const STORE = path.join(DIR, 'fotmob.json');
const FIXTURES = path.join(DIR, 'fotmob-fixtures.json');
const INBOX = path.join(DIR, 'inbox');
const API = path.join(DIR, 'apifootball.json');
const FOTMOB_LEAGUE = 40;

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);
const store = readJson(STORE, { matches: {} });

function todo() {
  const fixtures = readJson(FIXTURES, null);
  if (!fixtures) {
    console.error('data/setpieces/fotmob-fixtures.json ontbreekt: lees eerst de kalender met fotmob-fixtures.snippet.js.');
    process.exit(1);
  }
  const byClub = new Map();
  for (const [id, url, gw, date, home, away] of fixtures) {
    for (const name of [home, away]) {
      const code = clubCodeFromApiName(name);
      if (!code) { console.warn(`  onbekende club op FotMob: ${name}`); continue; }
      if (!byClub.has(code)) byClub.set(code, []);
      byClub.get(code).push({ id: String(id), url, gw, date });
    }
  }
  const needed = new Map();
  for (const [code, list] of byClub) {
    list.sort((a, b) => (a.date < b.date ? 1 : -1));
    for (const m of list.slice(0, CORNER_WINDOW)) {
      if (!store.matches[m.id]) needed.set(m.id, m);
    }
  }
  const list = [...needed.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!list.length) { console.log('Alle nodige FotMob-wedstrijden zijn al gelezen.'); return; }
  console.log(`${list.length} wedstrijdpagina's te lezen (laatste ${CORNER_WINDOW} per club):`);
  for (const m of list) console.log(`  GW${m.gw} ${m.date} ${m.url}`);
}

function add() {
  const api = readJson(API, { matches: [] });
  const files = fs.existsSync(INBOX) ? fs.readdirSync(INBOX).filter(f => f.endsWith('.json')) : [];
  if (!files.length) { console.log('Niets in data/setpieces/inbox/.'); return; }
  let added = 0;
  const problems = [];
  for (const file of files) {
    const raw = readJson(path.join(INBOX, file), []);
    for (const item of (Array.isArray(raw) ? raw : [raw])) {
      const m = typeof item === 'string' ? JSON.parse(item) : item;
      const label = `${m.home} - ${m.away} (${m.id})`;
      // Een FotMob-link wijst soms naar een andere wedstrijd (een bekermatch met dezelfde ploegen).
      if (Number(m.league) !== FOTMOB_LEAGUE) { problems.push(`${label}: geen competitiewedstrijd (league ${m.league}), overgeslagen`); continue; }
      if (!m.finished) { problems.push(`${label}: nog niet gespeeld, overgeslagen`); continue; }
      if (!m.statsAvailable) { problems.push(`${label}: FotMob heeft (nog) geen spelersstatistieken, later opnieuw`); continue; }
      const home = clubCodeFromApiName(m.home);
      const away = clubCodeFromApiName(m.away);
      if (!home || !away) { problems.push(`${label}: club niet herkend`); continue; }
      const date = String(m.utc).slice(0, 10);
      const players = m.players.map(([name, side, corners, fkShots]) => ({ name, club: side === 'h' ? home : side === 'a' ? away : null, corners, fkShots }));
      const pens = m.pens.map(([player, side, minute, type]) => ({
        player, club: side === 'h' ? home : away, minute,
        outcome: type === 'Goal' ? 'scored' : 'missed',
      }));
      // Corner-controle tegen API-Football (zelfde ploegen, datum op 1 dag na).
      const twin = api.matches.find(x => x.home === home && x.away === away && Math.abs(new Date(x.date) - new Date(date)) <= 864e5);
      let cornerCheck = 'geen API-Football-wedstrijd gevonden';
      if (twin) {
        const diffs = [home, away].map(code => {
          const fot = players.filter(p => p.club === code).reduce((n, p) => n + p.corners, 0);
          return { code, fot, api: twin.corners[code] };
        }).filter(d => d.api != null && d.fot !== d.api);
        cornerCheck = diffs.length ? `verschil: ${diffs.map(d => `${d.code} FotMob ${d.fot} / API-Football ${d.api}`).join(', ')}` : 'ok';
      }
      if (cornerCheck !== 'ok') problems.push(`${label}: corners ${cornerCheck}`);
      store.matches[m.id] = { id: m.id, gw: Number(m.round), date, home, away, players, pens, cornerCheck, fixtureId: twin?.fixtureId ?? null };
      added++;
    }
    fs.unlinkSync(path.join(INBOX, file));
  }
  store.updatedAt = new Date().toISOString();
  fs.writeFileSync(STORE, JSON.stringify(store, null, 1) + '\n');
  console.log(`${added} FotMob-wedstrijden bewaard (in totaal ${Object.keys(store.matches).length}).`);
  for (const p of problems) console.log(`  let op: ${p}`);
}

const command = process.argv[2];
if (command === 'todo') todo();
else if (command === 'add') add();
else { console.error('Gebruik: node scripts/setpieces/fotmob.mjs todo|add'); process.exit(1); }
