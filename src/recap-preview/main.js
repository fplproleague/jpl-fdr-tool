// Tijdelijke vergelijkingspagina (recap-voorbeeld.html): de drie ontwerpen van de speeldagrecap onder
// elkaar, met een voorbeeldteam uit /api/players. Niet gelinkt vanaf de site.
import { gameweekRecap } from '../recap';
import { drawRecap, pitchName } from '../recapImage';
import { drawRecapV2 } from '../recapImageV2';
import { t as translate } from '../i18n';

const DESIGNS = [
  ['classic', 'A', 'Huidig'],
  ['shirts', 'B', 'Nieuw met truitjes'],
  ['faces', 'C', 'Nieuw met gezichten'],
];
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

function buildRecap(players, gw) {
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
    statsFor: slot => ({ pts: team[slot].w.pts[gw - 1] ?? 0, min: team[slot].w.min[gw - 1] ?? 0 }),
  });
}

function labelsFor(lang, recap, official) {
  const t = (key, vars) => translate(lang, key, vars);
  const number = new Intl.NumberFormat(LOCALES[lang]);
  const gw = recap.gw;
  return {
    gameweek: t('recap.img.gameweek', { gw }),
    myTeam: t('recap.img.myTeam'),
    points: t('recap.img.points'),
    gwRank: official ? t('recap.img.gwRank', { gw, rank: number.format(official.gwRank) }) : null,
    overallRank: official ? t('recap.img.overallRank', { rank: number.format(official.overallRank) }) : null,
    captainLabel: t('recap.img.captain'),
    captain: recap.captain ? `${pitchName(recap.captain.name)} · ${recap.captainPoints}` : null,
    bestLabel: t('recap.img.best'),
    best: recap.best ? `${pitchName(recap.best.name)} · ${recap.best.pts}` : null,
    benchLabel: t('recap.img.bench'),
    bench: t('recap.img.benchPoints', { count: recap.benchPoints }),
    hitsLabel: t('recap.img.hits'),
    boosterLabel: t('recap.img.booster'),
    booster: null,
  };
}

let data = null;

async function render() {
  const gw = Number($('gw').value);
  const lang = $('lang').value;
  const recap = buildRecap(data.players, gw);
  const official = $('rank').value === '1' ? { points: recap.total, gwRank: 1234, overallRank: 12345 } : null;
  const options = { recap, labels: labelsFor(lang, recap, official), official, teamName: 'Voorbeeldteam' };
  $('status').textContent = 'Tekenen...';
  const out = $('out');
  out.textContent = '';
  for (const [design, letter, title] of DESIGNS) {
    const canvas = document.createElement('canvas');
    if (design === 'classic') drawRecap(canvas, options);
    else await drawRecapV2(canvas, { ...options, style: design });
    const section = document.createElement('section');
    const h2 = document.createElement('h2');
    h2.innerHTML = `<span>${letter}</span> · ${title}`;
    const img = document.createElement('img');
    img.alt = title;
    img.src = canvas.toDataURL('image/png');
    section.append(h2, img);
    out.append(section);
  }
  $('status').textContent = '';
}

async function start() {
  const response = await fetch('/api/players');
  data = await response.json();
  const last = data.gw || 1;
  for (let gw = last; gw >= 1; gw--) $('gw').add(new Option(`GW${gw}`, String(gw)));
  await document.fonts.ready;
  ['gw', 'lang', 'rank'].forEach(id => $(id).addEventListener('change', render));
  await render();
}

start().catch(err => { $('status').textContent = `Er ging iets mis: ${err.message}`; });
