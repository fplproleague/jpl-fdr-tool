// Plak deze code in javascript_tool op https://www.fotmob.com/leagues/40/matches/first-division in de
// ingebouwde browser. Geeft de gespeelde wedstrijden van de laatste 6 speeldagen terug als JSON-lijst
// [id, url, speeldag, datum, thuis, uit]. Bewaar die als data/setpieces/fotmob-fixtures.json en draai
// npm run setpieces:todo: dat zegt welke wedstrijdpagina's nog gelezen moeten worden.
// De link is bewust /match/<id>: de gewone link met ploegnamen toont soms een andere wedstrijd tussen
// dezelfde ploegen (bv. een bekermatch).
(() => {
  const pp = JSON.parse(document.getElementById('__NEXT_DATA__').textContent).props.pageProps;
  const all = (pp.fixtures?.allMatches ?? []).filter(m => m.status?.finished && !m.status?.cancelled);
  const rounds = [...new Set(all.map(m => Number(m.round)))].sort((a, b) => b - a).slice(0, 6);
  return JSON.stringify(all
    .filter(m => rounds.includes(Number(m.round)))
    .map(m => [m.id, 'https://www.fotmob.com/match/' + m.id, Number(m.round), m.status.utcTime.slice(0, 10), m.home.name, m.away.name]));
})()
