// De pagina /beschikbaarheid (BESCHIKBAARHEID_SPEC §5): per club de goedgekeurde blessures en schorsingen,
// plus de automatische schorsingen uit de kaarten. Bovenaan de spelers uit de eigen Team Planner die een
// melding hebben, en een zoekveld (speler of club). Regels uit de spec:
//   - Geen melding is geen "fit": een club zonder meldingen toont "Geen meldingen bekend", nooit
//     "iedereen fit".
//   - Een verouderde controle (van vóór de vorige speeldag) zegt "nog niet gecontroleerd voor GWxx".
//   - Een bron wordt getoond als er een krant of club is; de vertrouwde bron van de eigenaar nooit.
// De rekenkant staat in src/availabilityPage.js, de meldingen in data/availability.json.
import { useMemo, useState } from 'react';
import PageHeader from '../ui/PageHeader';
import Badge from '../ui/Badge';
import SearchField from '../ui/SearchField';
import { AvailabilityBadge } from '../ui/AvailabilityMark';
import { ReportSources } from '../components/AvailabilityReport';
import { ClubLogo } from '../components/SpelersParts';
import { useI18n } from '../i18nContext';
import { CURRENT_GW, TEAMS_ALPHA } from '../constants';
import { localizedText } from '../availabilityReports';
import { pageItems, readPlannerSquad, myTeamItems, filterItems } from '../availabilityPage';
import { AVAILABILITY_DATA, VISIBLE_REPORTS, clubCheck } from '../data/availabilityData';
import './BeschikbaarheidTab.css';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };
const CLUB_NAME = Object.fromEntries(TEAMS_ALPHA.map(team => [team.code, team.name]));
// Alfabetisch op de naam die je ziet (de kolommen lees je van boven naar onder).
const CLUBS = [...TEAMS_ALPHA].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

