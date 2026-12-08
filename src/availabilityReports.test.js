import { describe, it, expect } from 'vitest';
import {
  entryProblems, validateAvailabilityData, visibleReports, reportAppliesToGw, isReportActive,
  clubCheckState, reportKindAt, localizedText, sourceRank, sortedSources, preferredSource,
} from './availabilityReports';
import { availabilityFor, availabilityTitle, buildAvailabilityLookup, isAvailable } from './availability';
import { startFactorFor } from './lineupScore';
import { playedWhileOut } from '../scripts/availability/check-played.mjs';

const text = (nl) => ({ nl, fr: `${nl} (fr)`, en: `${nl} (en)` });
const src = (over = {}) => ({ url: 'https://example.org/a', outlet: 'Clubsite', tier: 1, publishedAt: '2026-12-10', summary: 'Kort in eigen woorden', ...over });

// Een geldige melding van elke status (BESCHIKBAARHEID_SPEC §8: getest met een voorbeeld van elke status).
const OUT = {
  id: 'clu-a-2026-12-10', playerId: 107, player: 'Hans Vanaken', club: 'CLU', status: 'out', type: 'injury',
  reason: text('Hamstringblessure'), expectedReturn: text('Na de winterstop'), suspension: null,
  sources: [src()], validThroughGW: 15, approvedAt: '2026-12-11T14:00:00+01:00',
};
const DOUBT = { ...OUT, id: 'and-b', playerId: 200, player: 'Speler B', club: 'AND', status: 'doubt', type: 'illness', reason: text('Griep'), expectedReturn: null, validThroughGW: 14 };
const SUSPENDED = {
  ...OUT, id: 'gnk-c', playerId: 300, player: 'Speler C', club: 'GNK', status: 'suspended', type: 'suspension',
  reason: text('Rode kaart tegen Gent'), expectedReturn: null, suspension: { matches: 2, gws: [14, 15], decision: 'accepted_settlement' }, validThroughGW: 15,
};
const PENDING = { ...OUT, id: 'stv-d', playerId: 400, player: 'Speler D', club: 'STV', status: 'suspension_pending', type: 'suspension', reason: text('Rode kaart, voorstel bondsparket volgt'), expectedReturn: null, validThroughGW: 14 };

describe('entryProblems: regels voor een melding', () => {
  it('een melding van elke status is geldig', () => {
    for (const e of [OUT, DOUBT, SUSPENDED, PENDING]) expect(entryProblems(e)).toEqual([]);
  });

  it('geen bron, niveau 3 of te weinig bronnen faalt', () => {
    expect(entryProblems({ ...OUT, sources: [] })).toContain('geen bron');
    expect(entryProblems({ ...OUT, sources: [src({ tier: 3 })] }).join()).toMatch(/niveau 3/);
    // Eén niveau-2-bron is niet genoeg, twee van hetzelfde medium ook niet.
    expect(entryProblems({ ...OUT, sources: [src({ tier: 2, outlet: 'HLN' })] }).join()).toMatch(/te weinig bronnen/);
    expect(entryProblems({ ...OUT, sources: [src({ tier: 2, outlet: 'HLN' }), src({ tier: 2, outlet: 'hln' })] }).join()).toMatch(/te weinig bronnen/);
    expect(entryProblems({ ...OUT, sources: [src({ tier: 2, outlet: 'HLN' }), src({ tier: 2, outlet: 'Sporza' })] })).toEqual([]);
  });

  it('vertrouwde bron (trustedSource): geen zichtbare bron nodig, één krant mag erbij', () => {
    expect(entryProblems({ ...OUT, sources: [], trustedSource: true })).toEqual([]);
    expect(entryProblems({ ...OUT, sources: [src({ tier: 2, outlet: 'HLN' })], trustedSource: true })).toEqual([]);
    expect(entryProblems({ ...OUT, sources: [], trustedSource: 'ja' }).join()).toMatch(/trustedSource/);
    // Ook met de vertrouwde bron blijft een opgeslagen bron volledig en nooit niveau 3.
    expect(entryProblems({ ...OUT, sources: [src({ tier: 3 })], trustedSource: true }).join()).toMatch(/niveau 3/);
  });

  it('zonder approvedAt nooit geldig (behalve in het voorstelbestand)', () => {
    const { approvedAt, ...unapproved } = OUT;
    expect(entryProblems(unapproved).join()).toMatch(/approvedAt/);
    expect(entryProblems(unapproved, { requireApproved: false })).toEqual([]);
  });

  it('suspended zonder suspension, onbekende club of speler, ontbrekende vertaling', () => {
    expect(entryProblems({ ...SUSPENDED, suspension: null }).join()).toMatch(/suspended zonder suspension/);
    expect(entryProblems({ ...OUT, club: 'XXX' }).join()).toMatch(/clubcode/);
    expect(entryProblems(OUT, { playerIds: new Set(['1', '2']) }).join()).toMatch(/onbekende playerId 107/);
    expect(entryProblems(OUT, { playerIds: new Set(['107']) })).toEqual([]);
    expect(entryProblems({ ...OUT, reason: { nl: 'x', fr: 'y' } }).join()).toMatch(/reason.en/);
  });

  it('status en type moeten bij elkaar passen; er bestaat geen status "fit"', () => {
    expect(entryProblems({ ...OUT, type: 'suspension' }).join()).toMatch(/type "suspension"/);
    expect(entryProblems({ ...PENDING, type: 'injury' }).join()).toMatch(/hoort bij type/);
    expect(entryProblems({ ...OUT, status: 'fit' }).join()).toMatch(/onbekende status/);
  });
});

