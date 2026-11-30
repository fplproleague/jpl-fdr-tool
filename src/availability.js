// Eén beschikbaarheidsstatus per speler, berekend op één plek (spec B3 + BESCHIKBAARHEID_SPEC). Volgorde
// (de eerste die past):
//   1. out of geschorst volgens een goedgekeurde melding met bron (data/availability.json)
//   2. geschorst: rood of een 5e/10e/15e gele kaart in de laatst gespeelde speeldag (spec B2)
//   3. twijfel of dreigende schorsing volgens een goedgekeurde melding
//   4. twijfel of risico: zo aangeduid in de Verwachte XI's van de komende speeldag (enkel als die
//      gepubliceerd zijn)
//   5. geschorst in een latere speeldag volgens een goedgekeurde melding
//   6. nog één gele kaart tot een schorsing
//   7. niets (en dat betekent NIET dat de speler fit is)
// Blessures komen enkel uit de meldingen die de eigenaar goedkeurde (opdracht /blessure-check), nooit
// uit de Fantasy Pro League-data of API-Football.
//
// Het resultaat is data, geen tekst: { kind, tone, labelKey, titleKey, vars, report? }. De schermen
// vertalen de sleutels met t(); availabilityTitle() hieronder maakt de volledige uitleg (met bron).
// tone 'danger' = rood (--danger), 'warning' = oranje (--warning).
import { cardsUntilSuspension } from './kaarten';
import { normalizePlayerName } from './data/usePlayerIndex';
import { bySeverity, localizedText, reportAppliesToGw } from './availabilityReports';

export const AVAILABILITY_KINDS = ['out', 'suspended', 'pending', 'doubt', 'risk', 'suspendedLater', 'oneCard'];

// Startzekerheid uit de Verwachte XI's (zelfde sleutels als de builder): oranje = twijfel, rood = risico.
const SAFETY_TO_KIND = { orange: 'doubt', red: 'risk' };
const HARD_REPORT = new Set(['out', 'suspended']);

// Status uit een goedgekeurde melding voor speeldag gw.
export function reportStatus(entry, gw) {
  const vars = { gw };
  if (entry.status === 'out') {
    return { kind: 'out', tone: 'danger', labelKey: `availability.out.${entry.type}`, titleKey: `availability.what.${entry.type}`, vars, report: entry };
  }
  if (entry.status === 'suspended') {
    return { kind: 'suspended', tone: 'danger', labelKey: 'availability.suspended', titleKey: 'availability.what.suspended', vars: { gw, matches: entry.suspension.matches }, report: entry };
  }
  if (entry.status === 'suspension_pending') {
    return { kind: 'pending', tone: 'warning', labelKey: 'availability.pending', titleKey: 'availability.what.pending', vars, report: entry };
  }
  return { kind: 'doubt', tone: 'warning', labelKey: 'availability.doubt', titleKey: 'availability.what.doubt', vars, report: entry };
}

// gw = de speeldag waarnaar gevraagd wordt (de Team Planner); null = de huidige speeldag (Spelers, XI's,
// spelerskaart). currentGw = de huidige speeldag (CURRENT_GW); zonder currentGw tellen de meldingen niet.
export function availabilityFor({
  suspension = null, yellowCards = 0, lineupSafety = null, lineupGw = null,
  reports = [], gw = null, currentGw = null,
} = {}) {
  const atGw = gw ?? currentGw;
  const isCurrent = gw == null || currentGw == null || gw === currentGw;
  const applicable = atGw != null ? reports.filter(r => reportAppliesToGw(r, atGw)).sort(bySeverity) : [];

  const hard = applicable.find(r => HARD_REPORT.has(r.status));
  if (hard) return reportStatus(hard, atGw);

  if (suspension && (isCurrent || suspension.gw === gw)) {
    return {
      kind: 'suspended',
      tone: 'danger',
      labelKey: 'availability.suspended',
      titleKey: suspension.cause === 'red' ? 'availability.suspendedRed' : 'availability.suspendedYellow',
      vars: { gw: suspension.gw, cardGw: suspension.cardGw, cards: suspension.cards },
    };
  }

  if (applicable.length > 0) return reportStatus(applicable[0], atGw);

  const lineupKind = SAFETY_TO_KIND[lineupSafety];
  if (lineupKind && lineupGw && (gw == null || gw === lineupGw)) {
    return {
      kind: lineupKind,
      tone: 'warning',
      labelKey: `availability.${lineupKind}`,
      titleKey: `availability.${lineupKind}Title`,
      vars: { gw: lineupGw },
    };
  }

  if (!isCurrent) return null;

  // Een goedgekeurde schorsing die pas later ingaat: handig om te weten vóór een transfer.
  if (atGw != null) {
    const later = reports
      .filter(r => r.status === 'suspended' && r.suspension.gws.some(g => g > atGw))
      .map(r => ({ r, first: Math.min(...r.suspension.gws.filter(g => g > atGw)) }))
      .sort((a, b) => a.first - b.first)[0];
    if (later) {
      return {
        kind: 'suspendedLater', tone: 'warning', labelKey: 'availability.suspended', titleKey: 'availability.what.suspended',
        vars: { gw: later.first, matches: later.r.suspension.matches }, report: later.r,
      };
    }
  }

  if (yellowCards > 0 && cardsUntilSuspension(yellowCards) === 1) {
    return {
      kind: 'oneCard',
      tone: 'warning',
      labelKey: 'availability.oneCard',
      titleKey: 'availability.oneCardTitle',
      vars: { cards: yellowCards, threshold: yellowCards + 1 },
    };
  }
  return null;
}

