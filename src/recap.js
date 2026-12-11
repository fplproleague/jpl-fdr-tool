// Speeldagrecap (document "gaten en kansen", fase 2): de score van je Team Planner-team in een gespeelde
// speeldag, met de officiële regels (fantasy.proleague.be/info/rules), om als afbeelding te delen.
//
// - Basisspelers die niet in actie kwamen (0 minuten), worden na de speeldag automatisch gewisseld met
//   een bankspeler die wel speelde: een keeper enkel door de andere keeper, een veldspeler door de eerste
//   veldspeler op de bank (in de volgorde van de bank) die een geldige formatie oplevert.
// - Bankzitters (Bench Boost): alle 15 spelers tellen, er wordt niet gewisseld.
// - Kapitein x2 (3x Kapitein: x3). Speelde de kapitein niet, dan neemt de vice dat over; speelde die
//   ook niet, dan vervalt de verdubbeling. Ook een negatieve score wordt verdubbeld.
// - De puntenaftrek voor extra transfers (−4 per transfer) gaat eraf.
// Puur en getest; de afbeelding tekent src/recapImage.js (staand veld met kaartjes, bank eronder).
import { TEAM_PLANNER_SLOT_POSITIONS, VALID_FORMATIONS } from './constants';

const played = (stats) => (stats?.min ?? 0) > 0;

function formationValid(slots) {
  const counts = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
  slots.forEach(slot => { counts[TEAM_PLANNER_SLOT_POSITIONS[slot]] += 1; });
  return counts.GK === 1 && VALID_FORMATIONS.some(([d, m, f]) => d === counts.DEF && m === counts.MID && f === counts.FWD);
}

// players: de 15 slots ({ name, teamCode, ... }) in de bekeken speeldag; bench: 4 slotnummers in de
// volgorde van de bank; captain/vice: slotnummers (of null); statsFor(slot) = { pts, min } of null
// (niet gevonden / niet gespeeld); boosters = { benchBoost, tripleCaptain } (speeldag of null);
// transferCost = puntenaftrek van die speeldag.
export function gameweekRecap({ players, bench, captain = null, vice = null, gw, boosters = {}, statsFor, transferCost = 0 }) {
  const benchBoost = boosters.benchBoost === gw;
  const tripleCaptain = boosters.tripleCaptain === gw;
  const allSlots = players.map((_, i) => i);
  const benchOrder = [
    ...bench.filter(i => TEAM_PLANNER_SLOT_POSITIONS[i] === 'GK'),
    ...bench.filter(i => TEAM_PLANNER_SLOT_POSITIONS[i] !== 'GK'),
  ];
  const stats = Object.fromEntries(allSlots.map(i => [i, statsFor(i)]));

  // De elf die telt, na de automatische wissels.
  let eleven = allSlots.filter(i => !bench.includes(i));
  const subs = []; // { out, in }
  if (!benchBoost) {
    const used = new Set();
    const order = [...eleven].sort((a, b) => a - b); // keeper, verdedigers, middenvelders, aanvallers
    for (const out of order) {
      if (played(stats[out])) continue;
      const isKeeper = TEAM_PLANNER_SLOT_POSITIONS[out] === 'GK';
      const candidate = benchOrder.find(sub => {
        if (used.has(sub) || !played(stats[sub])) return false;
        if ((TEAM_PLANNER_SLOT_POSITIONS[sub] === 'GK') !== isKeeper) return false;
        return formationValid(eleven.map(s => (s === out ? sub : s)));
      });
      if (candidate == null) continue;
      used.add(candidate);
      eleven = eleven.map(s => (s === out ? candidate : s));
      subs.push({ out, in: candidate });
    }
  }
  const counted = new Set(benchBoost ? allSlots : eleven);
  // Voor de afbeelding: wie op het veld staat (de elf na de wissels; met Bankzitters de basiself) en wie op
  // de bank zit, in de volgorde van de bank (een gewisselde speler neemt de plaats van zijn vervanger in).
  const pitchSlots = benchBoost ? allSlots.filter(i => !bench.includes(i)) : eleven;
  const benchSlots = bench.map(b => subs.find(s => s.in === b)?.out ?? b);

  // Kapitein: wie van de twee als eerste speelde (de kapitein moet daarvoor niet in de elf blijven).
  const factor = tripleCaptain ? 3 : 2;
  let captainSlot = null;
  if (captain != null && played(stats[captain])) captainSlot = captain;
  else if (vice != null && played(stats[vice])) captainSlot = vice;

  const rows = allSlots.map(slot => {
    const pts = stats[slot]?.pts ?? 0;
    const isCounted = counted.has(slot);
    const multiplier = !isCounted ? 0 : slot === captainSlot ? factor : 1;
    return {
      slot,
      name: players[slot]?.name ?? '',
      teamCode: players[slot]?.teamCode ?? '',
      photo: players[slot]?.photo ?? null,
      position: TEAM_PLANNER_SLOT_POSITIONS[slot],
      pts,
      played: played(stats[slot]),
      counted: isCounted,
      multiplier,
      subIn: subs.some(s => s.in === slot),
      subOut: subs.some(s => s.out === slot),
    };
  });

  const playerPoints = rows.reduce((sum, r) => sum + r.pts * r.multiplier, 0);
  const countedRows = rows.filter(r => r.counted);
  // Beste speler: de hoogste eigen score (zonder kapiteinsbonus) onder wie meetelde.
  const best = [...countedRows].sort((a, b) => b.pts - a.pts || a.slot - b.slot)[0] ?? null;
  const benchPoints = rows.filter(r => !r.counted).reduce((sum, r) => sum + r.pts, 0);
  return {
    gw,
    total: playerPoints - transferCost,
    playerPoints,
    transferCost,
    benchBoost,
    tripleCaptain,
    captain: captainSlot == null ? null : rows[captainSlot],
    captainPoints: captainSlot == null ? 0 : rows[captainSlot].pts * factor,
    viceTookOver: captainSlot != null && captainSlot !== captain,
    best,
    benchPoints,
    subs,
    // De elf (of 15) die telde, in veldvolgorde: keeper, verdedigers, middenvelders, aanvallers.
    lineup: countedRows.sort((a, b) => a.slot - b.slot),
    pitch: [...pitchSlots].sort((a, b) => a - b).map(i => rows[i]),
    benchRows: benchSlots.map(i => rows[i]),
    rows,
  };
}