describe('validateAvailabilityData', () => {
  it('het lege bestand is in orde', () => {
    expect(validateAvailabilityData({ schemaVersion: 1, updatedAt: null, clubsChecked: {}, entries: [] })).toEqual({ errors: [], warnings: [] });
  });
  it('dubbele id = fout, twee meldingen voor één speler = waarschuwing', () => {
    const r = validateAvailabilityData({ schemaVersion: 1, clubsChecked: { CLU: '2026-12-11T13:40:00+01:00' }, entries: [OUT, OUT] });
    expect(r.errors.join()).toMatch(/twee keer/);
    expect(r.warnings.join()).toMatch(/2 meldingen/);
  });
});

describe('tonen en vervallen', () => {
  const data = { schemaVersion: 1, clubsChecked: {}, entries: [OUT, DOUBT, SUSPENDED, PENDING, { ...OUT, id: 'x', approvedAt: undefined }] };

  it('niet goedgekeurd of vervallen = niet getoond', () => {
    expect(visibleReports(data, 14).map(e => e.id)).toEqual(['clu-a-2026-12-10', 'and-b', 'gnk-c', 'stv-d']);
    // Na GW14 vallen de twijfel en de dreigende schorsing (t/m GW14) weg.
    expect(visibleReports(data, 15).map(e => e.id)).toEqual(['clu-a-2026-12-10', 'gnk-c']);
    expect(visibleReports(data, 16)).toEqual([]);
  });

  it('een schorsing geldt enkel voor haar speeldagen', () => {
    expect(reportAppliesToGw(SUSPENDED, 13)).toBe(false);
    expect(reportAppliesToGw(SUSPENDED, 15)).toBe(true);
    expect(reportAppliesToGw(SUSPENDED, 16)).toBe(false);
    expect(isReportActive(SUSPENDED, 16)).toBe(false);
  });

  it('verouderde controle: nooit gecontroleerd, of vóór de deadline van de vorige speeldag', () => {
    const deadline = new Date('2026-12-05T20:45:00+01:00');
    expect(clubCheckState({ clubsChecked: {} }, 'CLU', deadline)).toEqual({ checkedAt: null, stale: true });
    expect(clubCheckState({ clubsChecked: { CLU: '2026-12-05T10:00:00+01:00' } }, 'CLU', deadline).stale).toBe(true);
    expect(clubCheckState({ clubsChecked: { CLU: '2026-12-08T10:00:00+01:00' } }, 'CLU', deadline).stale).toBe(false);
  });

  it('tekst in de taal van de bezoeker, met Nederlands als reserve', () => {
    expect(localizedText(text('Griep'), 'fr')).toBe('Griep (fr)');
    expect(localizedText({ nl: 'Griep' }, 'en')).toBe('Griep');
  });
});

