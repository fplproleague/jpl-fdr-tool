// Verwachte XI's (spec §7.2): de voorspelde basiselftallen van @5YSiebee, read-only.
//
// - Eén duidelijke toestand: zijn de opstellingen van de komende speeldag er (PREDICTED_LINEUPS_GW ===
//   CURRENT_GW), dan gewoon tonen. Zo niet, dan een statusregel "verschijnen vrijdag … om 16:00" met
//   aftelklok, en meteen daaronder de opstellingen van de vorige speeldag (labels iets gedimd).
// - Kiezen per wedstrijd: desktop toont beide ploegen naast elkaar, gsm één ploeg met een Segmented
//   (en vegen of pijlen om te wisselen).
// - "Overzicht": één tabel met alle 18 clubs, met de schakelaar "Enkel twijfels".
// - "Mijn spelers" (spec E1): heb je een team in de Team Planner, dan krijgt elke speler uit dat team
//   (zoals het er in deze speeldag uitziet) een dunne accentlijn onder de naam, in beide weergaven.
//   Daarbij: "Enkel mijn spelers" in het overzicht, een getal in de wedstrijdstrip, een regel in de
//   legende en bovenaan een samenvatting. Zonder team verschijnt daar niets van.
// - Officiële opstellingen (spec F3): op de wedstrijddag, zodra API-Football de echte opstelling heeft
//   (±1 uur voor de aftrap), krijgt die wedstrijd een badge "Officieel". Wie verwacht was en start: een
//   vinkje. Wie verwacht was maar niet start: gedimd met "bank" of "niet in selectie". Wie onverwacht
//   start: "Ook in de basis: X, Y". Het veld zelf blijft de verwachte opstelling.
//
// Het veld komt uit de privé Predicted XI Builder (../predicted-xi/PitchField) met variant="site";
// zonder die prop ziet het veld er exact uit zoals in de builder en de PNG-export.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  TEAMS, TEAMS_ALPHA, CURRENT_GW, PREDICTED_LINEUPS_GW, POSTPONED, FIXTURES,
  getPredictedLineupsRelease,
} from '../constants';
import PitchField from '../predicted-xi/PitchField';
import { PREDICTED_LINEUPS } from '../predictedLineupsData';
import PageHeader from '../ui/PageHeader';
import Segmented from '../ui/Segmented';
import Switch from '../ui/Switch';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { formatShellCountdown } from '../ui/AppShell';
import { postponedText } from '../postponed';
import { AvailabilityBadge } from '../ui/AvailabilityMark';
import { useAvailability } from '../availabilityContext';
import { officialStatus, unexpectedStarters, isOfficiallyNotStarting } from '../data/officialLineups';
import { formatKickoff, sortByKickoff, useKickoffLookup } from '../data/kickoffs';
import '../ui/DataTable.css';
import './PredictedLineupsTab.css';

const noop = () => {};
// Het beschikbaarheidsicoon onder de naam op het veld (BESCHIKBAARHEID_SPEC §5), zelfde als in het
// overzicht, maar zonder "1 kaart van een schorsing": het veld moet rustig blijven (feedback eigenaar).
const renderAvailability = (name, clubCode) => <CardStatus name={name} clubCode={clubCode} onPitch />;

// Stijlwaarden voor het veld op de site (spec §5.13): vlak, geen gradient, geen strepen, radius 0.
// Doorgegeven aan PitchField via siteTheme; src/predicted-xi/theme.js blijft onaangeroerd.
const SITE_PITCH_THEME = {
  field: { background: 'transparent', padding: 0, display: 'flex', flexDirection: 'column', gap: 0, maxWidth: '520px', width: '100%' },
  pitch: { background: 'var(--pitch)', borderRadius: 0, border: '1px solid var(--pitch-line)' },
  markings: { line: 'var(--pitch-line)' },
};

// Startzekerheid (spec §3.3). De sleutels zijn die uit de data van de builder.
const SAFETY_LEVELS = [
  { level: 'darkgreen', labelKey: 'predictedLineups.legend.certain' },
  { level: 'green', labelKey: 'predictedLineups.legend.starter' },
  { level: 'orange', labelKey: 'predictedLineups.legend.doubtful' },
  { level: 'red', labelKey: 'predictedLineups.legend.risk' },
];
const DOUBT_LEVELS = new Set(['orange', 'red']);
const safetyLabelKey = (level) => (SAFETY_LEVELS.find(s => s.level === level) ?? SAFETY_LEVELS[1]).labelKey;

const SHOWN_GW = PREDICTED_LINEUPS_GW;
const PUBLISHED = PREDICTED_LINEUPS_GW >= CURRENT_GW;

