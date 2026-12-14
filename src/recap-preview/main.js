// Voorbeeldpagina (recap-voorbeeld.html): de speeldagrecap met een voorbeeldteam uit /api/players, of met
// een zelf gekozen team ("Eigen team", zie customTeam.js) om de recap van je echte team te delen zonder je
// Team Planner te veranderen. Niet gelinkt vanaf de site en niet in de sitemap.
import { gameweekRecap } from '../recap';
import { drawRecap, recapLabels } from '../recapImage';
import { t as translate } from '../i18n';
import { TEAM_PLANNER_SLOT_POSITIONS } from '../constants';
import { buildIndex } from '../data/usePlayerIndex';
import { loadMyRankTeam } from '../myRankTeam';
import { loadOfficial } from '../recapOfficial';
import { DEFAULT_BENCH, TEAM_PLANNER_V2_KEY, lineupForGw, sanitizeV2, teamAtGw } from '../teamPlanner';
import {
  customRecapArgs, customTeamFromPlanner, customTeamProblems, emptyCustomTeam, loadCustomTeam, saveCustomTeam,
  toggleBench,
} from './customTeam';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };
const $ = (id) => document.getElementById(id);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();

// 15 spelers in de volgorde van de planner-slots: 2 GK, 5 DEF, 5 MID, 3 FWD (de beste eerst).
function sampleTeam(players, gw) {
  const pts = p => p.w?.pts?.[gw - 1] ?? 0;
  const pick = (pos, n) => players
    .filter(p => p.pos === pos && (p.w?.min?.[gw - 1] ?? 0) > 0)
    .sort((a, b) => pts(b) - pts(a))
    .slice(0, n);
  return [...pick('GK', 2), ...pick('DEF', 5), ...pick('MID', 5), ...pick('FWD', 3)];
}

function sampleRecap(players, gw, extras) {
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
    ...extras,
  });
}

let data = null;
let byId = new Map();
let index = null;
let team = loadCustomTeam(storage);
const followed = loadMyRankTeam(storage);
const labelToId = new Map();
const idToLabel = new Map();
const officialCache = new Map();
let renderId = 0;

const mode = () => $('mode').value;
const gwNow = () => Number($('gw').value);
const ptsOf = (p, gw) => p?.w?.pts?.[gw - 1];

// --- lijst met spelers per positie (voor de invoervelden) ---------------------------------------
function buildDatalists() {
  const counts = new Map();
  for (const p of data.players) {
    const base = `${p.short || p.name} · ${p.club}`;
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) {
    const list = document.createElement('datalist');
    list.id = `dl-${pos}`;
    data.players
      .filter(p => p.pos === pos)
      .sort((a, b) => (a.short || a.name).localeCompare(b.short || b.name))
      .forEach(p => {
        const base = `${p.short || p.name} · ${p.club}`;
        const label = counts.get(base) > 1 ? `${p.name} · ${p.club}` : base;
        labelToId.set(label.toLowerCase(), p.id);
        idToLabel.set(p.id, label);
        list.append(new Option(label));
      });
    document.body.append(list);
  }
}