describe('availabilityFor met meldingen', () => {
  it('voorrang: out/geschorst > automatische schorsing > twijfel/dreigend > Verwachte XI > 1 kaart', () => {
    const auto = { gw: 14, cardGw: 13, cause: 'yellow', cards: 5 };
    expect(availabilityFor({ reports: [OUT], suspension: auto, currentGw: 14 }).kind).toBe('out');
    expect(availabilityFor({ reports: [DOUBT], suspension: auto, currentGw: 14 }).kind).toBe('suspended');
    expect(availabilityFor({ reports: [DOUBT], lineupSafety: 'red', lineupGw: 14, currentGw: 14 }).report).toBe(DOUBT);
    expect(availabilityFor({ reports: [PENDING], yellowCards: 4, currentGw: 14 }).kind).toBe('pending');
    expect(availabilityFor({ reports: [], yellowCards: 4, currentGw: 14 }).kind).toBe('oneCard');
  });

  it('per speeldag (Team Planner): een blessure t/m GW15 telt niet in GW16', () => {
    expect(availabilityFor({ reports: [OUT], gw: 15, currentGw: 14 }).kind).toBe('out');
    expect(availabilityFor({ reports: [OUT], gw: 16, currentGw: 14 })).toBeNull();
    expect(availabilityFor({ reports: [SUSPENDED], gw: 13, currentGw: 13 })?.kind).toBe('suspendedLater');
    // De Verwachte XI en de automatische schorsing tellen enkel voor hun eigen speeldag.
    expect(availabilityFor({ lineupSafety: 'red', lineupGw: 14, gw: 15, currentGw: 14 })).toBeNull();
    expect(availabilityFor({ suspension: { gw: 14, cardGw: 13, cause: 'red', cards: 0 }, gw: 15, currentGw: 14 })).toBeNull();
  });

  it('out en geschorst zijn niet beschikbaar, twijfel en dreigend wel', () => {
    expect(isAvailable(availabilityFor({ reports: [OUT], currentGw: 14 }))).toBe(false);
    expect(isAvailable(availabilityFor({ reports: [SUSPENDED], currentGw: 14 }))).toBe(false);
    expect(isAvailable(availabilityFor({ reports: [DOUBT], currentGw: 14 }))).toBe(true);
    expect(isAvailable(availabilityFor({ reports: [PENDING], currentGw: 14 }))).toBe(true);
  });

  it('de tooltip bevat reden, terugkeer, bron en datum', () => {
    const t = (key, vars = {}) => `${key}${Object.keys(vars).length ? JSON.stringify(vars) : ''}`;
    const title = availabilityTitle(t, availabilityFor({ reports: [OUT], currentGw: 14 }), 'en');
    expect(title).toContain('Hamstringblessure (en)');
    expect(title).toContain('Na de winterstop (en)');
    expect(title).toContain('Clubsite, 10/12/2026');
  });

  it('de opzoekfunctie vindt meldingen op speler-ID en op naam + club', () => {
    const db = [{ id: 107, name: 'Vanaken', fullName: 'Hans Vanaken', teamCode: 'CLU' }];
    const lookup = buildAvailabilityLookup(db, { reports: [OUT, DOUBT], currentGw: 14 });
    expect(lookup('Vanaken', 'CLU').kind).toBe('out');
    expect(lookup('Hans Vanaken', 'CLU').kind).toBe('out');
    expect(lookup('Vanaken', 'CLU', 16)).toBeNull();
    // Speler B staat niet in de databank, maar blijft vindbaar op de naam uit de melding.
    expect(lookup('Speler B', 'AND').kind).toBe('doubt');
  });
});

describe('Team Planner-score en controle na de speeldag', () => {
  it('startfactor: out/geschorst 0, dreigend 0.5, twijfel 0.7, laagste wint', () => {
    expect(reportKindAt([OUT, DOUBT], 14)).toBe('out');
    expect(startFactorFor({ gw: 14, reportKind: 'out' })).toBe(0);
    expect(startFactorFor({ gw: 14, reportKind: 'pending' })).toBe(0.5);
    expect(startFactorFor({ gw: 14, reportKind: 'doubt', lineupGw: 14, lineupSafety: 'red' })).toBe(0.3);
    expect(startFactorFor({ gw: 14, reportKind: null })).toBe(1);
  });

  it('meldt spelers die speelden terwijl ze out of geschorst stonden, past niets aan', () => {
    const data = { entries: [OUT, SUSPENDED, DOUBT] };
    const players = [
      { id: 107, w: { min: Array(13).fill(90).concat([75]) } },
      { id: 300, w: { min: Array(14).fill(0) } },
      { id: 200, w: { min: Array(14).fill(90) } },
    ];
    const warnings = playedWhileOut(data, players, 14);
    expect(warnings.map(w => w.entry.id)).toEqual(['clu-a-2026-12-10']);
    expect(warnings[0].minutes).toBe(75);
  });
});

describe('bronvoorkeur (club, dan Nederlandstalig, dan Franstalig)', () => {
  const src = (outlet, publishedAt, extra = {}) => ({ outlet, publishedAt, tier: 2, url: 'https://x.be', summary: 's', ...extra });

  it('officieel clubnieuws gaat voor, dan NL, dan FR, dan de rest, en Voetbalkrant altijd als laatste', () => {
    const list = [src('DH', '2026-11-30'), src('Voetbalkrant', '2026-11-30'), src('Transfer site', '2026-11-30'), src('HLN', '2026-11-28'), src('KAA Gent', '2026-11-27', { official: true, tier: 1 })];
    expect(sortedSources(list).map(s => s.outlet)).toEqual(['KAA Gent', 'HLN', 'DH', 'Transfer site', 'Voetbalkrant']);
    expect(sourceRank(src('Walfoot'))).toBe(2);
    expect(sourceRank(src('Het Nieuwsblad'))).toBe(1);
    expect(sourceRank(src('Onbekend', '2026-11-30', { url: 'https://www.voetbalkrant.com/nieuws/x' }))).toBe(4);
  });

  it('bij dezelfde soort het nieuwste eerst; de originele lijst blijft ongemoeid', () => {
    const list = [src('Sporza', '2026-11-20'), src('HLN', '2026-11-29')];
    expect(preferredSource(list).outlet).toBe('HLN');
    expect(list[0].outlet).toBe('Sporza');
    expect(preferredSource([])).toBeNull();
    expect(preferredSource(undefined)).toBeNull();
  });

  it('official mag enkel true zijn', () => {
    const entry = { ...OUT, sources: [{ ...OUT.sources[0], official: 'ja' }] };
    expect(entryProblems(entry)).toContain('sources[0]: official is enkel true of afwezig');
  });
});
