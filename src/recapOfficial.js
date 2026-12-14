// De officiële score en rang van het gevolgde team ("Mijn team volgen" in Klassement) voor de
// speeldagrecap. Gebruikt door de recap in de Team Planner (src/components/RecapSheet.jsx) en door de
// voorbeeldpagina (src/recap-preview/main.js).
import { findTeamRow } from './myRankTeam';

async function fetchRankings(params) {
  const response = await fetch(`/api/rankings?${new URLSearchParams(params)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(body?.rows)) throw new Error(body?.error || `HTTP ${response.status}`);
  return body;
}

// team = { teamId, naam }. Geeft { points, gwRank, overallRank } of null.
// latest = de bekeken speeldag is de laatst gespeelde: enkel dan klopt de algemene rang van nu.
export async function loadOfficial(team, gw, latest) {
  const week = await findTeamRow(page => fetchRankings({ type: 'week', weekId: gw, name: team.naam, page }), team.teamId);
  if (!week) return null;
  let overallRank = null;
  if (latest) {
    const general = await findTeamRow(page => fetchRankings({ type: 'general', name: team.naam, page }), team.teamId).catch(() => null);
    overallRank = general?.rank ?? null;
  }
  return { points: week.points, gwRank: week.rank, overallRank };
}
