import { describe, expect, it } from 'vitest';
import { formatCell, parseCell, sameName, shortName } from './names.js';
import { designatedTaker, onPitchAt, proposeClub, proposeCorners, proposePenalties } from './rules.js';

describe('namen koppelen', () => {
  it('herkent dezelfde speler over bronnen heen', () => {
    expect(sameName('Tresoldi', 'N. Tresoldi')).toBe(true);
    expect(sameName('Van Brederode', 'Myron van Brederode')).toBe(true);
    expect(sameName('Lemarechal', 'Félix Lemaréchal')).toBe(true);
    expect(sameName('Dejaegere', 'Brecht Dejaeghere')).toBe(true);
    expect(sameName('Boukamir A.', 'Abdelkahar Boukamir')).toBe(true);
    expect(sameName('Ito', 'Junya Ito')).toBe(true);
  });
  it('haalt verschillende spelers niet door elkaar', () => {
    expect(sameName('Seys', 'Seke')).toBe(false);
    expect(sameName('Ito', 'Ambros')).toBe(false);
    expect(sameName('Bojang', 'Scheidler')).toBe(false);
  });
  it('maakt korte namen zoals in de sheet', () => {
    expect(shortName('Doğucan Haspolat')).toBe('Haspolat');
    expect(shortName('Myron van Brederode')).toBe('van Brederode');
    expect(shortName('Mauricio Benítez', ['Benitez'])).toBe('Benitez');
  });
  it('leest en schrijft een cel', () => {
    expect(parseCell('Schrijvers ?')).toEqual({ names: ['Schrijvers'], uncertain: true });
    expect(parseCell('Seys / Lemarechal')).toEqual({ names: ['Seys', 'Lemarechal'], uncertain: false });
    expect(formatCell(['Ito', 'Heymans'], true)).toBe('Ito / Heymans ?');
  });
});

// Westerlo-Charleroi (GW11): Scheidler start, gaat er in de 80e af voor Bojang, die in de 89e de penalty neemt.
const charleroiLineup = {
  starters: ['M. Kone', 'A. Scheidler', 'P. Pflucke'],
  subs: [{ minute: 80, out: 'A. Scheidler', in: 'A. Bojang' }],
};

describe('op het veld', () => {
  it('volgt basis en wissels', () => {
    expect(onPitchAt(charleroiLineup, 'Scheidler', 61)).toBe(true);
    expect(onPitchAt(charleroiLineup, 'Scheidler', 89)).toBe(false);
    expect(onPitchAt(charleroiLineup, 'Bojang', 89)).toBe(true);
    expect(onPitchAt(null, 'Bojang', 89)).toBe(null);
  });
});

describe('penaltynemer', () => {
  const charleroi = [
    { date: '2026-09-27', minute: 61, player: 'A. Scheidler', outcome: 'scored', lineup: charleroiLineup, label: 'GW7' },
    { date: '2026-11-08', minute: 89, player: 'A. Bojang', outcome: 'scored', lineup: charleroiLineup, label: 'GW11' },
  ];
  it('een penalty van een invaller na de wissel van de vaste nemer telt niet', () => {
    const { designated, events } = designatedTaker(charleroi, 'Scheidler');
    expect(designated).toBe('Scheidler');
    expect(events[1].effect).toBe('genegeerd');
  });
  it('een penalty van iemand anders terwijl de vaste nemer op het veld staat, wisselt de nemer', () => {
    const lineup = { starters: ['N. Tresoldi', 'R. Vermant'], subs: [] };
    const { designated } = designatedTaker([
      { date: '2026-12-01', minute: 83, player: 'R. Vermant', outcome: 'scored', lineup, label: 'GW12' },
    ], 'Tresoldi');
    expect(designated).toBe('R. Vermant');
  });
  it('de vaste nemer blijft als hij al gewisseld was (Vermant/Tresoldi)', () => {
    const lineup = { starters: ['N. Tresoldi'], subs: [{ minute: 70, out: 'N. Tresoldi', in: 'R. Vermant' }] };
    const result = proposePenalties({
      current: 'Tresoldi',
      penalties: [{ date: '2026-12-01', minute: 83, player: 'R. Vermant', outcome: 'scored', lineup, label: 'GW12' }],
      starters: ['Tresoldi', 'Vanaken'], out: [], knownShortNames: ['Tresoldi'],
    });
    expect(result.value).toBe('Tresoldi');
  });
  it('een geblesseerde vaste nemer zonder vervanger: de eigenaar beslist (Eckert)', () => {
    const lineup = { starters: ['D. Eckert'], subs: [] };
    const result = proposePenalties({
      current: 'Eckert',
      penalties: [{ date: '2026-10-01', minute: 77, player: 'D. Eckert', outcome: 'scored', lineup, label: 'GW5' }],
      starters: ['Touzghar', 'Zeqiri'], out: ['Eckert'], knownShortNames: [],
    });
    expect(result.value).toBe('Eckert');
    expect(result.flags[0]).toMatch(/zelf invullen/);
  });
  it('een geblesseerde vaste nemer met een beschikbare vroegere nemer: die met "?"', () => {
    const lineup = { starters: ['D. Eckert', 'C. Nielsen'], subs: [] };
    const result = proposePenalties({
      current: 'Eckert',
      penalties: [
        { date: '2026-09-01', minute: 9, player: 'C. Nielsen', outcome: 'scored', lineup: { starters: ['C. Nielsen'], subs: [] }, label: 'GW4' },
        { date: '2026-10-01', minute: 77, player: 'D. Eckert', outcome: 'scored', lineup, label: 'GW5' },
      ],
      starters: ['Nielsen', 'Touzghar'], out: ['Eckert'], knownShortNames: ['Nielsen'],
    });
    expect(result.value).toBe('Nielsen ?');
  });
});

