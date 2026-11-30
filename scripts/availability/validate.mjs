// Controleert data/availability.json (BESCHIKBAARHEID_SPEC §1). Faalt bij: ontbrekende bron, niveau 3,
// te weinig bronnen, ontbrekende approvedAt, onbekende playerId of clubcode, suspended zonder suspension,
// ontbrekende vertaling, ...
//
//   npm run validate:availability             volledig, met controle van de speler-ID's (internet nodig)
//   npm run validate:availability -- --offline  zonder speler-ID's (zo draait het ook bij elke build)
//   ... -- --proposed                          het voorstelbestand: nieuwe meldingen mogen nog zonder approvedAt
//   ... -- --file pad/naar/bestand.json        een ander bestand
//
// De speler-ID's komen uit /api/players van de live site (dezelfde ID's als in de Spelers-tab).
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAvailabilityData } from '../../src/availabilityReports.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const offline = args.includes('--offline');
const proposed = args.includes('--proposed');
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;
const file = resolve(ROOT, fileArg ?? (proposed ? 'data/availability.proposed.json' : 'data/availability.json'));
const PLAYERS_URL = process.env.AVAILABILITY_PLAYERS_URL || 'https://fplproleague.vercel.app/api/players';

export async function fetchPlayers(url = PLAYERS_URL) {
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body?.players)) throw new Error('geen spelerslijst in het antwoord');
  return body;
}

async function main() {
  if (!existsSync(file)) {
    console.error(`✖ Bestand niet gevonden: ${file}`);
    process.exit(1);
  }
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    console.error(`✖ ${file} is geen geldige JSON: ${err.message}`);
    process.exit(1);
  }

  let playerIds = null;
  if (!offline) {
    try {
      const body = await fetchPlayers();
      playerIds = new Set(body.players.map(p => String(p.id)));
    } catch (err) {
      console.error(`✖ De spelerslijst kon niet opgehaald worden (${err.message}), dus de speler-ID's zijn niet gecontroleerd.`);
      console.error('  Probeer opnieuw, of draai met --offline om enkel de rest te controleren.');
      process.exit(1);
    }
  }

  const { errors, warnings } = validateAvailabilityData(data, { playerIds, requireApproved: !proposed });
  const name = file.replace(`${ROOT}\\`, '').replace(`${ROOT}/`, '');
  warnings.forEach(w => console.warn(`⚠ ${w}`));
  if (errors.length > 0) {
    console.error(`✖ ${name}: ${errors.length} fout(en)`);
    errors.forEach(e => console.error(`  - ${e}`));
    process.exit(1);
  }
  const count = Array.isArray(data.entries) ? data.entries.length : 0;
  console.log(`✔ ${name}: in orde (${count} melding${count === 1 ? '' : 'en'}${playerIds ? `, speler-ID's gecontroleerd tegen ${playerIds.size} spelers` : ', speler-ID\'s niet gecontroleerd'})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
