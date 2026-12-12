// De regels achter het wekelijkse set-piece-voorstel (zie .claude/skills/setpieces/SKILL.md). Puur: krijgt
// alle gegevens binnen, haalt zelf niets op. Getest in rules.test.js.
//
// Afspraken met de eigenaar (december 2026):
// - Wie in de lijst staat, wordt ook in de basis verwacht (staat in de Verwachte XI) en is niet geblesseerd of
//   geschorst. Een geblesseerde vaste nemer verdwijnt tijdelijk; zodra hij terug in de basis staat, komt hij
//   vanzelf terug (de penaltygeschiedenis onthoudt hem).
// - Een penalty van iemand anders telt pas als wissel van nemer als de vaste nemer op dat moment nog op het
//   veld stond. Stond hij er niet meer (gewisseld, niet opgesteld), dan verandert er niets.
import { findName, formatCell, parseCell, sameName, shortName } from './names.js';

export const CORNER_WINDOW = 4;        // laatste 4 competitiewedstrijden van de club
export const CORNER_MIN_MATCHES = 2;   // minder wedstrijden met data = geen voorstel
export const CORNER_NEW_MIN = 2;       // een nieuwe naam: minstens 2 corners ...
export const CORNER_NEW_SHARE = 0.15;  // ... en minstens 15% van de corners van de ploeg
export const CORNER_KEEP_SHARE = 0.10; // wie al in de lijst staat, blijft vanaf 10%
export const MAX_NAMES = 3;
export const FREEKICK_WINDOW = 6;      // rechtstreekse vrije trappen: laatste 6 wedstrijden
export const FREEKICK_NEW_MIN = 2;     // een nieuwe naam: minstens 2 rechtstreekse schoten

// --- Beschikbaarheid ------------------------------------------------------------------------------------

// starters: korte namen uit de Verwachte XI van de club (null = geen XI bekend: dan telt iedereen als basis).
// out: namen die geblesseerd of geschorst zijn volgens de goedgekeurde meldingen.
export function availabilityOf(name, { starters, out = [] }) {
  if (findName(out, name)) return { ok: false, why: 'geblesseerd of geschorst' };
  if (starters && !findName(starters, name)) return { ok: false, why: 'niet in de verwachte basis' };
  return { ok: true, why: '' };
}

// --- Penalty's ------------------------------------------------------------------------------------------

// Stond deze speler op het veld in die minuut? lineup = { starters: [...], subs: [{ minute, out, in }] }.
// null = onbekend (geen opstelling).
export function onPitchAt(lineup, name, minute) {
  if (!lineup || !Array.isArray(lineup.starters)) return null;
  let on = lineup.starters.some(p => sameName(p, name));
  const subs = [...(lineup.subs ?? [])].sort((a, b) => a.minute - b.minute);
  for (const sub of subs) {
    if (sub.minute > minute) break;
    if (sameName(sub.out, name)) on = false;
    if (sameName(sub.in, name)) on = true;
  }
  return on;
}

// Loopt alle penalty's van de club in volgorde af en houdt bij wie de vaste nemer is.
// penalties: [{ date, minute, player, outcome, lineup, label }], seed: de nemer waarmee we starten (de sheet,
// of een beslissing van de eigenaar).
export function designatedTaker(penalties, seed = null) {
  const sorted = [...penalties].sort((a, b) => (a.date === b.date ? a.minute - b.minute : a.date < b.date ? -1 : 1));
  let designated = seed;
  const events = [];
  for (const p of sorted) {
    const what = `${p.label}: ${p.player} (${p.minute}', ${outcomeText(p.outcome)})`;
    if (!designated) {
      designated = p.player;
      events.push({ ...p, effect: 'eerste', text: `${what}: eerste penalty, ${p.player} wordt de nemer` });
    } else if (sameName(p.player, designated)) {
      events.push({ ...p, effect: 'vast', text: what });
    } else {
      const on = onPitchAt(p.lineup, designated, p.minute);
      if (on === false) {
        events.push({ ...p, effect: 'genegeerd', text: `${what}: telt niet, ${designated} stond niet (meer) op het veld` });
      } else {
        const why = on === null ? 'opstelling onbekend' : `${designated} stond nog op het veld`;
        events.push({ ...p, effect: 'wissel', text: `${what}: nieuwe nemer, ${why}` });
        designated = p.player;
      }
    }
  }
  return { designated, events };
}

function outcomeText(outcome) {
  return { scored: 'gescoord', missed: 'gemist', unclear: 'uitkomst onduidelijk' }[outcome] ?? outcome;
}

