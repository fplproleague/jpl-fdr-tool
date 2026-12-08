// Blessures en schorsingen met bron (docs/beschikbaarheid/BESCHIKBAARHEID_SPEC.md). De meldingen staan in
// data/availability.json en komen er enkel in na goedkeuring van de eigenaar (opdracht /blessure-check).
// Dit bestand is puur (geen React, geen fetch): de site, het validatiescript en de tests gebruiken het.
//
// Drie regels die overal gelden:
//   1. Een melding zonder geldige goedkeuring (approvedAt) of met een fout erin wordt NOOIT getoond.
//   2. Een vervallen melding verdwijnt vanzelf: na validThroughGW, of bij een schorsing zodra alle
//      speeldagen in suspension.gws voorbij zijn. Daarvoor is geen nieuwe build nodig.
//   3. Geen melding betekent niet "fit". Er bestaat bewust geen status "fit".
import { GW_COUNT, TEAMS } from './constants.js';

export const SCHEMA_VERSION = 1;
export const REPORT_STATUSES = ['out', 'doubt', 'suspended', 'suspension_pending'];
export const REPORT_TYPES = ['injury', 'illness', 'suspension', 'personal', 'other'];
export const SUSPENSION_DECISIONS = ['accepted_settlement', 'committee_ruling', 'appeal_ruling'];
// Reden en verwachte terugkeer staan in de drie talen van de site.
export const REPORT_LANGUAGES = ['nl', 'fr', 'en'];
export const CLUB_CODES = TEAMS.map(t => t.code);

// --- Kleine hulpjes -------------------------------------------------------------------------------

const isObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isGw = (v) => Number.isInteger(v) && v >= 1 && v <= GW_COUNT;
// Een tijdstip met tijdzone, zoals "2026-12-11T14:00:00+01:00".
const isTimestamp = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && Number.isFinite(Date.parse(v));
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v));
const isUrl = (v) => typeof v === 'string' && /^https?:\/\/\S+$/.test(v);

function textProblems(value, field) {
  if (!isObject(value)) return [`${field} moet { nl, fr, en } zijn`];
  return REPORT_LANGUAGES.filter(l => !isText(value[l])).map(l => `${field}.${l} ontbreekt`);
}

// De laatste speeldag waarvoor een melding geldt.
export function lastGwOf(entry) {
  if (entry?.status === 'suspended') {
    const gws = entry.suspension?.gws;
    return Array.isArray(gws) && gws.length > 0 ? Math.max(...gws) : null;
  }
  return Number.isInteger(entry?.validThroughGW) ? entry.validThroughGW : null;
}

// --- Controle van één melding -----------------------------------------------------------------------

