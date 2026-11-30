// Controle na de speeldag (BESCHIKBAARHEID_SPEC §6): speelde een speler die voor de laatst gespeelde
// speeldag als "out" of "geschorst" in data/availability.json stond? Dan klopte de melding misschien
// niet. Dit script past NIETS aan: het meldt enkel, en /blessure-check zet de meldingen bovenaan.
//
//   npm run check:availability
//   npm run check:availability -- --gw 14   een bepaalde speeldag i.p.v. de laatst gespeelde
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entryProblems, reportAppliesToGw } from '../../src/availabilityReports.js';
import { fetchPlayers } from './validate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const gwArg = args.includes('--gw') ? Number(args[args.indexOf('--gw') + 1]) : null;

// Pure kern (ook getest): de meldingen die niet klopten met de gespeelde minuten.
export function playedWhileOut(data, players, gw) {
  const byId = new Map(players.map(p => [String(p.id), p]));
  const warnings = [];
  for (const entry of data?.entries ?? []) {
    if (entry.status !== 'out' && entry.status !== 'suspended') continue;
    if (entryProblems(entry).length > 0 || !reportAppliesToGw(entry, gw)) continue;
    const player = byId.get(String(entry.playerId));
    const minutes = player?.w?.min?.[gw - 1] ?? null;
    if (minutes != null && minutes > 0) warnings.push({ entry, minutes });
  }
  return warnings;
}

async function main() {
  const data = JSON.parse(readFileSync(resolve(ROOT, 'data/availability.json'), 'utf8'));
  let body;
  try {
    body = await fetchPlayers();
  } catch (err) {
    console.error(`✖ De spelerslijst kon niet opgehaald worden (${err.message}).`);
    process.exit(1);
  }
  const gw = Number.isInteger(gwArg) && gwArg > 0 ? gwArg : body.gw;
  const warnings = playedWhileOut(data, body.players, gw);
  if (warnings.length === 0) {
    console.log(`✔ GW${gw}: geen speler gespeeld die als out of geschorst stond.`);
    return;
  }
  console.log(`⚠ GW${gw}: ${warnings.length} speler(s) speelden terwijl ze als out of geschorst stonden:`);
  for (const { entry, minutes } of warnings) {
    console.log(`  - ${entry.player} (${entry.club}), stond als ${entry.status} [${entry.id}], speelde ${minutes} min`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