// penalties: enkel de penalty's sinds de laatste update van de lijst (de lijst zelf is het vertrekpunt).
// allPenalties: het hele seizoen, om een vervanger te zoeken. regular: de vaste nemer die tijdelijk uit de
// lijst verdween (blessure, schorsing); staat hij terug in de basis, dan komt hij terug.
export function proposePenalties({ current, penalties, allPenalties = penalties, seed, regular = null, starters, out, knownShortNames }) {
  const cell = parseCell(current);
  const { designated, events } = designatedTaker(penalties, seed ?? cell.names[0] ?? null);
  const notes = [];
  const flags = [];
  const changes = events.filter(e => e.effect === 'wissel' || e.effect === 'genegeerd');
  for (const e of changes) notes.push(e.text);
  if (!designated) return { value: current, notes, flags: ['geen penaltynemer bekend: zelf invullen'] };

  let name = shortName(designated, knownShortNames);
  if (regular && !sameName(regular, name) && availabilityOf(regular, { starters, out }).ok
      && !events.some(e => e.effect === 'wissel')) {
    notes.push(`${regular} (de vaste nemer) staat terug in de verwachte basis`);
    name = regular;
  }
  const avail = availabilityOf(name, { starters, out });
  let first = name;
  let uncertain = false;
  if (!avail.ok) {
    notes.push(`${name} is de vaste nemer, maar ${avail.why}`);
    const recentOthers = [...allPenalties]
      .sort((a, b) => (a.date === b.date ? b.minute - a.minute : a.date < b.date ? 1 : -1))
      .map(p => shortName(p.player, knownShortNames))
      .concat(cell.names)
      .filter(n => !sameName(n, name));
    const backup = recentOthers.find(n => availabilityOf(n, { starters, out }).ok);
    if (!backup) {
      flags.push(`geen beschikbare vervanger voor ${name} gevonden: zelf invullen`);
      return { value: current, notes, flags };
    }
    first = backup;
    uncertain = true;
    notes.push(`voorstel: ${backup} (nam eerder een penalty of stond al als tweede in de lijst)`);
  }
  const extra = cell.names.filter(n => !sameName(n, first) && !sameName(n, name) && availabilityOf(n, { starters, out }).ok);
  const value = formatCell([first, ...extra].slice(0, 2), uncertain || (cell.uncertain && sameName(first, cell.names[0] ?? '')));
  // Bij een tijdelijke vervanger onthouden we de vaste nemer (in decisions.json), zodat hij later terugkomt.
  return { value, notes, flags, rememberRegular: sameName(first, name) ? null : name };
}

// --- Corners --------------------------------------------------------------------------------------------

// matches: de FotMob-wedstrijden van de club, nieuwste eerst. Telt de corners per speler van deze club.
export function cornerCounts(matches, club) {
  const counts = new Map();
  let total = 0;
  for (const m of matches) {
    for (const p of m.players) {
      if (p.club !== club || !p.corners) continue;
      counts.set(p.name, (counts.get(p.name) ?? 0) + p.corners);
      total += p.corners;
    }
  }
  return { total, players: [...counts.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n) };
}

export function proposeCorners({ current, matches, club, starters, out, knownShortNames }) {
  const cell = parseCell(current);
  const recent = matches.slice(0, CORNER_WINDOW);
  const notes = [];
  if (recent.length < CORNER_MIN_MATCHES) {
    return { value: current, notes, flags: [`te weinig wedstrijden met cornerdata (${recent.length})`], counts: null };
  }
  const counts = cornerCounts(recent, club);
  const keep = [];
  for (const { name, n } of counts.players) {
    const short = shortName(name, knownShortNames);
    const listed = !!findName(cell.names, short);
    const share = counts.total ? n / counts.total : 0;
    // Wie al in de lijst staat, blijft zolang hij nog corners neemt; een nieuwe naam moet duidelijk zijn.
    const qualifies = listed ? share >= CORNER_KEEP_SHARE : n >= CORNER_NEW_MIN && share >= CORNER_NEW_SHARE;
    if (!qualifies) continue;
    const avail = availabilityOf(short, { starters, out });
    if (!avail.ok) {
      notes.push(`${short} (${n} corners) weggelaten: ${avail.why}`);
      continue;
    }
    keep.push(short);
  }
  for (const name of cell.names) {
    if (!counts.players.some(p => sameName(shortName(p.name, knownShortNames), name))) {
      notes.push(`${name} nam geen corners in de laatste ${recent.length} wedstrijden`);
    }
  }
  const summary = counts.players.map(p => `${shortName(p.name, knownShortNames)} ${p.n}`).join(', ');
  notes.unshift(`corners laatste ${recent.length} wedstrijden (${counts.total}): ${summary || 'geen'}`);
  if (!keep.length) return { value: current, notes, flags: ['geen beschikbare cornernemer gevonden: zelf nakijken'], counts };
  return { value: formatCell(keep.slice(0, MAX_NAMES)), notes, flags: [], counts };
}

// --- Vrije trappen --------------------------------------------------------------------------------------