// Geeft een lijst met problemen (in het Nederlands, voor het validatiescript) of [] als alles klopt.
// playerIds: optioneel, een Set met de gekende speler-ID's (enkel het script heeft die).
// requireApproved: false voor het voorstelbestand, waar nieuwe meldingen nog geen approvedAt hebben.
export function entryProblems(entry, { playerIds = null, requireApproved = true } = {}) {
  if (!isObject(entry)) return ['melding is geen object'];
  const problems = [];
  if (!isText(entry.id)) problems.push('id ontbreekt');
  if (entry.playerId == null || entry.playerId === '') problems.push('playerId ontbreekt');
  else if (playerIds && !playerIds.has(String(entry.playerId))) problems.push(`onbekende playerId ${entry.playerId}`);
  if (!isText(entry.player)) problems.push('player (naam) ontbreekt');
  if (!CLUB_CODES.includes(entry.club)) problems.push(`onbekende clubcode ${JSON.stringify(entry.club)}`);
  if (!REPORT_STATUSES.includes(entry.status)) problems.push(`onbekende status ${JSON.stringify(entry.status)}`);
  if (!REPORT_TYPES.includes(entry.type)) problems.push(`onbekend type ${JSON.stringify(entry.type)}`);

  const isSuspensionStatus = entry.status === 'suspended' || entry.status === 'suspension_pending';
  if (isSuspensionStatus && entry.type !== 'suspension') problems.push(`status ${entry.status} hoort bij type "suspension"`);
  if (!isSuspensionStatus && entry.type === 'suspension') problems.push('type "suspension" hoort bij status suspended of suspension_pending');

  if (entry.status === 'suspended') {
    const s = entry.suspension;
    if (!isObject(s)) problems.push('suspended zonder suspension');
    else {
      if (!Number.isInteger(s.matches) || s.matches < 1) problems.push('suspension.matches moet een getal vanaf 1 zijn');
      if (!Array.isArray(s.gws) || s.gws.length === 0 || !s.gws.every(isGw)) problems.push('suspension.gws moet een lijst speeldagen zijn');
      if (!SUSPENSION_DECISIONS.includes(s.decision)) problems.push(`onbekende suspension.decision ${JSON.stringify(s.decision)}`);
    }
    if (entry.validThroughGW != null && entry.validThroughGW !== lastGwOf(entry)) {
      problems.push('validThroughGW moet gelijk zijn aan de laatste speeldag in suspension.gws');
    }
  } else {
    if (entry.suspension != null) problems.push('suspension hoort enkel bij status suspended');
    if (!isGw(entry.validThroughGW)) problems.push('validThroughGW ontbreekt of is geen speeldag');
  }

  problems.push(...textProblems(entry.reason, 'reason'));
  if (entry.expectedReturn != null) problems.push(...textProblems(entry.expectedReturn, 'expectedReturn'));

  // Bronnen: één niveau-1-bron, of twee niveau-2-bronnen van verschillende media. Niveau 3 nooit.
  // trustedSource: true = bevestigd door de vertrouwde bron van de eigenaar (Siebe, zie de spec §9).
  // Die wordt nooit getoond; zo'n melding mag zonder zichtbare bron, of met enkel de krantenartikels die
  // er wel over gevonden werden.
  if (entry.trustedSource != null && entry.trustedSource !== true) problems.push('trustedSource is enkel true of afwezig');
  const trusted = entry.trustedSource === true;
  const sources = Array.isArray(entry.sources) ? entry.sources : [];
  if (entry.sources != null && !Array.isArray(entry.sources)) problems.push('sources moet een lijst zijn');
  if (sources.length === 0 && !trusted) problems.push('geen bron');
  sources.forEach((src, i) => {
    const at = `sources[${i}]`;
    if (!isObject(src)) { problems.push(`${at} is geen object`); return; }
    if (src.tier === 3) problems.push(`${at}: niveau 3 mag nooit opgeslagen worden`);
    else if (src.tier !== 1 && src.tier !== 2) problems.push(`${at}: tier moet 1 of 2 zijn`);
    if (!isUrl(src.url)) problems.push(`${at}: url ontbreekt`);
    if (!isText(src.outlet)) problems.push(`${at}: outlet ontbreekt`);
    if (!isDay(src.publishedAt)) problems.push(`${at}: publishedAt moet JJJJ-MM-DD zijn`);
    if (!isText(src.summary)) problems.push(`${at}: summary ontbreekt`);
    if (src.official != null && src.official !== true) problems.push(`${at}: official is enkel true of afwezig`);
  });
  const tier1 = sources.filter(s => s?.tier === 1).length;
  const tier2Outlets = new Set(sources.filter(s => s?.tier === 2 && isText(s.outlet)).map(s => s.outlet.trim().toLowerCase()));
  if (!trusted && sources.length > 0 && tier1 === 0 && tier2Outlets.size < 2) {
    problems.push('te weinig bronnen: één niveau-1-bron of twee niveau-2-bronnen van verschillende media nodig');
  }

  if (requireApproved) {
    if (!isTimestamp(entry.approvedAt)) problems.push('approvedAt ontbreekt (niet goedgekeurd)');
  } else if (entry.approvedAt != null && !isTimestamp(entry.approvedAt)) {
    problems.push('approvedAt is geen geldig tijdstip');
  }
  return problems;
}

