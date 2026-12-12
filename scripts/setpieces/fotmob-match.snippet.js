// Plak deze code (de hele inhoud) in javascript_tool op een FotMob-wedstrijdpagina in de ingebouwde browser.
// Geeft één regel JSON terug: competitie, ploegen, en per speler corners en rechtstreekse vrije trappen, plus
// de penalty's uit de schotenkaart. Bewaar de regels samen in data/setpieces/inbox/<iets>.json (een JSON-lijst)
// en draai dan npm run setpieces:add. Zie .claude/skills/setpieces/SKILL.md.
(() => {
  const pp = JSON.parse(document.getElementById('__NEXT_DATA__').textContent).props.pageProps;
  const g = pp.general ?? {};
  const c = pp.content ?? {};
  const side = teamId => (teamId === g.homeTeam?.id ? 'h' : teamId === g.awayTeam?.id ? 'a' : '?');
  const players = {};
  for (const p of Object.values(c.playerStats ?? {})) {
    const corners = p.stats?.find(s => s.key === 'attack' || s.title === 'Attack')?.stats?.Corners?.stat?.value ?? 0;
    if (corners) players[p.name] = { s: side(p.teamId), c: corners, fk: 0 };
  }
  const pens = [];
  for (const s of c.shotmap?.shots ?? []) {
    if (s.situation === 'FreeKick') {
      players[s.playerName] ??= { s: side(s.teamId), c: 0, fk: 0 };
      players[s.playerName].fk++;
    }
    if (s.situation === 'Penalty') pens.push([s.playerName, side(s.teamId), s.min, s.eventType]);
  }
  return JSON.stringify({
    id: String(g.matchId), league: g.parentLeagueId ?? g.leagueId, round: g.matchRound, utc: g.matchTimeUTCDate,
    finished: !!g.finished, home: g.homeTeam?.name, away: g.awayTeam?.name,
    statsAvailable: Object.keys(c.playerStats ?? {}).length > 0,
    players: Object.entries(players).map(([name, v]) => [name, v.s, v.c, v.fk]),
    pens,
  });
})()
