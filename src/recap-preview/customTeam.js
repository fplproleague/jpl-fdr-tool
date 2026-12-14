// "Eigen team" op de voorbeeldpagina van de speeldagrecap (recap-voorbeeld.html): de eigenaar stelt
// los van de Team Planner een team samen (15 spelers, bank, kapitein, vice, teamnaam) om de recap van
// zijn echte team te maken en te delen. De Team Planner zelf blijft onaangeroerd. Puur en getest; de
// pagina zelf staat in main.js. Bewaard in localStorage onder een eigen sleutel.
import { TEAM_PLANNER_SLOT_POSITIONS, VALID_FORMATIONS } from '../constants';

export const CUSTOM_TEAM_KEY = 'fpl_proleague_recap_custom_v1';
export const SQUAD_SIZE = TEAM_PLANNER_SLOT_POSITIONS.length; // 15: 2 GK, 5 DEF, 5 MID, 3 FWD
const DEFAULT_BENCH = [1, 6, 11, 14]; // 4-4-2, zoals in de planner

const isSlot = (v) => Number.isInteger(v) && v >= 0 && v < SQUAD_SIZE;

export function emptyCustomTeam() {
  return { ids: Array(SQUAD_SIZE).fill(null), bench: [...DEFAULT_BENCH], captain: null, vice: null, teamName: '' };
}

export function sanitizeCustomTeam(raw) {
  const team = emptyCustomTeam();
  if (!raw || typeof raw !== 'object') return team;
  if (Array.isArray(raw.ids)) {
    team.ids = team.ids.map((_, i) => (Number.isInteger(raw.ids[i]) ? raw.ids[i] : null));
  }
  if (Array.isArray(raw.bench)) team.bench = [...new Set(raw.bench.filter(isSlot))].slice(0, 4);
  team.captain = isSlot(raw.captain) ? raw.captain : null;
  team.vice = isSlot(raw.vice) && raw.vice !== team.captain ? raw.vice : null;
  team.teamName = String(raw.teamName ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return team;
}

export function loadCustomTeam(storage) {
  try {
    const raw = storage?.getItem(CUSTOM_TEAM_KEY);
    return raw ? sanitizeCustomTeam(JSON.parse(raw)) : emptyCustomTeam();
  } catch {
    return emptyCustomTeam();
  }
}

export function saveCustomTeam(storage, team) {
  try { storage?.setItem(CUSTOM_TEAM_KEY, JSON.stringify(sanitizeCustomTeam(team))); } catch { /* geen opslag */ }
}

// Een bankspeler aan- of afvinken. De volgorde van de bank (belangrijk voor de automatische wissels)
// is de volgorde waarin je aanvinkt. Een kapitein of vice die naar de bank gaat, verliest die rol.
export function toggleBench(team, slot) {
  const onBench = team.bench.includes(slot);
  const bench = onBench ? team.bench.filter(s => s !== slot) : [...team.bench, slot];
  return {
    ...team,
    bench,
    captain: !onBench && team.captain === slot ? null : team.captain,
    vice: !onBench && team.vice === slot ? null : team.vice,
  };
}

// Wat er nog ontbreekt of niet klopt, als zinnen voor de pagina (leeg = klaar om te tekenen).
// byId = Map id -> speler uit /api/players ({ short, name, pos, club, ... }).
export function customTeamProblems(team, byId) {
  const problems = [];
  const empty = team.ids.filter(id => id == null || !byId.has(id)).length;
  if (empty > 0) problems.push(`Nog ${empty} ${empty === 1 ? 'plaats' : 'plaatsen'} leeg.`);
  const seen = new Set();
  team.ids.forEach((id, slot) => {
    const p = id == null ? null : byId.get(id);
    if (!p) return;
    if (seen.has(id)) problems.push(`${p.short || p.name} staat er twee keer in.`);
    seen.add(id);
    if (p.pos && p.pos !== TEAM_PLANNER_SLOT_POSITIONS[slot]) {
      problems.push(`${p.short || p.name} is geen ${TEAM_PLANNER_SLOT_POSITIONS[slot]}.`);
    }
  });
  if (team.bench.length !== 4) {
    problems.push(`Vink precies 4 bankspelers aan (nu ${team.bench.length}).`);
  } else {
    const counts = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    TEAM_PLANNER_SLOT_POSITIONS.forEach((pos, i) => { if (!team.bench.includes(i)) counts[pos] += 1; });
    if (counts.GK !== 1) problems.push('Op de bank moet precies één keeper zitten.');
    else if (!VALID_FORMATIONS.some(([d, m, f]) => d === counts.DEF && m === counts.MID && f === counts.FWD)) {
      problems.push(`${counts.DEF}-${counts.MID}-${counts.FWD} is geen toegelaten formatie.`);
    }
  }
  if (team.captain == null) problems.push('Kies een kapitein.');
  return problems;
}

// De invoer voor gameweekRecap (src/recap.js) voor speeldag gw.
export function customRecapArgs(team, byId, gw) {
  const list = team.ids.map(id => (id == null ? null : byId.get(id) ?? null));
  return {
    players: list.map(p => (p ? { name: p.short || p.name, teamCode: p.club, photo: p.photo ?? null } : { name: '', teamCode: '' })),
    bench: team.bench,
    captain: team.captain,
    vice: team.vice,
    gw,
    statsFor: (slot) => (list[slot] ? { pts: list[slot].w?.pts?.[gw - 1] ?? 0, min: list[slot].w?.min?.[gw - 1] ?? 0 } : null),
  };
}

// Het team van de Team Planner op speeldag gw als startpunt. squad = teamAtGw(...) (15 { name, teamCode }),
// lineup = lineupForGw(...) ({ bench, captain, vice }), find(name, club) = speler uit /api/players of null.
export function customTeamFromPlanner(squad, lineup, find, teamName = '') {
  return sanitizeCustomTeam({
    ids: squad.map(p => (p?.name ? find(p.name, p.teamCode)?.id ?? null : null)),
    bench: lineup?.bench ?? DEFAULT_BENCH,
    captain: lineup?.captain ?? null,
    vice: lineup?.vice ?? null,
    teamName,
  });
}
