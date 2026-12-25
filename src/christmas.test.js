import { describe, expect, it } from 'vitest';
import { flakeCount, isChristmasTime, loadChristmasOn, saveChristmasOn } from './christmas';
import { STRINGS } from './i18n';

describe('kerstthema', () => {
  it('is enkel te zien van 24 tot en met 27 december 2026 (Belgische tijd)', () => {
    expect(isChristmasTime(new Date('2026-12-23T23:59:00+01:00'))).toBe(false);
    expect(isChristmasTime(new Date('2026-12-25T12:00:00+01:00'))).toBe(true);
    expect(isChristmasTime(new Date('2026-12-27T23:59:00+01:00'))).toBe(true);
    expect(isChristmasTime(new Date('2026-12-28T00:00:00+01:00'))).toBe(false);
  });

  it('onthoudt de keuze, en staat aan als de opslag niet werkt', () => {
    const data = new Map();
    const storage = {
      getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k),
    };
    expect(loadChristmasOn(storage)).toBe(true);
    saveChristmasOn(storage, false);
    expect(loadChristmasOn(storage)).toBe(false);
    saveChristmasOn(storage, true);
    expect(loadChristmasOn(storage)).toBe(true);
    expect(loadChristmasOn({ getItem() { throw new Error('geblokkeerd'); } })).toBe(true);
  });

  it('houdt de sneeuw licht op elk scherm', () => {
    expect(flakeCount(375, 812)).toBe(18);
    expect(flakeCount(2560, 1440)).toBe(52);
  });

  it('heeft elke tekst in de drie talen', () => {
    const keys = Object.keys(STRINGS.nl).filter(k => k.startsWith('christmas.'));
    expect(keys.length).toBeGreaterThan(0);
    for (const lang of ['fr', 'en']) keys.forEach(k => expect(STRINGS[lang][k], `${lang} ${k}`).toBeTruthy());
  });
});