function formatCheckedAt(iso, language) {
  const date = iso ? new Date(iso) : null;
  if (!date || !Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALES[language] ?? 'nl-BE', {
    timeZone: 'Europe/Brussels', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

const LEGEND = [
  { kind: 'out', tone: 'danger', labelKey: 'availability.out.injury', textKey: 'availability.legend.out' },
  { kind: 'suspended', tone: 'danger', labelKey: 'availability.legend.suspendedBadge', textKey: 'availability.legend.suspended' },
  { kind: 'doubt', tone: 'warning', labelKey: 'availability.doubt', textKey: 'availability.legend.doubt' },
];

const getStorage = () => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
};

// Eén regel: naam, status en (bij out/geschorst over meer speeldagen) tot wanneer; daaronder kort de
// reden en de verwachte terugkeer, en op een eigen regel de ene bron met de meeste voorkeur (club, dan
// Nederlandstalig, dan Franstalig; de spelerskaart toont ze allemaal). withClub: het clublogo ervoor
// (in "jouw team").
function Row({ item, withClub = false, onOpenPlayer }) {
  const { t, language } = useI18n();
  const { entry, status } = item;
  const reason = entry ? localizedText(entry.reason, language) : t(status.titleKey, status.vars);
  const ret = entry ? localizedText(entry.expectedReturn, language) : null;
  const longer = entry && entry.status !== 'doubt' && entry.status !== 'suspension_pending';
  const until = !longer ? null
    : entry.status === 'suspended'
      ? t('availability.page.suspendedGws', { gws: entry.suspension.gws.map(g => t('availability.gwShort', { gw: g })).join(', ') })
      : entry.validThroughGW > CURRENT_GW ? t('availability.page.validThrough', { gw: entry.validThroughGW }) : null;
  return (
    <li className="bh-row">
      <div className="bh-row__top">
        {withClub && <ClubLogo code={item.club} size={16} />}
        {onOpenPlayer ? (
          <button type="button" className="bh-row__name" onClick={() => onOpenPlayer(item.dbName, item.club)}>{item.name}</button>
        ) : <span className="bh-row__name">{item.name}</span>}
        <AvailabilityBadge status={status} />
        {until && <span className="bh-row__until num">{until}</span>}
      </div>
      {/* Gewone tekst (geen flex): het puntje hangt met een harde spatie aan de reden, zodat een
          afgebroken regel nooit met "·" begint. */}
      <p className="bh-row__info">
        {reason}
        {ret && <>{' · '}<span className="bh-row__ret">{t('availability.page.return', { text: ret })}</span></>}
      </p>
      {entry && <ReportSources entry={entry} single className="bh-row__src" />}
    </li>
  );
}

// reports: de zichtbare meldingen, met de aanpassingen uit de Google Sheet erbij (FDRTool).
export default function BeschikbaarheidTab({ t, playerDatabase = [], reports = VISIBLE_REPORTS, onOpenPlayer, onOpenClub }) {
  const { language } = useI18n();
  const [query, setQuery] = useState('');

  const items = useMemo(
    () => pageItems({ reports, playerDatabase, currentGw: CURRENT_GW }),
    [reports, playerDatabase],
  );
  const squad = useMemo(() => readPlannerSquad(getStorage(), CURRENT_GW), []);
  const mine = useMemo(() => myTeamItems(items, squad, playerDatabase), [items, squad, playerDatabase]);
  const shown = useMemo(() => filterItems(items, query, c => CLUB_NAME[c] ?? ''), [items, query]);
  const searching = query.trim() !== '';

  const byClub = useMemo(() => {
    const map = new Map(CLUBS.map(team => [team.code, []]));
    for (const item of shown) map.get(item.club)?.push(item);
    return map;
  }, [shown]);
  const clubsToShow = searching ? CLUBS.filter(team => byClub.get(team.code)?.length) : CLUBS;

  const updated = formatCheckedAt(AVAILABILITY_DATA.updatedAt, language);

  return (
    <div className="bh">
      <PageHeader
        title={t('nav.beschikbaarheid')}
        meta={updated ? <span className="num">{t('availability.page.updated', { date: updated })}</span> : null}
        intro={t('availability.page.intro', { gw: CURRENT_GW })}
      />

      {squad.length > 0 && (
        <section className="bh-mine" aria-labelledby="bh-mine-title">
          <h2 id="bh-mine-title" className="bh-mine__title">
            {t('availability.page.myTeam')}
            {mine.length > 0 && <Badge tone="neutral" className="num">{mine.length}</Badge>}
          </h2>
          {mine.length > 0 ? (
            <ul className="bh-rows bh-rows--mine">
              {mine.map(item => <Row key={item.key} item={item} withClub onOpenPlayer={onOpenPlayer} />)}
            </ul>
          ) : <p className="bh-mine__none">{t('availability.page.myTeamNone')}</p>}
        </section>
      )}

      <div className="bh-tools">
        <SearchField
          className="bh-search"
          value={query}
          onChange={setQuery}
          placeholder={t('availability.page.searchPlaceholder')}
          ariaLabel={t('availability.page.searchLabel')}
          clearLabel={t('picker.clear')}
        />
        <ul className="bh-legend" aria-label={t('availability.legend.aria')}>
          {LEGEND.map(item => (
            <li key={item.kind} className="bh-legend__item">
              <Badge tone={item.tone} className={`ui-avail is-${item.kind}`}>{t(item.labelKey, { gw: CURRENT_GW })}</Badge>
              <span>{t(item.textKey)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="bh-note" role="note">{t('availability.page.noGuarantee')}</p>

      {searching && clubsToShow.length === 0 ? (
        <p className="bh-empty">{t('availability.page.noResults', { q: query.trim() })}</p>
      ) : (
        <div className="bh-clubs">
          {clubsToShow.map(team => {
            const list = byClub.get(team.code) ?? [];
            const check = clubCheck(team.code);
            const checkedOther = check.checkedAt && check.checkedAt !== AVAILABILITY_DATA.updatedAt;
            return (
              <section key={team.code} className="bh-club" aria-labelledby={`bh-club-${team.code}`}>
                <header className="bh-club__head">
                  <h2 id={`bh-club-${team.code}`} className="bh-club__name">
                    {onOpenClub ? (
                      <button type="button" className="bh-club__btn" onClick={() => onOpenClub(team.code)} aria-label={t('clubSheet.openAria', { club: team.name })}>
                        <ClubLogo code={team.code} size={20} /> {team.name}
                      </button>
                    ) : <><ClubLogo code={team.code} size={20} /> {team.name}</>}
                  </h2>
                  {check.stale ? (
                    <span className="bh-club__check is-stale">{t('availability.page.notChecked', { gw: CURRENT_GW })}</span>
                  ) : checkedOther ? (
                    <span className="bh-club__check">{t('availability.page.checkedOn', { date: formatCheckedAt(check.checkedAt, language) })}</span>
                  ) : list.length > 0 ? (
                    <span className="bh-club__check num">{list.length}</span>
                  ) : null}
                </header>
                {list.length === 0 ? (
                  !check.stale && <p className="bh-club__empty">{t('availability.page.noneShort')}</p>
                ) : (
                  <ul className="bh-rows">
                    {list.map(item => <Row key={item.key} item={item} onOpenPlayer={onOpenPlayer} />)}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
