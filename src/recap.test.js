import { describe, it, expect } from 'vitest';
import { gameweekRecap } from './recap';
import { TEAM_PLANNER_SLOT_POSITIONS } from './constants';

// Slots: 0-1 GK, 2-6 DEF, 7-11 MID, 12-14 FWD. Standaardbank [1, 6, 11, 14] = 4-4-2.
const players = TEAM_PLANNER_SLOT_POSITIONS.map((position, i) => ({ name: `S${i}`, teamCode: 'CLU', position }));
const bench = [1, 6, 11, 14];
const allPlayed = (pts = 2) => () => ({ pts, min: 90 });

function statsFrom(map, fallback = { pts: 2, min: 90 }) {
  return slot => (slot in map ? map[slot] : fallback);
}

describe('gameweekRecap', () => {
  it('telt de elf, de kapitein dubbel en trekt de aftrek af', () => {
    const r = gameweekRecap({ players, bench, captain: 7, vice: 8, gw: 13, statsFor: statsFrom({ 7: { pts: 10, min: 90 } }), transferCost: 4 });
    // 10 basisspelers x 2 + kapitein 10 x 2 = 40, min 4
    expect(r.playerPoints).toBe(40);
    expect(r.total).toBe(36);
    expect(r.captain.slot).toBe(7);
    expect(r.captainPoints).toBe(20);
    expect(r.best.slot).toBe(7);
    expect(r.benchPoints).toBe(8);
    expect(r.lineup).toHaveLength(11);
  });

  it('wisselt automatisch: keeper voor keeper, veldspeler volgens de bank en een geldige formatie', () => {
    const stats = statsFrom({
      0: { pts: 0, min: 0 }, // keeper speelde niet -> bankkeeper 1
      2: { pts: 0, min: 0 }, // verdediger speelde niet -> bankverdediger 6 (4-4-2 blijft)
      1: { pts: 3, min: 90 },
      6: { pts: 6, min: 90 },
    });
    const r = gameweekRecap({ players, bench, captain: 7, vice: 8, gw: 13, statsFor: stats });
    expect(r.subs).toEqual([{ out: 0, in: 1 }, { out: 2, in: 6 }]);
    expect(r.lineup.map(x => x.slot)).toContain(1);
    expect(r.lineup.map(x => x.slot)).toContain(6);
    // de afbeelding: de invaller staat op het veld, de gewisselde speler op zijn plaats op de bank
    expect(r.pitch.map(x => x.slot)).toContain(6);
    expect(r.benchRows).toHaveLength(4);
    expect(r.benchRows.map(x => x.slot)).not.toContain(6);
  });

  it('een wissel die een ongeldige formatie geeft, gaat niet door', () => {
    // 3-5-2: bank = keeper 1, verdedigers 5 en 6, aanvaller 14. Een verdediger valt uit en de bank-
    // verdedigers speelden niet: de aanvaller mag niet in (dan 2 verdedigers).
    const bench352 = [1, 5, 6, 14];
    const stats = statsFrom({ 2: { pts: 0, min: 0 }, 5: { pts: 0, min: 0 }, 6: { pts: 0, min: 0 }, 14: { pts: 5, min: 90 } });
    const r = gameweekRecap({ players, bench: bench352, captain: 7, vice: 8, gw: 13, statsFor: stats });
    expect(r.subs).toEqual([]);
  });

  it('kapitein speelde niet: de vice telt dubbel; 3x Kapitein: x3', () => {
    const stats = statsFrom({ 7: { pts: 0, min: 0 }, 8: { pts: 5, min: 90 } });
    const r = gameweekRecap({ players, bench, captain: 7, vice: 8, gw: 13, boosters: { tripleCaptain: 13 }, statsFor: stats });
    expect(r.captain.slot).toBe(8);
    expect(r.viceTookOver).toBe(true);
    expect(r.captainPoints).toBe(15);
  });

  it('Bankzitters: alle 15 tellen, geen wissels', () => {
    const r = gameweekRecap({ players, bench, captain: 7, vice: 8, gw: 13, boosters: { benchBoost: 13 }, statsFor: allPlayed(2) });
    expect(r.lineup).toHaveLength(15);
    expect(r.pitch).toHaveLength(11);
    expect(r.benchRows).toHaveLength(4);
    expect(r.playerPoints).toBe(15 * 2 + 2);
    expect(r.benchPoints).toBe(0);
  });

  it('een negatieve kapiteinsscore wordt ook verdubbeld', () => {
    const r = gameweekRecap({ players, bench, captain: 7, vice: 8, gw: 13, statsFor: statsFrom({ 7: { pts: -2, min: 90 } }) });
    expect(r.captainPoints).toBe(-4);
  });
});