// --- tabel met de 15 plaatsen ------------------------------------------------------------------
function buildSlots() {
  const body = $('slots');
  body.textContent = '';
  TEAM_PLANNER_SLOT_POSITIONS.forEach((pos, slot) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="pos">${pos}</td>
      <td><input type="text" list="dl-${pos}" data-slot="${slot}" autocomplete="off" /></td>
      <td class="pts" data-pts="${slot}"></td>
      <td class="c"><input type="checkbox" data-bench="${slot}" aria-label="Bank" /></td>
      <td class="c"><input type="radio" name="captain" data-captain="${slot}" aria-label="Kapitein" /></td>
      <td class="c"><input type="radio" name="vice" data-vice="${slot}" aria-label="Vice" /></td>`;
    body.append(tr);
  });
  body.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.slot != null) {
      const slot = Number(el.dataset.slot);
      const value = el.value.trim();
      const id = labelToId.get(value.toLowerCase()) ?? null;
      team = { ...team, ids: team.ids.map((old, i) => (i === slot ? (value ? id : null) : old)) };
      el.classList.toggle('bad', !!value && id == null);
      if (value && id == null) return; // ongeldige tekst: laten staan, niet bewaren
    } else if (el.dataset.bench != null) {
      team = toggleBench(team, Number(el.dataset.bench));
    } else if (el.dataset.captain != null) {
      const slot = Number(el.dataset.captain);
      team = { ...team, captain: slot, vice: team.vice === slot ? null : team.vice };
    } else if (el.dataset.vice != null) {
      const slot = Number(el.dataset.vice);
      team = { ...team, vice: slot, captain: team.captain === slot ? null : team.captain };
    }
    saveCustomTeam(storage, team);
    render();
  });
}

function fillSlots() {
  const gw = gwNow();
  TEAM_PLANNER_SLOT_POSITIONS.forEach((_, slot) => {
    const id = team.ids[slot];
    const input = document.querySelector(`[data-slot="${slot}"]`);
    if (!input.classList.contains('bad')) input.value = id != null ? (idToLabel.get(id) ?? '') : '';
    const p = id != null ? byId.get(id) : null;
    document.querySelector(`[data-pts="${slot}"]`).textContent = p ? String(ptsOf(p, gw) ?? '–') : '';
    const onBench = team.bench.includes(slot);
    document.querySelector(`[data-bench="${slot}"]`).checked = onBench;
    const c = document.querySelector(`[data-captain="${slot}"]`);
    const v = document.querySelector(`[data-vice="${slot}"]`);
    c.checked = team.captain === slot;
    v.checked = team.vice === slot;
    c.disabled = onBench;
    v.disabled = onBench;
  });
  const name = (slot) => { const p = byId.get(team.ids[slot]); return p ? (p.short || p.name) : '(leeg)'; };
  $('bench-order').textContent = team.bench.length ? `Bankvolgorde: ${team.bench.map(name).join(', ')}` : '';
  $('team-name').value = team.teamName;
}

// --- keuzes bovenaan die van de modus afhangen ---------------------------------------------------
function setModeOptions() {
  const custom = mode() === 'custom';
  $('custom').hidden = !custom;
  $('name-label').hidden = custom;
  const rank = $('rank');
  rank.textContent = '';
  if (custom) {
    if (followed) rank.add(new Option(`officieel (${followed.naam})`, 'official'));
    rank.add(new Option('zonder', 'none'));
  } else {
    rank.add(new Option('met (voorbeeld)', 'sample'));
    rank.add(new Option('zonder', 'none'));
  }
}

async function officialFor(gw) {
  if (!followed) return null;
  const key = `${gw}|${gw === data.gw}`;
  if (!officialCache.has(key)) officialCache.set(key, loadOfficial(followed, gw, gw === data.gw).catch(() => null));
  return officialCache.get(key);
}

// --- tekenen --------------------------------------------------------------------------------------
async function render() {
  const id = ++renderId;
  const gw = gwNow();
  const lang = $('lang').value;
  const extra = $('extra').value;
  const extras = {
    boosters: extra === 'benchBoost' || extra === 'tripleCaptain' ? { [extra]: gw } : {},
    transferCost: extra === 'hits' ? 4 : 0,
  };
  $('official-note').textContent = '';
  let recap;
  let official = null;
  let teamName = null;

  if (mode() === 'custom') {
    fillSlots();
    const problems = customTeamProblems(team, byId);
    $('problems').textContent = '';
    problems.forEach(text => { const li = document.createElement('li'); li.textContent = text; $('problems').append(li); });
    if (problems.length) {
      $('download').disabled = true;
      $('out').removeAttribute('src');
      $('status').textContent = 'Vul het team aan om de afbeelding te zien.';
      return;
    }
    recap = gameweekRecap({ ...customRecapArgs(team, byId, gw), ...extras });
    teamName = team.teamName || followed?.naam || null;
    if ($('rank').value === 'official') {
      $('status').textContent = 'Officiële score en rang ophalen...';
      official = await officialFor(gw);
      if (id !== renderId) return;
      if (!official) $('official-note').textContent = `Team "${followed.naam}" niet gevonden in het klassement van GW${gw}: de afbeelding toont de som van dit team, zonder rang.`;
      else if (official.points !== recap.total) {
        $('official-note').textContent = `Dit team haalt ${recap.total} punten, officieel waren het er ${official.points}. De afbeelding toont de officiële score; klopt het team (bank, kapitein, transfers)?`;
      }
    }
  } else {
    recap = sampleRecap(data.players, gw, extras);
    official = $('rank').value === 'sample' ? { points: recap.total, gwRank: 1234, overallRank: 12345 } : null;
    teamName = $('name').value ? 'Voorbeeldteam' : null;
  }

  const t = (key, vars) => translate(lang, key, vars);
  const labels = recapLabels({ t, recap, official, number: new Intl.NumberFormat(LOCALES[lang]) });
  $('status').textContent = 'Tekenen...';
  const canvas = document.createElement('canvas');
  await drawRecap(canvas, { recap, labels, official, teamName });
  if (id !== renderId) return;
  $('out').src = canvas.toDataURL('image/png');
  $('download').disabled = false;
  $('status').textContent = '';
}

function download() {
  const src = $('out').getAttribute('src');
  if (!src) return;
  const a = document.createElement('a');
  a.href = src;
  a.download = `recap-gw${gwNow()}.png`;
  a.click();
}

function takeFromPlanner() {
  const gw = gwNow();
  let planner = null;
  try { planner = sanitizeV2(JSON.parse(storage?.getItem(TEAM_PLANNER_V2_KEY) ?? 'null'), gw); } catch { planner = null; }
  if (!planner || planner.players.every(p => !p.name)) {
    window.alert('Geen Team Planner-team gevonden in deze browser.');
    return;
  }
  if (team.ids.some(id => id != null) && !window.confirm('Je eigen team hier vervangen door het Team Planner-team van GW' + gw + '?')) return;
  const squad = teamAtGw(planner.players, planner.transfersBySlot, gw);
  const lineup = lineupForGw(planner, gw, DEFAULT_BENCH);
  team = customTeamFromPlanner(squad, lineup, index.find, team.teamName);
  document.querySelectorAll('[data-slot]').forEach(el => el.classList.remove('bad'));
  saveCustomTeam(storage, team);
  render();
}

async function start() {
  const response = await fetch('/api/players');
  data = await response.json();
  byId = new Map(data.players.map(p => [p.id, p]));
  index = buildIndex(data);
  buildDatalists();
  buildSlots();
  const last = data.gw || 1;
  for (let gw = last; gw >= 1; gw--) $('gw').add(new Option(`GW${gw}`, String(gw)));
  if (team.ids.some(id => id != null)) $('mode').value = 'custom';
  setModeOptions();
  await document.fonts.ready;
  $('mode').addEventListener('change', () => { setModeOptions(); render(); });
  ['gw', 'lang', 'rank', 'extra', 'name'].forEach(id => $(id).addEventListener('change', render));
  $('team-name').addEventListener('change', () => {
    team = { ...team, teamName: $('team-name').value.replace(/\s+/g, ' ').trim().slice(0, 40) };
    saveCustomTeam(storage, team);
    render();
  });
  $('from-planner').addEventListener('click', takeFromPlanner);
  $('clear').addEventListener('click', () => {
    if (!window.confirm('Alle spelers van je eigen team hier wissen?')) return;
    team = { ...emptyCustomTeam(), teamName: team.teamName };
    document.querySelectorAll('[data-slot]').forEach(el => el.classList.remove('bad'));
    saveCustomTeam(storage, team);
    render();
  });
  $('download').addEventListener('click', download);
  await render();
}

start().catch(() => { $('status').textContent = 'Spelers laden mislukt.'; });
