// Rekenkern van de Recharge-gids (/recharge): per positie en prijsklasse de spelers met de beste
// combinatie van vorm, seizoen, programma en speelminuten voor de periode na het volgende Recharge-
// venster (bv. GW20 t/m GW26). Uit het document "gaten en kansen" (fase 1): rond een Recharge herbouwt
// iedereen tegelijk zijn team.
//
// De score per speler = som over de speeldagen van de periode van lineupScore (dezelfde, uitlegbare
// score als "Optimaliseer opstelling" in de Team Planner: vorm + seizoen, tegenstander, sterkte van de
// eigen club, goedgekeurde blessures en schorsingen) × het minutenaandeel van de laatste speeldagen.
// Dat minutenaandeel weert invallers en reservespelers die in hun paar minuten toevallig scoorden.
//
// Net als lineupScore: GEEN voorspelmodel. De site toont de score zelf niet en noemt het nergens
// "verwachte punten"; enkel de volgorde.
import { AUTO_RECHARGE_GWS, GW_COUNT } from './constants';
import { lineupScore } from './lineupScore';
import { reportKindAt } from './availabilityReports';

export const GUIDE_POSITIONS = ['GK', 'DEF', 'MID', 'FWD'];
// Prijsklassen per positie: tot en met de eerste grens = budget, tot en met de tweede = middenklasse,
// daarboven = premium. Gekozen uit de prijsverdeling van de spelers met minuten (december 2026).
export const PRICE_TIERS = { GK: [5, 6], DEF: [5, 6], MID: [5.5, 7], FWD: [5.5, 7] };
export const TIER_KEYS = ['budget', 'mid', 'premium'];
export const GUIDE_TOP_N = 5;
// Minutenaandeel over de laatste MINUTES_WINDOW gespeelde speeldagen, met 85 minuten als "volledig"
// (wie in de 88e minuut gewisseld wordt, speelde gewoon de match).
export const MINUTES_WINDOW = 5;
const FULL_MATCH_MINUTES = 85;
// Minder dan dit aandeel = geen vaste waarde: niet in de gids.
export const MIN_MINUTES_SHARE = 0.35;
// Minder wedstrijden dan dit = te weinig gegevens voor een eerlijke vergelijking: niet in de gids.
export const MIN_GAMES = 4;

const sortedRechargeGws = () => [...AUTO_RECHARGE_GWS].sort((a, b) => a - b);

// De periode van de gids: van de eerstvolgende automatische Recharge-speeldag (vanaf currentGw) tot
// vlak voor de Recharge daarna (of het einde van het seizoen). Na de laatste Recharge: van currentGw tot
// het einde. { from, to, recharge: true als `from` een Recharge-speeldag is }.
export function rechargeGuideWindow(currentGw) {
  const gws = sortedRechargeGws();
  const now = Math.min(GW_COUNT, Math.max(1, Math.round(Number(currentGw)) || 1));
  const from = gws.find(g => g >= now) ?? now;
  const nextStart = gws.find(g => g > from);
  return { from, to: nextStart ? nextStart - 1 : GW_COUNT, recharge: AUTO_RECHARGE_GWS.has(from) };
}

// Prijsklasse van een speler: 'budget', 'mid' of 'premium' (null zonder prijs of onbekende positie).
export function priceTier(position, price) {
  const tiers = PRICE_TIERS[position];
  const n = Number(price);
  if (!tiers || !Number.isFinite(n) || n <= 0) return null;
  if (n <= tiers[0]) return 'budget';
  if (n <= tiers[1]) return 'mid';
  return 'premium';
}

// Minutenaandeel (0-1) over de laatste MINUTES_WINDOW speeldagen tot en met lastGw. Een speeldag waarin
// de speler niet speelde, telt als 0 minuten. null = geen weekdata.
export function minutesShare(weeklyMin, lastGw) {
  if (!Array.isArray(weeklyMin) || !(lastGw > 0)) return null;
  const from = Math.max(0, lastGw - MINUTES_WINDOW);
  let minutes = 0;
  for (let i = from; i < lastGw; i++) minutes += Math.min(FULL_MATCH_MINUTES, weeklyMin[i] ?? 0);
  return minutes / ((lastGw - from) * FULL_MATCH_MINUTES);
}

// Score van één speler over de periode [from, to]. reportsFor(row) = de goedgekeurde meldingen van die
// speler (reportIndex.forPlayer); optioneel.
export function guideScore(row, { from, to, ratings, homeAdvantage, reportsFor = null }) {
  const share = minutesShare(row?.weekly?.min, row?.apiGw);
  if (share == null || share < MIN_MINUTES_SHARE) return 0;
  const reports = reportsFor ? reportsFor(row) : null;
  let total = 0;
  for (let gw = from; gw <= to; gw++) {
    total += lineupScore({ player: row, gw, ratings, homeAdvantage, reportKind: reports ? reportKindAt(reports, gw) : null });
  }
  return total * share;
}

// De gids zelf: { [positie]: { budget: [...], mid: [...], premium: [...] } }, elk een lijst van
// { row, score, share } van hoog naar laag, hoogstens topN. Spelers zonder score (geen minuten, de hele
// periode out) vallen weg. Gelijke score: meeste punten, dan de naam.
export function buildRechargeGuide(playerDatabase, { from, to, ratings, homeAdvantage, reportsFor = null, topN = GUIDE_TOP_N }) {
  const guide = Object.fromEntries(GUIDE_POSITIONS.map(pos => [pos, Object.fromEntries(TIER_KEYS.map(k => [k, []]))]));
  for (const row of playerDatabase ?? []) {
    if (!row?.name || !row.teamCode) continue;
    const tier = priceTier(row.position, row.price);
    if (!tier || (row.games ?? 0) < MIN_GAMES) continue;
    const score = guideScore(row, { from, to, ratings, homeAdvantage, reportsFor });
    if (!(score > 0)) continue;
    guide[row.position][tier].push({ row, score, share: minutesShare(row.weekly?.min, row.apiGw) });
  }
  for (const pos of GUIDE_POSITIONS) {
    for (const tier of TIER_KEYS) {
      guide[pos][tier] = guide[pos][tier]
        .sort((a, b) => b.score - a.score || (b.row.points ?? 0) - (a.row.points ?? 0) || a.row.name.localeCompare(b.row.name))
        .slice(0, topN);
    }
  }
  return guide;
}

// De prijsgrenzen als tekst-parameters voor een label ("t/m €5.0M", "€5.5M - €6.0M", "vanaf €6.5M").
export function tierBounds(position, tier) {
  const [low, high] = PRICE_TIERS[position] ?? [];
  if (low == null) return null;
  const step = 0.5;
  if (tier === 'budget') return { max: low.toFixed(1) };
  if (tier === 'mid') return { min: (low + step).toFixed(1), max: high.toFixed(1) };
  return { min: (high + step).toFixed(1) };
}