// --- Controle van het hele bestand ------------------------------------------------------------------

// { errors: [...], warnings: [...] }. errors = het bestand mag zo niet online.
export function validateAvailabilityData(data, { playerIds = null, requireApproved = true } = {}) {
  const errors = [];
  const warnings = [];
  if (!isObject(data)) return { errors: ['het bestand is geen JSON-object'], warnings };
  if (data.schemaVersion !== SCHEMA_VERSION) errors.push(`schemaVersion moet ${SCHEMA_VERSION} zijn`);
  if (data.updatedAt != null && !isTimestamp(data.updatedAt)) errors.push('updatedAt is geen geldig tijdstip');
  if (!isObject(data.clubsChecked)) errors.push('clubsChecked moet een object zijn');
  else {
    for (const [club, when] of Object.entries(data.clubsChecked)) {
      if (!CLUB_CODES.includes(club)) errors.push(`clubsChecked: onbekende clubcode ${club}`);
      if (!isTimestamp(when)) errors.push(`clubsChecked.${club} is geen geldig tijdstip`);
    }
  }
  if (!Array.isArray(data.entries)) {
    errors.push('entries moet een lijst zijn');
    return { errors, warnings };
  }
  const ids = new Set();
  const perPlayer = new Map();
  data.entries.forEach((entry, i) => {
    const label = `entries[${i}]${isText(entry?.id) ? ` (${entry.id})` : ''}`;
    entryProblems(entry, { playerIds, requireApproved }).forEach(p => errors.push(`${label}: ${p}`));
    if (isText(entry?.id)) {
      if (ids.has(entry.id)) errors.push(`${label}: id komt twee keer voor`);
      ids.add(entry.id);
    }
    if (entry?.playerId != null) {
      const key = String(entry.playerId);
      perPlayer.set(key, [...(perPlayer.get(key) ?? []), entry]);
    }
  });
  for (const [playerId, list] of perPlayer) {
    if (list.length > 1) warnings.push(`speler ${playerId} (${list[0].player}) heeft ${list.length} meldingen: de zwaarste wordt getoond`);
  }
  return { errors, warnings };
}

// --- Wat de site toont ------------------------------------------------------------------------------

// Geldt deze melding voor speeldag gw? Een schorsing enkel voor de speeldagen in suspension.gws, de
// rest voor elke speeldag tot en met validThroughGW (de site vraagt nooit naar voorbije speeldagen).
export function reportAppliesToGw(entry, gw) {
  if (!Number.isInteger(gw)) return false;
  if (entry.status === 'suspended') return entry.suspension.gws.includes(gw);
  return gw <= entry.validThroughGW;
}

// Nog niet vervallen op de huidige speeldag.
export function isReportActive(entry, currentGw) {
  const last = lastGwOf(entry);
  return last != null && last >= currentGw;
}

// De meldingen die getoond mogen worden: goedgekeurd, zonder fout en niet vervallen.
export function visibleReports(data, currentGw) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  return entries.filter(e => entryProblems(e).length === 0 && isReportActive(e, currentGw));
}

// Zwaarste eerst: out en geschorst gaan voor een twijfel of een dreigende schorsing.
const SEVERITY = { out: 0, suspended: 0, suspension_pending: 1, doubt: 2 };
export function bySeverity(a, b) {
  return (SEVERITY[a.status] ?? 9) - (SEVERITY[b.status] ?? 9);
}

