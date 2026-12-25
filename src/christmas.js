// Kerstthema: wanneer het te zien is en of de bezoeker het uitzette. Puur en getest; wat je ziet staat in
// src/components/christmas/. Volgend jaar opnieuw gebruiken = enkel deze twee datums aanpassen.
export const CHRISTMAS_FROM = '2026-12-24T00:00:00+01:00';
export const CHRISTMAS_UNTIL = '2026-12-28T00:00:00+01:00'; // t.e.m. zondag 27 december

const STORAGE_KEY = 'fpl_proleague_christmas_off_v1';

export function isChristmasTime(now = new Date()) {
  const time = now.getTime();
  return time >= Date.parse(CHRISTMAS_FROM) && time < Date.parse(CHRISTMAS_UNTIL);
}

export function loadChristmasOn(storage) {
  try { return storage?.getItem(STORAGE_KEY) !== '1'; } catch { return true; }
}

export function saveChristmasOn(storage, on) {
  try {
    if (on) storage?.removeItem(STORAGE_KEY);
    else storage?.setItem(STORAGE_KEY, '1');
  } catch { /* privémodus: de keuze geldt dan enkel voor dit bezoek */ }
}

// Aantal vlokjes: minder op een klein scherm, nooit een sneeuwstorm.
export function flakeCount(width, height) {
  return Math.round(Math.min(70, Math.max(24, (width * height) / 14000)));
}
