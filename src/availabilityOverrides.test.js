import { describe, it, expect } from 'vitest';
import { parseOverridesCsv, findOverridePlayer, applyAvailabilityOverrides, withoutClearedSuspensions } from './availabilityOverrides';

const DB = [
  { id: 76572, name: 'Nielsen', fullName: 'Casper Nielsen', teamCode: 'STA' },
  { id: 79161, name: 'Homawoo', fullName: 'Josuë Homawoo', teamCode: 'STA' },
  { id: 79351, name: 'Ngom', fullName: 'El Bachir Ngom', teamCode: 'GNT' },
  { id: 1, name: 'De Smet', fullName: 'Jan De Smet', teamCode: 'GNT' },
  { id: 2, name: 'De Smet', fullName: 'Piet De Smet', teamCode: 'CLU' },
  { id: 3, name: 'Sylla', fullName: 'Massire Sylla', teamCode: 'USG', suspension: { gw: 14, cardGw: 13, cause: 'yellow', cards: 5 } },
];

const report = (over) => ({
  id: 'sta-nielsen', playerId: 76572, player: 'Casper Nielsen', club: 'STA', status: 'doubt', type: 'injury',
  reason: { nl: 'Kuit', fr: 'Mollet', en: 'Calf' }, expectedReturn: { nl: 'Begin december', fr: 'Début décembre', en: 'Early December' },
  suspension: null, sources: [{ url: 'https://www.voetbalkrant.com/a', outlet: 'Voetbalkrant', tier: 1, publishedAt: '2026-11-30', summary: 's' }],
  trustedSource: true, validThroughGW: 16, approvedAt: '2026-11-30T23:30:00+01:00', ...over,
});

const CSV = [
  'Speler,Club,Status,Reden,Terug,T/M GW',
  'Nielsen,Standard,beschikbaar,,,',
  'Ngom,GNT,Blessure,Kruisband,"Volgend seizoen",34',
  ',,,,,',
].join('\n');

describe('Google Sheet-aanpassingen (beschikbaarheid)', () => {
  it('leest de kolommen, ongeacht hoofdletters en volgorde, en slaat lege rijen over', () => {
    const rows = parseOverridesCsv(CSV);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ line: 2, player: 'Nielsen', club: 'Standard', statusText: 'beschikbaar', reason: null, throughGw: null });
    expect(rows[1]).toMatchObject({ player: 'Ngom', throughGw: 34, reason: { nl: 'Kruisband', fr: 'Kruisband', en: 'Kruisband' } });
    expect(parseOverridesCsv('iets,anders\n1,2')).toEqual([]);
    expect(parseOverridesCsv('')).toEqual([]);
  });

  it('vindt een speler op achternaam binnen de club, en weigert een naam die niet uniek is', () => {
    expect(findOverridePlayer({ player: 'nielsen', club: 'Standard' }, DB).player.id).toBe(76572);
    expect(findOverridePlayer({ player: 'Casper Nielsen', club: '' }, DB).player.id).toBe(76572);
    expect(findOverridePlayer({ player: 'De Smet', club: '' }, DB).error).toMatch(/niet uniek/);
    expect(findOverridePlayer({ player: 'De Smet', club: 'Club Brugge' }, DB).player.id).toBe(2);
    expect(findOverridePlayer({ player: 'Iemand', club: 'GNT' }, DB).error).toMatch(/niet gevonden/);
    expect(findOverridePlayer({ player: 'Nielsen', club: 'Xyz' }, DB).error).toMatch(/club/);
  });

  it('"beschikbaar" verbergt de melding en de automatische schorsing; nooit een fit-melding', () => {
    const rows = parseOverridesCsv('speler,club,status\nNielsen,STA,beschikbaar\nSylla,USG,Beschikbaar');
    const res = applyAvailabilityOverrides({ reports: [report()], rows, playerDatabase: DB, currentGw: 14 });
    expect(res.reports).toEqual([]);
    expect([...res.clearedPlayerIds].sort()).toEqual(['3', '76572']);
    const db = withoutClearedSuspensions(DB, res.clearedPlayerIds);
    expect(db.find(p => p.id === 3).suspension).toBeNull();
    expect(DB.find(p => p.id === 3).suspension).not.toBeNull();
  });

  it('lege vakjes nemen over wat er stond; een andere status laat de bron vallen', () => {
    const edit = applyAvailabilityOverrides({
      reports: [report()], rows: parseOverridesCsv('speler,club,status,terug\nNielsen,STA,,Zaterdag'), playerDatabase: DB, currentGw: 14,
    });
    expect(edit.reports).toHaveLength(1);
    expect(edit.reports[0]).toMatchObject({ status: 'doubt', validThroughGW: 16, expectedReturn: { nl: 'Zaterdag' }, reason: { nl: 'Kuit' } });
    expect(edit.reports[0].sources).toHaveLength(1);

    const out = applyAvailabilityOverrides({
      reports: [report()], rows: parseOverridesCsv('speler,club,status\nNielsen,STA,blessure'), playerDatabase: DB, currentGw: 14,
    });
    expect(out.reports[0]).toMatchObject({ status: 'out', sources: [], expectedReturn: null, validThroughGW: 14, reason: { nl: 'Kuit' } });
  });

  it('een nieuwe melding heeft een reden nodig; geschorst krijgt de speeldagen t/m de opgegeven GW', () => {
    const rows = parseOverridesCsv('speler,club,status,reden,t/m gw\nHomawoo,STA,twijfel,,\nNgom,GNT,geschorst,,15');
    const res = applyAvailabilityOverrides({ reports: [], rows, playerDatabase: DB, currentGw: 14 });
    expect(res.problems.map(p => p.message)).toEqual(['geen reden ingevuld']);
    expect(res.reports).toHaveLength(1);
    expect(res.reports[0]).toMatchObject({ status: 'suspended', type: 'suspension', suspension: { gws: [14, 15], matches: 2 }, validThroughGW: 15 });
  });

  it('een vervallen rij doet niets; een onbekende status of speler komt in problems', () => {
    const rows = parseOverridesCsv('speler,club,status,t/m gw\nNielsen,STA,beschikbaar,13\nNielsen,STA,misschien,\nNiemand,STA,twijfel,');
    const res = applyAvailabilityOverrides({ reports: [report()], rows, playerDatabase: DB, currentGw: 14 });
    expect(res.reports).toHaveLength(1);
    expect(res.clearedPlayerIds.size).toBe(0);
    expect(res.problems.map(p => p.line)).toEqual([3, 4]);
  });
});
