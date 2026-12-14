import { describe, it, expect } from 'vitest';
import { TEAM_PLANNER_SLOT_POSITIONS } from '../constants';
import { gameweekRecap } from '../recap';
import { buildIndex } from '../data/usePlayerIndex';
import {
  customRecapArgs, customTeamFromPlanner, customTeamProblems, emptyCustomTeam, loadCustomTeam,
  sanitizeCustomTeam, saveCustomTeam, toggleBench,
} from './customTeam';

// 15 spelers met id 100..114, op de juiste posities; speler 107 (MID) heet "Van Den Kerkhof".
const players = TEAM_PLANNER_SLOT_POSITIONS.map((pos, i) => ({
  id: 100 + i,
  name: i === 7 ? 'Kevin Van Den Kerkhof' : `Speler ${i}`,
  short: i === 7 ? 'Van Den Kerkhof' : `S${i}`,
  club: 'CLU',
  pos,
  photo: null,
  w: { pts: [5 + i], min: [90] },
}));
const byId = new Map(players.map(p => [p.id, p]));
const full = () => ({ ...emptyCustomTeam(), ids: players.map(p => p.id), captain: 7, vice: 8 });

describe('eigen team voor de recap', () => {
  it('een volledig, geldig team heeft geen problemen', () => {
    expect(customTeamProblems(full(), byId)).toEqual([]);
  });

  it('meldt lege plaatsen, dubbels, verkeerde posities, de bank en de kapitein', () => {
    const team = { ...emptyCustomTeam(), ids: [100, 100, ...Array(13).fill(null)] };
    const problems = customTeamProblems(team, byId);
    expect(problems).toContain('Nog 13 plaatsen leeg.');
    expect(problems).toContain('S0 staat er twee keer in.');
    expect(problems).toContain('Kies een kapitein.');
    const wrongPos = { ...full(), ids: players.map((p, i) => (i === 2 ? 107 : p.id)) };
    expect(customTeamProblems(wrongPos, byId)).toContain('Van Den Kerkhof is geen DEF.');
    expect(customTeamProblems({ ...full(), bench: [1, 6, 11] }, byId)).toContain('Vink precies 4 bankspelers aan (nu 3).');
    expect(customTeamProblems({ ...full(), bench: [6, 11, 12, 13] }, byId)).toContain('Op de bank moet precies één keeper zitten.');
    expect(customTeamProblems({ ...full(), bench: [1, 12, 13, 14] }, byId)).toContain('5-5-0 is geen toegelaten formatie.');
  });

  it('bankspeler aanvinken: in volgorde, en een kapitein op de bank verliest die rol', () => {
    let team = { ...full(), bench: [1, 6, 11] };
    team = toggleBench(team, 7);
    expect(team.bench).toEqual([1, 6, 11, 7]);
    expect(team.captain).toBeNull();
    expect(toggleBench(team, 6).bench).toEqual([1, 11, 7]);
  });

  it('geeft de volledige korte naam door aan de recap ("Van Den Kerkhof", niet "Den Kerkhof")', () => {
    const recap = gameweekRecap(customRecapArgs(full(), byId, 1));
    expect(recap.captain.name).toBe('Van Den Kerkhof');
    expect(recap.captainPoints).toBe(24); // 12 x 2
  });

  it('neemt het planner-team over via de naamzoeker', () => {
    const { find } = buildIndex({ players });
    const squad = players.map(p => ({ name: p.name, teamCode: 'CLU' }));
    const team = customTeamFromPlanner(squad, { bench: [1, 6, 11, 14], captain: 9, vice: 10 }, find, 'Mijn ploeg');
    expect(team.ids).toEqual(players.map(p => p.id));
    expect(team.captain).toBe(9);
    expect(team.teamName).toBe('Mijn ploeg');
  });

  it('bewaart en leest terug, en negeert rommel', () => {
    const store = new Map();
    const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    saveCustomTeam(storage, { ...full(), teamName: '  Kobe   FC ' });
    expect(loadCustomTeam(storage)).toEqual({ ...full(), teamName: 'Kobe FC' });
    expect(sanitizeCustomTeam({ ids: 'x', bench: [99, 1, 1], captain: 3, vice: 3 })).toMatchObject({ bench: [1], captain: 3, vice: null });
  });
});