// Enkel opstellingen met minstens één geplaatste speler (een halfafgewerkte entry toont nooit als leeg veld).
const readyLineups = PREDICTED_LINEUPS.filter(l => l.slots.some(s => s.positionId !== '_unassigned' && s.playerName));
// findLast: komt een club twee keer voor, dan is de laatste de meest recente.
const lineupFor = (code) => readyLineups.findLast(l => l.clubCode === code) ?? null;
const teamByCode = (code) => TEAMS.find(team => team.code === code);

function fixtureEntries(code, gw) {
  const entry = FIXTURES[code]?.[gw - 1];
  if (!entry) return [];
  return (Array.isArray(entry) ? entry : [entry]).filter(x => typeof x === 'string' && x.includes('-'));
}

// De wedstrijden van een speeldag, uit FIXTURES. Zodra de aftraptijden binnen zijn (spec F4), sorteert
// de tab ze chronologisch (sortByKickoff in src/data/kickoffs.js).
function buildMatches(gw) {
  const seen = new Set();
  const matches = [];
  for (const team of TEAMS) {
    for (const entry of fixtureEntries(team.code, gw)) {
      const [opp, venue] = entry.split('-');
      const home = venue === 'H' ? team.code : opp;
      const away = venue === 'H' ? opp : team.code;
      const id = `${home}-${away}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const postponed = POSTPONED.has(`${home}-${gw}`) && POSTPONED.has(`${away}-${gw}`);
      matches.push({ id, home, away, postponed });
    }
  }
  return matches;
}

// Speler-slots in leesvolgorde: doelman, verdediging, middenveld, aanval; binnen een linie van links naar rechts.
function orderedSlots(lineup) {
  return lineup.slots
    .filter(s => s.positionId !== '_unassigned' && s.playerName)
    .slice()
    .sort((a, b) => (b.yPercent - a.yPercent) || (a.xPercent - b.xPercent));
}

// Spelers per linie (keeper, verdediging, middenveld, aanval), volgens de formatie: "4-3-3" geeft
// groepen van 1, 4, 3 en 3 in de volgorde van orderedSlots. Klopt het aantal niet (een onvolledige
// opstelling), dan één groep.
function groupByLine(lineup, players) {
  const sizes = [1, ...String(lineup.formationKey ?? '').split('-').map(Number)];
  if (sizes.some(n => !Number.isFinite(n) || n <= 0) || sizes.reduce((a, b) => a + b, 0) !== players.length) return [players];
  const groups = [];
  let at = 0;
  for (const n of sizes) { groups.push(players.slice(at, at + n)); at += n; }
  return groups;
}

// --- URL-state: ?match=CLU-AND&team=CLU&view=overzicht&twijfel=1&mijn=1 --------------------------
function readUrlState(matches) {
  const p = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const matchParam = (p.get('match') || '').toUpperCase();
  const teamParam = (p.get('team') || '').toUpperCase();
  let match = matches.find(m => m.id === matchParam);
  // Een oude link met enkel ?team=CLU: open de wedstrijd van die club.
  if (!match && teamParam) match = matches.find(m => m.home === teamParam || m.away === teamParam);
  match = match ?? matches.find(m => !m.postponed) ?? matches[0] ?? null;
  const team = match && (teamParam === match.home || teamParam === match.away) ? teamParam : match?.home ?? null;
  return {
    matchId: match?.id ?? null,
    team,
    view: p.get('view') === 'overzicht' ? 'overview' : 'pitch',
    onlyDoubts: p.get('twijfel') === '1',
    onlyMine: p.get('mijn') === '1',
  };
}

function writeUrlState(state) {
  const p = new URLSearchParams(window.location.search);
  if (state.matchId) p.set('match', state.matchId); else p.delete('match');
  if (state.team) p.set('team', state.team); else p.delete('team');
  if (state.view === 'overview') p.set('view', 'overzicht'); else p.delete('view');
  if (state.onlyDoubts) p.set('twijfel', '1'); else p.delete('twijfel');
  if (state.onlyMine) p.set('mijn', '1'); else p.delete('mijn');
  const search = p.toString();
  const url = window.location.pathname + (search ? `?${search}` : '');
  if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', url);
}

// Tikt elke 30 seconden: genoeg voor een aftelklok in dagen/uren/minuten.
function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function remainingParts(ms) {
  if (ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60000);
  return { days: Math.floor(totalMinutes / 1440), hours: Math.floor((totalMinutes % 1440) / 60), minutes: totalMinutes % 60, totalMinutes };
}

function formatRelease(date, language, t) {
  const locale = { fr: 'fr-BE', en: 'en-GB' }[language] ?? 'nl-BE';
  const day = new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Brussels', weekday: 'long', day: 'numeric', month: 'short' }).format(date).replace(/\.$/, '');
  const time = new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  return `${day} ${t('predictedLineups.releaseAt')} ${time}`;
}

// --- Kleine stukken ------------------------------------------------------------------------------
function ClubLogo({ code, size = 20 }) {
  return (
    <img
      src={`/club-logos/${code}.webp`} alt="" width={size} height={size} className="club-logo"
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      onError={(e) => { e.target.style.display = 'none'; }}
    />
  );
}

function SafetyDot({ level, t }) {
  return <span className={`pxl-dot is-${level ?? 'green'}`} role="img" aria-label={t(safetyLabelKey(level))} />;
}

// In het overzicht (compact) staan enkel de uitzonderingen: twijfel/risico en wie officieel niet start.
function Legend({ t, hasTeam, hasOfficial, compact = false }) {
  return (
    <ul className="pxl-legend" aria-label={t('predictedLineups.legendAria')}>
      {SAFETY_LEVELS.filter(({ level }) => !compact || DOUBT_LEVELS.has(level)).map(({ level, labelKey }) => (
        <li key={level}><span className={`pxl-dot is-${level}`} aria-hidden="true" />{t(labelKey)}</li>
      ))}
      {hasTeam && <li><span className="pxl-mine-mark" aria-hidden="true" />{t('predictedLineups.mine.legend')}</li>}
      {hasOfficial && !compact && <li><span className="pxl-tick" aria-hidden="true" />{t('predictedLineups.official.starts')}</li>}
      {hasOfficial && <li><span className="pxl-dimmed-mark" aria-hidden="true">Aa</span>{t('predictedLineups.official.legendOut')}</li>}
    </ul>
  );
}

// Officiële status van één speler: vinkje bij een basisplaats, anders "bank" of "niet in selectie".
// withTick=false (overzicht): geen vinkje, het label "Officieel" bij de club zegt dat al.
function OfficialMark({ status, t, withTick = true }) {
  if (!status) return null;
  if (status === 'starts') return withTick ? <span className="pxl-tick" role="img" aria-label={t('predictedLineups.official.starts')} /> : null;
  return <span className="pxl-name__official">{t(`predictedLineups.official.${status}`)}</span>;
}

// "Ook in de basis: X, Y": officiële basisspelers die niet in de verwachte opstelling stonden.
function AlsoStarting({ t, names, code, onOpenPlayer, className = 'pxl-also' }) {
  if (names.length === 0) return null;
  return (
    <p className={className}>
      <span className="pxl-tick" aria-hidden="true" />
      {t('predictedLineups.official.alsoStarting')}{' '}
      <NameList players={names.map(name => ({ key: name, name, teamCode: code }))} onOpenPlayer={onOpenPlayer} t={t} />
    </p>
  );
}

// Bovenaan (E1): hoe staat mijn team ervoor in de opstellingen van deze speeldag? Elke naam opent de
// spelerskaart. Enkel als je een team hebt en de opstellingen van de komende speeldag er zijn.
// statusOf(naam, club) (spec F3): de officiële status ('starts'/'bench'/'notStarting'/'out') of null zolang er voor die
// club nog geen officiële opstelling is. Een officiële status gaat altijd voor op de verwachting.
// confirmedOf(club): true als de officiële opstelling van die club bekend is; dan telt niemand nog als twijfel.
export function summarizeMyTeam(myTeam, playerKeyOf, lineupOf = lineupFor, statusOf = null, confirmedOf = null) {
  const out = { officialStarters: 0, starters: 0, officialOut: [], doubts: [], notInXi: [], noXi: [], notPlaying: [] };
  for (const player of myTeam) {
    const postponed = POSTPONED.has(`${player.teamCode}-${SHOWN_GW}`);
    if (postponed || fixtureEntries(player.teamCode, SHOWN_GW).length === 0) { out.notPlaying.push(player); continue; }
    const official = statusOf?.(player.name, player.teamCode);
    if (official === 'starts') { out.officialStarters += 1; continue; }
    if (official) { out.officialOut.push(player); continue; }
    const lineup = lineupOf(player.teamCode);
    if (!lineup) { out.noXi.push(player); continue; }
    const slot = lineup.slots.find(sl => sl.positionId !== '_unassigned' && sl.playerName
      && playerKeyOf(sl.playerName, sl.playerTeamCode || lineup.clubCode) === player.key);
    if (!slot) { out.notInXi.push(player); continue; }
    out.starters += 1;
    if (DOUBT_LEVELS.has(slot.safety) && !confirmedOf?.(player.teamCode)) out.doubts.push({ ...player, name: slot.playerName });
  }
  return out;
}

function NameList({ players, onOpenPlayer, t }) {
  return players.map((p, i) => (
    <Fragment key={p.key}>
      {i > 0 && ', '}
      <button type="button" className="pxl-mine__name" onClick={() => onOpenPlayer?.(p.name, p.teamCode)} aria-label={t('playerSheet.openAria', { name: p.name })}>
        {p.name}
      </button>
    </Fragment>
  ));
}

function MyTeamLine({ t, myTeam, playerKeyOf, onOpenPlayer, statusOf, confirmedOf }) {
  const summary = useMemo(() => summarizeMyTeam(myTeam, playerKeyOf, lineupFor, statusOf, confirmedOf), [myTeam, playerKeyOf, statusOf, confirmedOf]);
  const counts = [
    summary.officialStarters > 0 && t('predictedLineups.mine.officialStarters', { count: summary.officialStarters }),
    (summary.starters > 0 || summary.officialStarters === 0) && t('predictedLineups.mine.starters', { count: summary.starters }),
  ].filter(Boolean);
  const parts = [
    ['officialOut', summary.officialOut],
    ['doubts', summary.doubts],
    ['notInXi', summary.notInXi],
    ['noXi', summary.noXi],
    ['notPlaying', summary.notPlaying],
  ].filter(([, list]) => list.length > 0);
  return (
    <p className="pxl-mine">
      <strong>{t('predictedLineups.mine.title', { gw: SHOWN_GW })}</strong>
      <span aria-hidden="true">: </span>
      <span>{counts.join(' · ')}</span>
      {parts.map(([key, list]) => (
        <Fragment key={key}>
          <span className="pxl-mine__sep" aria-hidden="true"> · </span>
          <span className="pxl-mine__part">{t(`predictedLineups.mine.${key}`)} <NameList players={list} onOpenPlayer={onOpenPlayer} t={t} /></span>
        </Fragment>
      ))}
    </p>
  );
}

function MatchButton({ match, active, onSelect, t, mineCount = 0, official = false, kickoff = null }) {
  const home = teamByCode(match.home);
  const away = teamByCode(match.away);
  const mineAria = (mineCount > 0 ? `, ${t('predictedLineups.mine.matchAria', { count: mineCount })}` : '')
    + (official ? `, ${t('predictedLineups.official.matchAria')}` : '');
  return (
    <button
      type="button"
      className={`pxl-match${active ? ' is-active' : ''}${match.postponed ? ' is-postponed' : ''}`}
      aria-pressed={active}
      aria-label={`${t('predictedLineups.matchAria', { home: home?.name ?? match.home, away: away?.name ?? match.away })}${match.postponed ? ` (${t('predictedLineups.postponed')})` : ''}${mineAria}${kickoff ? `, ${kickoff}` : ''}`}
      onClick={() => onSelect(match)}
    >
      <span className="pxl-match__teams">
        <ClubLogo code={match.home} />
        <span className="pxl-match__code">{match.home}</span>
        <span className="pxl-match__sep" aria-hidden="true">–</span>
        <span className="pxl-match__code">{match.away}</span>
        <ClubLogo code={match.away} />
      </span>
      {kickoff && <span className="pxl-match__time">{kickoff}</span>}
      {mineCount > 0 && <span className="pxl-match__mine num" aria-hidden="true">{mineCount}</span>}
      {official && <span className="pxl-match__official" aria-hidden="true" title={t('predictedLineups.official.badge')} />}
    </button>
  );
}

// Eén kant van een wedstrijd: kop (logo, club, formatie) + veld, of een melding.
// Per veld (feedback eigenaar): welke van jouw spelers van deze club staan niet in de XI of twijfelen?
// Enkel als de XI's van de komende speeldag er zijn en er iets te melden is.
function SideMine({ t, code, myTeam, playerKeyOf, onOpenPlayer, statusOf, confirmed }) {
  const clubPlayers = useMemo(() => myTeam.filter(p => p.teamCode === code), [myTeam, code]);
  const summary = useMemo(() => summarizeMyTeam(clubPlayers, playerKeyOf, lineupFor, statusOf, () => confirmed), [clubPlayers, playerKeyOf, statusOf, confirmed]);
  const parts = [['officialOut', summary.officialOut], ['notInXi', summary.notInXi], ['doubts', summary.doubts]].filter(([, list]) => list.length > 0);
  if (parts.length === 0) return null;
  return (
    <p className="pxl-side__mine">
      {parts.map(([key, list], i) => (
        <Fragment key={key}>
          {i > 0 && <span className="pxl-mine__sep" aria-hidden="true"> · </span>}
          <span className={`pxl-side__mine-part is-${key}`}>
            <span className="pxl-side__mine-dot" aria-hidden="true" />
            {t(`predictedLineups.mine.side.${key}`)} <NameList players={list} onOpenPlayer={onOpenPlayer} t={t} />
          </span>
        </Fragment>
      ))}
    </p>
  );
}

function Side({ t, language, code, oppCode, isHome, onOpenPlayer, onOpenClub, hiddenOnMobile, highlightPlayer, myTeam, playerKeyOf, official, statusOf }) {
  const club = teamByCode(code);
  const lineup = lineupFor(code);
  const postponed = POSTPONED.has(`${code}-${SHOWN_GW}`);
  const className = `pxl-side${hiddenOnMobile ? ' is-hidden-mobile' : ''}`;
  const clubOfficial = official?.byClub?.[code] ?? null;
  // Is de officiële opstelling bekend, dan geen startzekerheid meer op het veld (feedback eigenaar): ook
  // wie we niet konden herkennen ('unknown') krijgt geen twijfel- of risicostip meer.
  const pitchStatus = useCallback((name, club) => {
    const status = statusOf?.(name, club);
    return status ? { state: status, label: t(`predictedLineups.official.${status}`) } : { state: 'unknown' };
  }, [statusOf, t]);
  const also = useMemo(
    () => (clubOfficial && lineup && playerKeyOf
      ? unexpectedStarters(official, code, orderedSlots(lineup).map(s => ({ name: s.playerName, club: s.playerTeamCode || code })), playerKeyOf)
      : []),
    [clubOfficial, lineup, official, code, playerKeyOf],
  );

  let body;
  if (postponed) {
    const entry = fixtureEntries(code, SHOWN_GW)[0];
    const [opp, venue] = entry ? entry.split('-') : [oppCode, isHome ? 'H' : 'A'];
    body = <EmptyState>{t('predictedLineups.notPlaying')}. {postponedText(t, language, code, opp, venue)}</EmptyState>;
  } else if (!lineup) {
    body = <EmptyState>{t('predictedLineups.noLineup', { club: club?.name ?? code })}</EmptyState>;
  } else {
    body = (
      <PitchField
        readOnly
        variant="site"
        siteTheme={SITE_PITCH_THEME}
        club={club}
        opponent={teamByCode(oppCode)}
        onViewPlayer={onOpenPlayer}
        viewPlayerLabel={name => t('playerSheet.openAria', { name })}
        highlightPlayer={highlightPlayer}
        officialStatus={clubOfficial ? pitchStatus : null}
        renderBadge={clubOfficial ? null : renderAvailability}
        slots={lineup.slots}
        activeSlotIndex={null}
        onSlotClick={noop}
        onRemove={noop}
        onCycleSafety={noop}
        onDragStart={noop}
        onSlotDrop={noop}
      />
    );
  }

  return (
    <section className={className} aria-label={club?.name ?? code}>
      <header className="pxl-side__head">
        <ClubLogo code={code} size={24} />
        <button type="button" className="pxl-side__club" onClick={() => onOpenClub?.(code)} aria-label={t('clubSheet.openAria', { club: club?.name ?? code })}>
          {club?.name ?? code}
        </button>
        {lineup && !postponed && <span className="pxl-side__formation num">{lineup.formationKey}</span>}
        {clubOfficial && !postponed && (
          <span className="pxl-official">
            {t('predictedLineups.official.badge')}
            {clubOfficial.formation && <span className="num"> · {clubOfficial.formation}</span>}
          </span>
        )}
        {lineup?.lastUpdatedLabel && !postponed && (
          <span className="pxl-side__updated">{t('predictedLineups.lastUpdated', { date: lineup.lastUpdatedLabel })}</span>
        )}
      </header>
      {(PUBLISHED || official) && lineup && !postponed && myTeam?.length > 0 && playerKeyOf && (
        <SideMine t={t} code={code} myTeam={myTeam} playerKeyOf={playerKeyOf} onOpenPlayer={onOpenPlayer} statusOf={statusOf} confirmed={Boolean(clubOfficial)} />
      )}
      {body}
      {!postponed && <AlsoStarting t={t} names={also} code={code} onOpenPlayer={onOpenPlayer} />}
    </section>
  );
}

function Overview({ t, onlyDoubts, onlyMine, isMine, onOpenPlayer, onOpenClub, official, statusOf, playerKeyOf }) {
  const mineOf = (slot, code) => isMine(slot.playerName, slot.playerTeamCode || code);
  const alsoFor = (code, lineup) => (official?.byClub?.[code] && lineup && playerKeyOf
    ? unexpectedStarters(official, code, orderedSlots(lineup).map(s => ({ name: s.playerName, club: s.playerTeamCode || code })), playerKeyOf)
    : []);
  const filtering = onlyDoubts || onlyMine;
  const rows = TEAMS_ALPHA.map(team => {
    const lineup = lineupFor(team.code);
    const entries = fixtureEntries(team.code, SHOWN_GW);
    const postponed = POSTPONED.has(`${team.code}-${SHOWN_GW}`);
    const players = lineup ? orderedSlots(lineup) : [];
    const groups = lineup ? groupByLine(lineup, players)
      // Een club met een bekende officiële opstelling heeft geen twijfels meer.
      .map(g => g.filter(s => (!onlyDoubts || (DOUBT_LEVELS.has(s.safety) && !official?.byClub?.[s.playerTeamCode || team.code]))
        && (!onlyMine || mineOf(s, team.code))))
      .filter(g => g.length > 0) : [];
    const shown = groups.flat();
    return { team, lineup, entries, postponed, shown, groups };
  }).filter(r => !filtering || r.shown.length > 0);

  if (filtering && rows.length === 0) {
    return <EmptyState>{t(onlyMine ? (onlyDoubts ? 'predictedLineups.mine.noDoubts' : 'predictedLineups.mine.none') : 'predictedLineups.noDoubts')}</EmptyState>;
  }

  return (
    <div className="ui-table-scroll">
      <table className="ui-table pxl-overview">
        <thead>
          <tr>
            <th scope="col">{t('predictedLineups.colClub')}</th>
            <th scope="col">{t('predictedLineups.colMatch')}</th>
            <th scope="col">{t('predictedLineups.colFormation')}</th>
            <th scope="col">{t('predictedLineups.colPlayers')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ team, lineup, entries, postponed, groups }) => (
            <tr key={team.code}>
              <th scope="row" className="pxl-overview__club">
                <button type="button" onClick={() => onOpenClub?.(team.code)} aria-label={t('clubSheet.openAria', { club: team.name })}>
                  <ClubLogo code={team.code} size={16} />
                  <span>{team.code}</span>
                </button>
              </th>
              <td className="pxl-overview__match">
                {postponed ? <span className="pxl-muted">{t('predictedLineups.postponed')}</span>
                  : entries.length === 0 ? <span className="pxl-muted">—</span>
                  : entries.map(e => {
                    const [opp, venue] = e.split('-');
                    return <span key={e} className="pxl-overview__opp">{t('predictedLineups.vs')} {opp} <span className="pxl-muted">({venue})</span></span>;
                  })}
              </td>
              <td className="pxl-overview__formation num">
                {lineup ? lineup.formationKey : '—'}
                {official?.byClub?.[team.code] && <span className="pxl-official is-block">{t('predictedLineups.official.badge')}</span>}
              </td>
              <td className="pxl-overview__players">
                {lineup ? (
                  // Eén lijstje per linie: op gsm elk op een eigen regel, op desktop naast elkaar met een
                  // scheidingslijn. Zo lees je de opstelling als opstelling i.p.v. als één lange rij.
                  <div className="pxl-lines">
                    {groups.map((group, gi) => (
                      <ul key={gi} className="pxl-names">
                        {group.map((slot, i) => {
                          const mine = mineOf(slot, team.code);
                          const status = statusOf?.(slot.playerName, slot.playerTeamCode || team.code) ?? null;
                          const dimmed = isOfficiallyNotStarting(status);
                          // Officiële opstelling bekend: geen twijfelstip en geen kaartmelding meer (feedback eigenaar).
                          const confirmed = Boolean(official?.byClub?.[slot.playerTeamCode || team.code]);
                          return (
                            <li key={`${slot.playerName}-${i}`}>
                              <button type="button" className={`pxl-name${mine ? ' is-mine' : ''}${dimmed ? ' is-official-out' : ''}`} onClick={() => onOpenPlayer?.(slot.playerName, slot.playerTeamCode || team.code)}>
                                {/* Rustiger overzicht (feedback eigenaar): enkel twijfel en risico krijgen een stip,
                                    en een officiële basisplaats geen vinkje meer per naam. */}
                                {DOUBT_LEVELS.has(slot.safety) && !confirmed && <SafetyDot level={slot.safety} t={t} />}
                                <span className="pxl-name__text">{slot.playerName}</span>
                                {mine && <span className="ui-sr-only"> ({t('predictedLineups.mine.legend')})</span>}
                                <OfficialMark status={status} t={t} withTick={false} />
                                {!confirmed && <CardStatus name={slot.playerName} clubCode={slot.playerTeamCode || team.code} />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ))}
                    {!filtering && <AlsoStarting t={t} names={alsoFor(team.code, lineup)} code={team.code} onOpenPlayer={onOpenPlayer} className="pxl-also is-row" />}
                  </div>
                ) : <span className="pxl-muted">{t('predictedLineups.noLineup', { club: team.name })}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Beschikbaarheid naast een naam in de lijst (spec B2, BESCHIKBAARHEID_SPEC §5): out, geschorst, een
// dreigende schorsing, nog 1 kaart van een schorsing, of een twijfel uit een goedgekeurde melding met
// bron. De twijfel en het risico van de Verwachte XI zelf staan hier al als stip, die tonen we niet dubbel.
const SHOWN_IN_LINEUP = new Set(['out', 'suspended', 'pending', 'suspendedLater', 'oneCard']);
function CardStatus({ name, clubCode, onPitch = false }) {
  const status = useAvailability(name, clubCode);
  if (!status || (onPitch && status.kind === 'oneCard')) return null;
  const show = SHOWN_IN_LINEUP.has(status.kind) || (status.kind === 'doubt' && status.report);
  return show ? <AvailabilityBadge status={status} /> : null;
}

// myTeam: [{ name, teamCode, key }] = het team van de bezoeker in deze speeldag (leeg = geen team);
// playerKeyOf(naam, club) geeft dezelfde sleutel voor een speler uit de opstellingen.
const EMPTY_TEAM = [];

// official: de officiële opstellingen (buildOfficialIndex in src/data/officialLineups.js) of null. Enkel
// gebruikt als ze bij de getoonde speeldag horen.
export default function PredictedLineupsTab({ t, language = 'nl', onOpenPlayer, onOpenClub, myTeam = EMPTY_TEAM, playerKeyOf, official: officialIndex = null }) {
  const baseMatches = useMemo(() => buildMatches(SHOWN_GW), []);
  const [state, setState] = useState(() => readUrlState(baseMatches));
  // Aftraptijden (spec F4): de strip chronologisch, met dag en uur onder elke wedstrijd.
  const kickoffs = useKickoffLookup();
  const kickoffOf = useCallback((m) => (kickoffs && !m.postponed ? kickoffs(SHOWN_GW, m.home, m.away) : null), [kickoffs]);
  const matches = useMemo(() => (kickoffs ? sortByKickoff(baseMatches, kickoffOf) : baseMatches), [baseMatches, kickoffs, kickoffOf]);
  useEffect(() => { writeUrlState(state); }, [state]);

  const official = officialIndex?.gw === SHOWN_GW && typeof playerKeyOf === 'function' ? officialIndex : null;
  const statusOf = useCallback(
    (name, club) => (official ? officialStatus(official, name, club, playerKeyOf) : null),
    [official, playerKeyOf],
  );

  const confirmedOf = useCallback((club) => Boolean(official?.byClub?.[club]), [official]);

  const hasTeam = myTeam.length > 0 && typeof playerKeyOf === 'function';
  const mineKeys = useMemo(() => new Set(myTeam.map(p => p.key)), [myTeam]);
  const isMine = useCallback(
    (name, club) => hasTeam && Boolean(name) && mineKeys.has(playerKeyOf(name, club)),
    [hasTeam, mineKeys, playerKeyOf],
  );
  const onlyMine = hasTeam && state.onlyMine;
  const mineCountFor = (m) => (hasTeam ? myTeam.filter(p => p.teamCode === m.home || p.teamCode === m.away).length : 0);

  const now = useNow();
  const release = PUBLISHED ? null : getPredictedLineupsRelease(CURRENT_GW);
  const remaining = release ? remainingParts(release.getTime() - now) : null;

  const matchIndex = Math.max(0, matches.findIndex(m => m.id === state.matchId));
  const match = matches[matchIndex] ?? null;
  const selectMatch = (m, team) => setState(s => ({ ...s, matchId: m.id, team: team ?? m.home }));
  const stepMatch = (delta) => {
    if (matches.length === 0) return;
    const next = matches[(matchIndex + delta + matches.length) % matches.length];
    selectMatch(next);
  };

  // Gsm: horizontaal vegen op het veld = de andere ploeg van dezelfde wedstrijd.
  const touch = useRef(null);
  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    const start = touch.current;
    touch.current = null;
    if (!start || !match || window.matchMedia('(min-width: 900px)').matches) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    setState(s => ({ ...s, team: s.team === match.home ? match.away : match.home }));
  };

  const credits = (
    <>
      <a href="https://discord.gg/EhEQjvdgW" target="_blank" rel="noopener noreferrer" className="pxl-credit">@5YSiebee</a>
      <span aria-hidden="true"> · </span>
      <a href="https://x.com/fpl_proleague" target="_blank" rel="noopener noreferrer" className="pxl-credit">@fpl_proleague</a>
    </>
  );
  const meta = (
    <>
      {PUBLISHED
        ? <span className="num">{t('predictedLineups.pitchGwLabel', { gw: SHOWN_GW })}</span>
        : <span>{t('predictedLineups.metaPrevious', { gw: SHOWN_GW })}</span>}
      <span aria-hidden="true"> · </span>
      {t('predictedLineups.by')} {credits}
    </>
  );

  const header = <PageHeader title={t('predictedLineups.pageTitle')} meta={meta} intro={t('predictedLineups.intro')} />;

  if (readyLineups.length === 0) {
    return (<>{header}<EmptyState>{t('predictedLineups.empty')}</EmptyState></>);
  }

  const viewOptions = [
    { value: 'pitch', label: t('predictedLineups.view.pitch') },
    { value: 'overview', label: t('predictedLineups.view.overview') },
  ];

  return (
    <div className={`pxl${PUBLISHED ? '' : ' pxl--previous'}`}>
      {header}

      {!PUBLISHED && release && (
        <p className="pxl-status" role="status">
          <strong>{t('predictedLineups.releaseLine', { gw: CURRENT_GW, when: formatRelease(release, language, t) })}</strong>
          {remaining && <> <span className="pxl-status__in">({t('predictedLineups.releaseIn', { time: '' })}<span className="num">{formatShellCountdown(remaining, language)}</span>)</span></>}
        </p>
      )}

      {hasTeam && (PUBLISHED || official) && <MyTeamLine t={t} myTeam={myTeam} playerKeyOf={playerKeyOf} onOpenPlayer={onOpenPlayer} statusOf={official ? statusOf : null} confirmedOf={confirmedOf} />}

      <div className="pxl-toolbar">
        <Segmented options={viewOptions} value={state.view} onChange={v => setState(s => ({ ...s, view: v }))} ariaLabel={t('predictedLineups.viewAria')} />
        {state.view === 'overview' && (
          <Switch checked={state.onlyDoubts} onChange={v => setState(s => ({ ...s, onlyDoubts: v }))} label={t('predictedLineups.onlyDoubts')} />
        )}
        {state.view === 'overview' && hasTeam && (
          <Switch checked={state.onlyMine} onChange={v => setState(s => ({ ...s, onlyMine: v }))} label={t('predictedLineups.mine.only')} />
        )}
        <Legend t={t} hasTeam={hasTeam} hasOfficial={Boolean(official)} compact={state.view === 'overview'} />
      </div>

      {state.view === 'overview' ? (
        <Overview
          t={t} onlyDoubts={state.onlyDoubts} onlyMine={onlyMine} isMine={isMine} onOpenPlayer={onOpenPlayer} onOpenClub={onOpenClub}
          official={official} statusOf={official ? statusOf : null} playerKeyOf={playerKeyOf}
        />
      ) : (
        <>
          <div className="pxl-matches" role="group" aria-label={t('predictedLineups.pickMatchAria')}>
            {matches.map(m => (
              <MatchButton
                key={m.id} match={m} active={m.id === match?.id} onSelect={selectMatch} t={t} mineCount={mineCountFor(m)}
                official={Boolean(official?.matches.has(m.id))} kickoff={formatKickoff(kickoffOf(m), language, { withDate: false })}
              />
            ))}
          </div>

          {match && (
            <>
              <div className="pxl-teamswitch">
                <Segmented
                  options={[match.home, match.away].map(code => ({ value: code, label: code }))}
                  value={state.team ?? match.home}
                  onChange={v => setState(s => ({ ...s, team: v }))}
                  ariaLabel={t('predictedLineups.pickTeamAria')}
                />
              </div>
              <div className="pxl-pitches" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                <Side t={t} language={language} code={match.home} oppCode={match.away} isHome onOpenPlayer={onOpenPlayer} onOpenClub={onOpenClub} hiddenOnMobile={state.team === match.away} highlightPlayer={hasTeam ? isMine : undefined} myTeam={hasTeam ? myTeam : EMPTY_TEAM} playerKeyOf={playerKeyOf} official={official} statusOf={official ? statusOf : null} />
                <span className="pxl-vs" aria-hidden="true">{t('predictedLineups.vs')}</span>
                <Side t={t} language={language} code={match.away} oppCode={match.home} isHome={false} onOpenPlayer={onOpenPlayer} onOpenClub={onOpenClub} hiddenOnMobile={state.team !== match.away} highlightPlayer={hasTeam ? isMine : undefined} myTeam={hasTeam ? myTeam : EMPTY_TEAM} playerKeyOf={playerKeyOf} official={official} statusOf={official ? statusOf : null} />
              </div>
              <div className="pxl-steppers">
                <Button variant="icon" icon={ChevronLeft} onClick={() => stepMatch(-1)} aria-label={t('predictedLineups.prevMatch')} />
                <span className="pxl-steppers__pos num">{matchIndex + 1}/{matches.length}</span>
                <Button variant="icon" icon={ChevronRight} onClick={() => stepMatch(1)} aria-label={t('predictedLineups.nextMatch')} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
