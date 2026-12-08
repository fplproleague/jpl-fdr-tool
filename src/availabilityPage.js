// De rekenkant van de pagina /beschikbaarheid (puur, getest in availabilityPage.test.js):
//   - pageItems: alle regels van de pagina, de goedgekeurde meldingen plus de automatische schorsingen
//     uit de kaarten (5e gele kaart, rood), één regel per speler.
//   - readPlannerSquad + myTeamItems: welke spelers uit de eigen Team Planner een melding hebben.
//   - filterItems: zoeken op speler of club.
import { availabilityFor } from './availability';
import { bySeverity } from './availabilityReports';
import { normalizePlayerName } from './data/usePlayerIndex';
import { TEAM_PLANNER_V2_KEY, sanitizeV2, teamAtGw, isEmptySlot } from './teamPlanner';

const keyFor = (name, club) => `${normalizePlayerName(name)}|${String(club ?? '').toUpperCase()}`;

const SEVERITY = { suspended: 0, out: 1, pending: 2, doubt: 3 };

// items: [{ key, playerId, name, club, status, entry }] — entry = de melding, of null bij een
// automatische schorsing uit de kaarten.
export function pageItems({ reports = [], playerDatabase = [], currentGw }) {
  const items = [];
  const seen = new Set();
  const dbById = new Map(playerDatabase.filter(p => p.id != null).map(p => [String(p.id), p]));

  for (const entry of reports) {
    const id = String(entry.playerId);
    if (seen.has(id)) continue; // één regel per speler: de zwaarste melding (reports komt gesorteerd binnen)
    const others = reports.filter(r => String(r.playerId) === id);
    const status = availabilityFor({ reports: others, currentGw });
    if (!status) continue;
    seen.add(id);
    const db = dbById.get(id);
    items.push({ key: `r-${id}`, playerId: id, name: entry.player, dbName: db?.name ?? entry.player, club: entry.club, status, entry: status.report ?? entry });
  }

  for (const p of playerDatabase) {
    if (!p.suspension || p.suspension.gw !== currentGw) continue;
    const id = p.id != null ? String(p.id) : null;
    if (id && seen.has(id)) continue; // de melding wint (zelfde voorrang als overal op de site)
    const status = availabilityFor({ suspension: p.suspension, currentGw });
    if (!status) continue;
    if (id) seen.add(id);
    items.push({ key: `s-${id ?? keyFor(p.name, p.teamCode)}`, playerId: id, name: p.fullName || p.name, dbName: p.name, club: p.teamCode, status, entry: null });
  }

  return items.sort((a, b) => (SEVERITY[a.status.kind] ?? 9) - (SEVERITY[b.status.kind] ?? 9)
    || (a.entry && b.entry ? bySeverity(a.entry, b.entry) : 0)
    || a.name.localeCompare(b.name));
}

// De spelers in de Team Planner voor speeldag gw (met transfers), zonder iets te schrijven. Geeft [] als
// er geen (geldige) planner is.
export function readPlannerSquad(storage, gw) {
  try {
    const raw = storage?.getItem(TEAM_PLANNER_V2_KEY);
    const planner = raw ? sanitizeV2(JSON.parse(raw), gw) : null;
    if (!planner) return [];
    return teamAtGw(planner.players, planner.transfersBySlot, gw).filter(p => !isEmptySlot(p));
  } catch {
    return [];
  }
}

// De regels van de pagina die over een speler uit de eigen ploeg gaan. squad = [{ name, teamCode }]
// (korte naam, zoals in de planner). Eerst via de databank naar het speler-ID, anders op naam + club.
export function myTeamItems(items, squad = [], playerDatabase = []) {
  if (squad.length === 0 || items.length === 0) return [];
  const dbByKey = new Map();
  for (const p of playerDatabase) {
    dbByKey.set(keyFor(p.name, p.teamCode), p);
    if (p.fullName) dbByKey.set(keyFor(p.fullName, p.teamCode), p);
  }
  const ids = new Set();
  const keys = new Set();
  for (const s of squad) {
    const db = dbByKey.get(keyFor(s.name, s.teamCode));
    if (db?.id != null) ids.add(String(db.id));
    keys.add(keyFor(s.name, s.teamCode));
  }
  return items.filter(it => (it.playerId && ids.has(it.playerId))
    || keys.has(keyFor(it.name, it.club)) || keys.has(keyFor(it.dbName, it.club)));
}

// Zoeken op (een deel van) de spelersnaam, de clubnaam of de clubcode, zonder accenten of hoofdletters.
export function filterItems(items, query, clubNameOf = () => '') {
  const q = normalizePlayerName(query);
  if (!q) return items;
  return items.filter(it => {
    const hay = [it.name, it.dbName, it.club, clubNameOf(it.club)].map(normalizePlayerName).join(' | ');
    return hay.includes(q);
  });
}
