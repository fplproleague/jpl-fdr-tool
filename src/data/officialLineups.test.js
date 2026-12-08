import { describe, it, expect } from 'vitest';
import { buildOfficialIndex, officialStatus, isOfficiallyNotStarting } from './officialLineups';

const keyOf = (name, club) => `${name.toLowerCase()}|${club}`;
const ELEVEN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
const index = (lineup) => buildOfficialIndex({ gw: 13, matches: [{ home: 'GNK', away: 'STV', lineups: { GNK: lineup } }] }, keyOf);

describe('officiële opstellingen: nooit een foute "niet in selectie"', () => {
  it('alles gekoppeld: wie er niet bij staat, zit niet in de selectie', () => {
    const idx = index({ starters: ELEVEN, bench: ['L'], unmatched: [] });
    expect(officialStatus(idx, 'A', 'GNK', keyOf)).toBe('starts');
    expect(officialStatus(idx, 'L', 'GNK', keyOf)).toBe('bench');
    expect(officialStatus(idx, 'Z', 'GNK', keyOf)).toBe('out');
    expect(officialStatus(idx, 'Z', 'STV', keyOf)).toBeNull();
  });

  it('een basisspeler niet gekoppeld (Brughmans in GW13): over wie ontbreekt, zeggen we niets', () => {
    const idx = index({ starters: ELEVEN.slice(0, 10), bench: ['L'], unmatched: ['L. Kiaba Mounganga'] });
    expect(officialStatus(idx, 'Brughmans', 'GNK', keyOf)).toBeNull();
    expect(officialStatus(idx, 'A', 'GNK', keyOf)).toBe('starts');
  });

  it('enkel een bankzitter niet gekoppeld: wie ontbreekt, start zeker niet ("niet in de basis")', () => {
    const idx = index({ starters: ELEVEN, bench: ['L'], unmatched: ['R. Teugels'] });
    expect(officialStatus(idx, 'Z', 'GNK', keyOf)).toBe('notStarting');
    expect(isOfficiallyNotStarting('notStarting')).toBe(true);
    expect(isOfficiallyNotStarting('starts')).toBe(false);
    expect(isOfficiallyNotStarting(null)).toBe(false);
  });
});
