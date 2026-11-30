import { describe, it, expect } from 'vitest';
import { pageItems, readPlannerSquad, myTeamItems, filterItems } from './availabilityPage';
import { TEAM_PLANNER_V2_KEY, createEmptyPlanner } from './teamPlanner';

const text = (nl) => ({ nl, fr: nl, en: nl });
const report = (over) => ({
  id: 'x', playerId: 1, player: 'Hans Vanaken', club: 'CLU', status: 'out', type: 'injury', reason: text('Knie'),
  expectedReturn: null, suspension: null, sources: [], trustedSource: true, validThroughGW: 15, approvedAt: '2026-11-30T12:00:00+01:00',
  ...over,
});
const DB = [
  { id: 1, name: 'Vanaken', fullName: 'Hans Vanaken', teamCode: 'CLU' },
  { id: 2, name: 'Sylla', fullName: 'Massire Sylla', teamCode: 'USG', suspension: { gw: 14, cardGw: 13, cause: 'yellow', cards: 5 } },
  { id: 3, name: 'Bentayeb', fullName: 'Tawfik Bentayeb', teamCode: 'AND' },
  { id: 4, name: 'Oude', fullName: 'Oude Schorsing', teamCode: 'GNK', suspension: { gw: 13, cardGw: 12, cause: 'red', cards: 0 } },
];

describe('pagina Beschikbaarheid', () => {
  const reports = [report({}), report({ id: 'y', playerId: 3, player: 'Tawfik Bentayeb', club: 'AND', status: 'doubt', validThroughGW: 14 })];

  it('meldingen plus automatische schorsingen van deze speeldag, zwaarste eerst', () => {
    const items = pageItems({ reports, playerDatabase: DB, currentGw: 14 });
    expect(items.map(i => [i.name, i.status.kind])).toEqual([
      ['Massire Sylla', 'suspended'], ['Hans Vanaken', 'out'], ['Tawfik Bentayeb', 'doubt'],
    ]);
    expect(items[0].entry).toBeNull();
  });

  it('een melding wint van de automatische schorsing; één regel per speler', () => {
    const both = [...reports, report({ id: 'z', playerId: 2, player: 'Massire Sylla', club: 'USG', status: 'doubt' })];
    const items = pageItems({ reports: both, playerDatabase: DB, currentGw: 14 });
    expect(items.filter(i => i.playerId === '2')).toHaveLength(1);
    expect(items.find(i => i.playerId === '2').entry).not.toBeNull();
  });

  it('jouw team: spelers uit de Team Planner (met transfers) die een melding hebben', () => {
    const planner = createEmptyPlanner(14);
    planner.players[0] = { ...planner.players[0], name: 'Vanaken', teamCode: 'CLU', price: '9' };
    planner.players[1] = { ...planner.players[1], name: 'Sylla', teamCode: 'USG', price: '5' };
    planner.transfersBySlot = { 1: [{ id: 't', gw: 15, player: { name: 'Bentayeb', teamCode: 'AND', price: '6' } }] };
    const storage = { getItem: (k) => (k === TEAM_PLANNER_V2_KEY ? JSON.stringify(planner) : null) };
    const items = pageItems({ reports, playerDatabase: DB, currentGw: 14 });
    // Bentayeb komt pas in GW15: niet in "jouw team" voor GW14.
    expect(myTeamItems(items, readPlannerSquad(storage, 14), DB).map(i => i.name)).toEqual(['Massire Sylla', 'Hans Vanaken']);
    expect(readPlannerSquad({ getItem: () => 'kapot' }, 14)).toEqual([]);
    expect(readPlannerSquad(null, 14)).toEqual([]);
  });

  it('zoeken op speler of club, zonder accenten', () => {
    const items = pageItems({ reports, playerDatabase: DB, currentGw: 14 });
    const clubName = (c) => ({ CLU: 'Club Brugge', AND: 'Anderlecht', USG: 'Union SG' }[c]);
    expect(filterItems(items, 'vanakén', clubName).map(i => i.name)).toEqual(['Hans Vanaken']);
    expect(filterItems(items, 'anderl', clubName).map(i => i.name)).toEqual(['Tawfik Bentayeb']);
    expect(filterItems(items, 'usg', clubName).map(i => i.name)).toEqual(['Massire Sylla']);
    expect(filterItems(items, '  ', clubName)).toHaveLength(3);
  });
});