// "Verberg niet-beschikbare spelers": wie out of geschorst is, valt weg. Twijfel, risico, een dreigende
// schorsing en één kaart van een schorsing blijven staan: het is enkel een waarschuwing.
export function isAvailable(status) {
  return !status || (status.kind !== 'suspended' && status.kind !== 'out');
}

// --- De volledige uitleg (tooltip) ----------------------------------------------------------------

// "2026-12-10" -> "10/12/2026" (dag/maand, zoals in België en het VK).
export function formatReportDate(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (day ?? '');
}

// De bronnen als korte tekst: "Sporza, 10/12/2026 · HLN, 10/12/2026".
export function sourcesText(entry) {
  return (entry?.sources ?? []).map(s => `${s.outlet}, ${formatReportDate(s.publishedAt)}`).join(' · ');
}

// Tekst voor de tooltip en schermlezers. Zonder melding: gewoon de vertaalde titel zoals vroeger. Met
// melding: wat er is, de reden, de verwachte terugkeer en de bron(nen) met datum (spec §2.4).
export function availabilityTitle(t, status, language = 'nl') {
  if (!status) return '';
  const report = status.report;
  if (!report) return t(status.titleKey, status.vars);
  const parts = [t(status.titleKey, {
    ...status.vars,
    gws: report.suspension?.gws?.map(g => t('availability.gwShort', { gw: g })).join(', ') ?? '',
  })];
  const reason = localizedText(report.reason, language);
  if (reason) parts[0] = `${parts[0]}: ${reason}`;
  const ret = localizedText(report.expectedReturn, language);
  if (ret) parts.push(t('availability.report.return', { text: ret }));
  const sources = sourcesText(report);
  if (sources) parts.push(t('availability.report.source', { sources }));
  return parts.join(' · ');
}

// --- Opzoekfuncties ---------------------------------------------------------------------------------

const keyFor = (name, club) => `${normalizePlayerName(name)}|${String(club ?? '').toUpperCase()}`;

// De stip (darkgreen/green/orange/red) van elke speler in de Verwachte XI's, als opzoekfunctie
// (naam, club) -> stip of null. Ook gebruikt door de opstellingsscore van de Team Planner (C6).
export function buildLineupSafetyLookup(lineups = null) {
  const safety = new Map();
  for (const lineup of lineups ?? []) {
    for (const slot of lineup.slots ?? []) {
      if (!slot?.playerName || slot.positionId === '_unassigned') continue;
      safety.set(keyFor(slot.playerName, slot.playerTeamCode ?? lineup.clubCode), slot.safety);
    }
  }
  return (name, club) => (name && club ? safety.get(keyFor(name, club)) ?? null : null);
}

// Goedgekeurde meldingen per speler: eerst op speler-ID (zelfde ID als /api/players), anders op naam +
// club (voor als de spelersdatabank uit de reserve-sheet komt, die geen ID's heeft).
export function buildReportIndex(reports = []) {
  const byId = new Map();
  const byKey = new Map();
  for (const r of reports) {
    const id = String(r.playerId);
    byId.set(id, [...(byId.get(id) ?? []), r]);
    const key = keyFor(r.player, r.club);
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  const forPlayer = (p) => (p.id != null ? byId.get(String(p.id)) : null)
    ?? byKey.get(keyFor(p.name, p.teamCode))
    ?? (p.fullName ? byKey.get(keyFor(p.fullName, p.teamCode)) : null)
    ?? [];
  return { byKey, forPlayer };
}

// Bouwt een opzoekfunctie (naam, club, gw?) -> status voor alle spelers in de databank. Werkt met de korte
// naam (zoals in de sheet en de opslag) én met de volledige naam (zoals in de Spelers-tabel).
// lineups = PREDICTED_LINEUPS, enkel doorgeven als ze voor de komende speeldag gepubliceerd zijn.
// reports = de zichtbare meldingen (visibleReports uit availabilityReports.js).
export function buildAvailabilityLookup(playerDatabase = [], { lineups = null, lineupGw = null, reports = [], currentGw = null } = {}) {
  const safetyOf = buildLineupSafetyLookup(lineups);
  const index = buildReportIndex(reports);
  const byKey = new Map();
  for (const p of playerDatabase) {
    const info = {
      suspension: p.suspension ?? null,
      yellowCards: p.yellowCards ?? 0,
      lineupSafety: safetyOf(p.name, p.teamCode),
      reports: index.forPlayer(p),
    };
    byKey.set(keyFor(p.name, p.teamCode), info);
    if (p.fullName) byKey.set(keyFor(p.fullName, p.teamCode), info);
  }
  // Een melding over een speler die (nog) niet in de databank staat, blijft vindbaar op haar eigen naam.
  for (const [key, list] of index.byKey) {
    if (!byKey.has(key)) byKey.set(key, { reports: list });
  }
  return (name, club, gw = null) => {
    if (!name || !club) return null;
    const info = byKey.get(keyFor(name, club));
    if (!info) return null;
    return availabilityFor({ ...info, lineupGw, gw, currentGw });
  };
}
