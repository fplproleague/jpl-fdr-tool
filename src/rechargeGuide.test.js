import { describe, it, expect } from 'vitest';
import {
  rechargeGuideWindow, priceTier, minutesShare, guideScore, buildRechargeGuide, tierBounds, MIN_MINUTES_SHARE,
} from './rechargeGuide';
import { GW_COUNT, TEAMS } from './constants';

const ratings = Object.fromEntries(TEAMS.map(team => [team.code, 3]));
const clubs = TEAMS.map(team => team.code);

function row(overrides = {}) {
  return {
    name: 'Speler', teamCode: clubs[0], position: 'MID', price: 6,
    points: 60, games: 12, apiGw: 13, suspension: null,
    weekly: { pts: Array(13).fill(5), min: Array(13).fill(90) },
    ...overrides,
  };
}

describe('rechargeGuideWindow', () => {
  it('loopt van de volgende Recharge tot vlak voor de Recharge daarna', () => {
    expect(rechargeGuideWindow(14)).toEqual({ from: 20, to: 26, recharge: true });
    expect(rechargeGuideWindow(20)).toEqual({ from: 20, to: 26, recharge: true });
    expect(rechargeGuideWindow(21)).toEqual({ from: 27, to: GW_COUNT, recharge: true });
    expect(rechargeGuideWindow(3)).toEqual({ from: 8, to: 19, recharge: true });
  });

  it('na de laatste Recharge: van nu tot het einde van het seizoen', () => {
    expect(rechargeGuideWindow(30)).toEqual({ from: 30, to: GW_COUNT, recharge: false });
  });
});

describe('priceTier en tierBounds', () => {
  it('deelt per positie in drie prijsklassen', () => {
    expect(priceTier('DEF', 4.5)).toBe('budget');
    expect(priceTier('DEF', 5)).toBe('budget');
    expect(priceTier('DEF', 5.5)).toBe('mid');
    expect(priceTier('DEF', 6.5)).toBe('premium');
    expect(priceTier('FWD', 7)).toBe('mid');
    expect(priceTier('FWD', 7.5)).toBe('premium');
    expect(priceTier('MID', null)).toBe(null);
    expect(priceTier('XX', 5)).toBe(null);
  });

  it('geeft de grenzen voor het label', () => {
    expect(tierBounds('MID', 'budget')).toEqual({ max: '5.5' });
    expect(tierBounds('MID', 'mid')).toEqual({ min: '6.0', max: '7.0' });
    expect(tierBounds('MID', 'premium')).toEqual({ min: '7.5' });
  });
});

describe('minutesShare', () => {
  it('telt de laatste vijf speeldagen, 85 minuten = volledig', () => {
    expect(minutesShare(Array(13).fill(90), 13)).toBe(1);
    const half = [...Array(8).fill(90), 90, 0, 90, 0, 0];
    expect(minutesShare(half, 13)).toBeCloseTo(2 / 5);
    expect(minutesShare(null, 13)).toBe(null);
  });
});

describe('guideScore en buildRechargeGuide', () => {
  it('een invaller met weinig minuten valt weg', () => {
    const sub = row({ weekly: { pts: Array(13).fill(8), min: Array(13).fill(10) } });
    expect(minutesShare(sub.weekly.min, 13)).toBeLessThan(MIN_MINUTES_SHARE);
    expect(guideScore(sub, { from: 20, to: 26, ratings, homeAdvantage: 0 })).toBe(0);
  });

  it('een speler die de hele periode out is, valt weg', () => {
    const out = row();
    const reportsFor = () => [{ status: 'out', validFromGW: 14, validThroughGW: 34 }];
    expect(guideScore(out, { from: 20, to: 26, ratings, homeAdvantage: 0, reportsFor })).toBe(0);
  });

  it('sorteert per positie en prijsklasse, beste eerst', () => {
    const db = [
      row({ name: 'Zwak', points: 30, weekly: { pts: Array(13).fill(2), min: Array(13).fill(90) } }),
      row({ name: 'Sterk', points: 90, weekly: { pts: Array(13).fill(8), min: Array(13).fill(90) } }),
      row({ name: 'Duur', price: 9 }),
      row({ name: 'Verdediger', position: 'DEF', price: 4.5 }),
      row({ name: 'Bank', weekly: { pts: Array(13).fill(0), min: Array(13).fill(0) } }),
      row({ name: 'Nieuw', games: 2, points: 20 }),
    ];
    const guide = buildRechargeGuide(db, { from: 20, to: 26, ratings, homeAdvantage: 0 });
    expect(guide.MID.mid.map(e => e.row.name)).toEqual(['Sterk', 'Zwak']);
    expect(guide.MID.premium.map(e => e.row.name)).toEqual(['Duur']);
    expect(guide.DEF.budget.map(e => e.row.name)).toEqual(['Verdediger']);
    expect(guide.FWD.budget).toEqual([]);
  });
});