const match = (players) => ({ players: players.map(([name, corners, fkShots = 0]) => ({ name, club: 'GNK', corners, fkShots })) });

describe('corners', () => {
  it('wie niet in de verwachte basis staat, valt weg (Erenbjerg)', () => {
    const result = proposeCorners({
      current: 'Erenbjerg / Ito',
      matches: [match([['Junya Ito', 9], ['Noah Adedeji-Sternberg', 1]]), match([['Junya Ito', 2]]), match([['Junya Ito', 2], ['Jeppe Erenbjerg', 3]])],
      club: 'GNK', starters: ['Ito', 'Heymans', 'Adedeji-Sternberg'], out: [], knownShortNames: ['Ito', 'Erenbjerg', 'Adedeji-Sternberg'],
    });
    expect(result.value).toBe('Ito');
    expect(result.notes.join(' ')).toMatch(/Erenbjerg.*niet in de verwachte basis/);
  });
  it('een nieuwe naam moet minstens 2 corners en 15% hebben, wie al op de lijst staat blijft vanaf 10%', () => {
    const result = proposeCorners({
      current: 'Ito / Heymans',
      matches: [match([['Junya Ito', 8], ['Luca Oyen', 1], ['Bryan Heymans', 2]]), match([['Junya Ito', 4]])],
      club: 'GNK', starters: null, out: [], knownShortNames: ['Ito', 'Heymans'],
    });
    expect(result.value).toBe('Ito / Heymans');
  });
  it('wie al op de lijst staat maar bijna geen corners meer neemt, valt weg (Shinkawa)', () => {
    const result = proposeCorners({
      current: 'Muja / Shinkawa',
      matches: [match([['Ryan Merlen', 9], ['Nathanaël Mbuku', 8], ['Shion Shinkawa', 1]]), match([['Ryan Merlen', 3]])],
      club: 'GNK', starters: null, out: [], knownShortNames: ['Muja', 'Shinkawa'],
    });
    expect(result.value).toBe('Merlen / Mbuku');
  });
  it('een vaste penaltynemer die terug in de basis staat, komt terug (Eckert na blessure)', () => {
    const result = proposePenalties({
      current: 'Nielsen ?', penalties: [], regular: 'Eckert',
      starters: ['Eckert', 'Nielsen'], out: [], knownShortNames: ['Eckert', 'Nielsen'],
    });
    expect(result.value).toBe('Eckert / Nielsen');
  });
  it('te weinig data: niets veranderen', () => {
    const result = proposeCorners({ current: 'Ito', matches: [match([['Bryan Heymans', 5]])], club: 'GNK', starters: null, out: [], knownShortNames: [] });
    expect(result.value).toBe('Ito');
    expect(result.flags.length).toBe(1);
  });
});

describe('een club', () => {
  it('geeft per kolom aan of er iets verandert, en respecteert een beslissing van de eigenaar', () => {
    const result = proposeClub({
      row: { penalties: 'Durosinmi', corners: 'Erenbjerg / Ito', freeKicks: 'Erenbjerg / Ito' },
      club: 'GNK',
      penalties: [],
      fotmobMatches: [match([['Junya Ito', 9, 1]]), match([['Junya Ito', 2]])],
      starters: ['Durosinmi', 'Ito', 'Heymans'], out: [],
      decision: { freeKicks: { value: 'Ito / Heymans', untilGw: 20 } },
      gw: 15,
    });
    expect(result.penalties.changed).toBe(false);
    expect(result.corners.value).toBe('Ito');
    expect(result.corners.changed).toBe(true);
    expect(result.freeKicks.value).toBe('Ito / Heymans');
  });
});
