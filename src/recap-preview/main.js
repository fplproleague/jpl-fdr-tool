// Voorbeeldpagina (recap-voorbeeld.html): de speeldagrecap met een voorbeeldteam uit /api/players, om het
// ontwerp te bekijken zonder eigen team. Niet gelinkt vanaf de site en niet in de sitemap.
import { gameweekRecap } from '../recap';
import { drawRecap, recapLabels } from '../recapImage';
import { t as translate } from '../i18n';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };
const $ = (id) => document.getElementById(id);

// 15 spelers in de volgorde van de planner-slots: 2 GK, 5 DEF, 5 MID, 3 FWD (de beste eerst).
function sampleTeam(players, gw) {
  const pts = p => p.w?.pts?.[gw - 1] ?? 0;
  const pick = (pos, n) => players
    .filter(p => p.pos === pos && (p.w?.min?.[gw - 1] ?? 0) > 0)
    .sort((a, b) => pts(b) - pts(a))
    .slice(0, n);
  return [...pick('GK', 2), ...pick('DEF', 5), ...pick('MID', 5), ...pick('FWD', 3)];
}

function buildRecap(players, gw, booster) {
  const team = sampleTeam(players, gw);
  const bench = [1, 6, 11, 14];
  const eleven = team.map((_, i) => i).filter(i => !bench.includes(i));
  const byPts = [...eleven].sort((a, b) => (team[b].w.pts[gw - 1] ?? 0) - (team[a].w.pts[gw - 1] ?? 0));
  return gameweekRecap({
    players: team.map(p => ({ name: p.short || p.name, teamCode: p.club, photo: p.photo })),
    bench,
    captain: byPts[0],
    vice: byPts[1],
    gw,
    boosters: { [booster]: gw },
    transferCost: booster === 'hits' ? 4 : 0,
    statsFor: slot => ({ pts: team[slot].w.pts[gw - 1] ?? 0, min: team[slot].w.min[gw - 1] ?? 0 }),
  });
}

let data = null;

async function render() {
  const gw = Number($('gw').value);
  const lang = $('lang').value;
  const recap = buildRecap(data.players, gw, $('extra').value);
  const official = $('rank').value === '1' ? { points: recap.total, gwRank: 1234, overallRank: 12345 } : null;
  const t = (key, vars) => translate(lang, key, vars);
  const labels = recapLabels({ t, recap, official, number: new Intl.NumberFormat(LOCALES[lang]) });
  $('status').textContent = 'Tekenen...';
  const canvas = document.createElement('canvas');
  await drawRecap(canvas, { recap, labels, official, teamName: $('name').value ? 'Voorbeeldteam' : null });
  $('out').src = canvas.toDataURL('image/png');
  $('status').textContent = '';
}

async function start() {
  const response = await fetch('/api/players');
  data = await response.json();
  const last = data.gw || 1;
  for (let gw = last; gw >= 1; gw--) $('gw').add(new Option(`GW${gw}`, String(gw)));
  await document.fonts.ready;
  ['gw', 'lang', 'rank', 'extra', 'name'].forEach(id => $(id).addEventListener('change', render));
  await render();
}

start().catch(err => { $('status').textContent = `Er ging iets mis: ${err.message}`; });