// Enkel rechtstreekse schoten uit een vrije trap zijn bekend (FotMob). Voorzetten uit een vrije trap staan
// in geen enkele gratis bron: daarvoor blijft de lijst van de eigenaar staan, en vallen we zo nodig terug op
// de cornernemers (met "?").
export function proposeFreeKicks({ current, matches, club, starters, out, knownShortNames, cornerValue }) {
  const cell = parseCell(current);
  const recent = matches.slice(0, FREEKICK_WINDOW);
  const shots = new Map();
  for (const m of recent) {
    for (const p of m.players) {
      if (p.club !== club || !p.fkShots) continue;
      shots.set(p.name, (shots.get(p.name) ?? 0) + p.fkShots);
    }
  }
  const notes = [];
  const list = [...shots.entries()].sort((a, b) => b[1] - a[1]);
  if (list.length) notes.push(`rechtstreekse vrije trappen laatste ${recent.length} wedstrijden: ${list.map(([n, k]) => `${shortName(n, knownShortNames)} ${k}`).join(', ')}`);

  const keep = [];
  for (const name of cell.names) {
    const avail = availabilityOf(name, { starters, out });
    if (avail.ok) keep.push(name);
    else notes.push(`${name} weggelaten: ${avail.why}`);
  }
  for (const [full, k] of list) {
    const short = shortName(full, knownShortNames);
    if (findName(keep, short) || k < FREEKICK_NEW_MIN) continue;
    const avail = availabilityOf(short, { starters, out });
    if (!avail.ok) { notes.push(`${short} (${k} rechtstreekse vrije trappen) weggelaten: ${avail.why}`); continue; }
    keep.push(short);
    notes.push(`${short} toegevoegd: ${k} rechtstreekse vrije trappen`);
  }
  if (keep.length) return { value: formatCell(keep.slice(0, MAX_NAMES), cell.uncertain), notes, flags: [] };
  const fallback = parseCell(cornerValue).names;
  if (fallback.length) {
    notes.push('niemand uit de lijst is beschikbaar: de cornernemer als voorlopige keuze');
    return { value: formatCell(fallback.slice(0, 2), true), notes, flags: ['vrije trappen: voorlopige keuze, zelf nakijken'] };
  }
  return { value: current, notes, flags: ['geen beschikbare vrijetrapnemer gevonden: zelf invullen'] };
}

// --- Eén club -------------------------------------------------------------------------------------------

// decision: wat de eigenaar eerder besliste of wat we moeten onthouden (data/setpieces/decisions.json), bv.
// { penalties: { player: 'Tresoldi', since: '2026-12-12', regular: 'Eckert' }, corners: { value: 'Seys', untilGw: 16 } }
// listGw: tot welke speeldag de lijst in de sheet bijgewerkt is ("Updated GW"); enkel nieuwere penalty's tellen.
export function proposeClub({ row, club, penalties, fotmobMatches, starters, out, decision = {}, gw, listGw = 0 }) {
  const knownShortNames = [...(starters ?? []), ...parseCell(row.penalties).names, ...parseCell(row.corners).names, ...parseCell(row.freeKicks).names];
  const locked = col => decision[col]?.value != null && (decision[col].untilGw == null || gw <= decision[col].untilGw);

  const penSince = decision.penalties?.since;
  const pen = locked('penalties')
    ? { value: decision.penalties.value, notes: ['vastgezet door de eigenaar'], flags: [] }
    : proposePenalties({
        current: row.penalties,
        penalties: penalties.filter(p => (penSince ? p.date > penSince : (p.gw ?? 99) > listGw)),
        allPenalties: penalties,
        seed: decision.penalties?.player ?? null,
        regular: decision.penalties?.regular ?? null,
        starters, out, knownShortNames,
      });
  const cor = locked('corners')
    ? { value: decision.corners.value, notes: ['vastgezet door de eigenaar'], flags: [] }
    : proposeCorners({ current: row.corners, matches: fotmobMatches, club, starters, out, knownShortNames });
  const fk = locked('freeKicks')
    ? { value: decision.freeKicks.value, notes: ['vastgezet door de eigenaar'], flags: [] }
    : proposeFreeKicks({ current: row.freeKicks, matches: fotmobMatches, club, starters, out, knownShortNames, cornerValue: cor.value });

  // Enkel een andere volgorde van de tweede en derde naam is geen wijziging; een andere eerste keuze wel.
  const same = (a, b) => {
    const x = parseCell(a);
    const y = parseCell(b);
    if (x.uncertain !== y.uncertain || x.names.length !== y.names.length) return false;
    if (!x.names.length) return true;
    return sameName(x.names[0], y.names[0]) && x.names.every(n => y.names.some(m => sameName(n, m)));
  };
  return {
    club,
    penalties: { current: row.penalties, ...pen, changed: !same(pen.value, row.penalties) },
    corners: { current: row.corners, ...cor, changed: !same(cor.value, row.corners) },
    freeKicks: { current: row.freeKicks, ...fk, changed: !same(fk.value, row.freeKicks) },
  };
}