// Is de controle van een club verouderd? Ja als ze er nog nooit was, of als ze gebeurde vóór de
// deadline van de vorige speeldag: dan kan er sindsdien een speeldag (blessures, rode kaarten)
// gespeeld zijn die nog niet bekeken is. previousDeadline = Date van die deadline (of null).
export function clubCheckState(data, club, previousDeadline) {
  const checkedAt = data?.clubsChecked?.[club] ?? null;
  const time = checkedAt ? Date.parse(checkedAt) : NaN;
  if (!Number.isFinite(time)) return { checkedAt: null, stale: true };
  const stale = previousDeadline instanceof Date ? time < previousDeadline.getTime() : false;
  return { checkedAt, stale };
}

// Tekst in de taal van de bezoeker, met het Nederlands als reserve.
export function localizedText(value, language) {
  if (!isObject(value)) return null;
  return value[language] || value.nl || null;
}

// --- Welke bron tonen we eerst? -----------------------------------------------------------------------
// Voorkeur van de eigenaar (01-12-2026): eerst officieel clubnieuws (website, X, persconferentie op het
// clubkanaal: veld official: true), dan een Nederlandstalig medium (de meeste volgers zijn
// Nederlandstalig), dan een Franstalig, dan de rest. Bij gelijke soort: het nieuwste artikel eerst.
// Voetbalkrant mag voor opzoekwerk, maar tonen we liefst niet (eigenaar, 08-12-2026): altijd als laatste,
// ook na "ander".
const NL_OUTLETS = [
  'sporza', 'vrt', 'hln', 'het laatste nieuws', 'nieuwsblad', 'het nieuwsblad', 'gazet van antwerpen', 'gva',
  'het belang van limburg', 'hbvl', 'voetbal belgië', 'voetbalbelgie', 'sport/voetbalmagazine',
  'voetbalmagazine', 'de standaard', 'de morgen', 'nieuws.be', 'vtm', 'vtm nieuws', 'play sports', 'rtv', 'tvl',
];
const FR_OUTLETS = [
  'walfoot', 'dh', 'la dh', 'dh les sports+', 'la dernière heure', 'le soir', 'la libre', 'sudinfo', 'sudpresse',
  'rtbf', 'la meuse', 'la capitale', 'la nouvelle gazette', "l'avenir", 'lavenir', '7sur7', 'foot magazine',
  'sport/foot magazine', 'rtl', 'rtl sport',
];
const LAST_RESORT_OUTLETS = ['voetbalkrant', 'voetbalkrant.com'];
const norm = (s) => String(s ?? '').trim().toLowerCase();

// 0 = officieel clubnieuws, 1 = Nederlandstalig, 2 = Franstalig, 3 = ander, 4 = enkel als er niets anders is.
export function sourceRank(source) {
  if (source?.official === true) return 0;
  const outlet = norm(source?.outlet);
  if (LAST_RESORT_OUTLETS.includes(outlet) || /voetbalkrant\.com/i.test(String(source?.url ?? ''))) return 4;
  if (NL_OUTLETS.includes(outlet)) return 1;
  if (FR_OUTLETS.includes(outlet)) return 2;
  return 3;
}

// De bronnen in volgorde van voorkeur (een nieuwe lijst; het origineel blijft ongemoeid).
export function sortedSources(sources) {
  return [...(Array.isArray(sources) ? sources : [])].sort((a, b) =>
    sourceRank(a) - sourceRank(b) || String(b?.publishedAt ?? '').localeCompare(String(a?.publishedAt ?? '')));
}

// De ene bron die we op de pagina tonen (of null).
export function preferredSource(sources) {
  return sortedSources(sources)[0] ?? null;
}

// De zwaarste melding die voor speeldag gw geldt, als korte soort: 'out', 'suspended', 'pending',
// 'doubt' of null. Voor de opstellingsscore van de Team Planner (src/lineupScore.js).
const KIND_OF_STATUS = { out: 'out', suspended: 'suspended', suspension_pending: 'pending', doubt: 'doubt' };
export function reportKindAt(reports, gw) {
  const top = (reports ?? []).filter(r => reportAppliesToGw(r, gw)).sort(bySeverity)[0];
  return top ? KIND_OF_STATUS[top.status] : null;
}
