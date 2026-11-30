// De pagina /beschikbaarheid (BESCHIKBAARHEID_SPEC §5): per club de goedgekeurde blessures en schorsingen
// met bron, plus wanneer die club voor het laatst gecontroleerd werd. Drie regels uit de spec:
//   - Geen melding is geen "fit": een club zonder meldingen toont "Geen meldingen bekend · gecontroleerd
//     op ...", nooit "iedereen fit".
//   - Een verouderde controle (van vóór de vorige speeldag) zegt "nog niet gecontroleerd voor GWxx".
//   - Altijd bron en datum (met link) bij elke melding.
// De meldingen zelf komen uit data/availability.json (src/data/availabilityData.js).
import { useMemo } from 'react';
import PageHeader from '../ui/PageHeader';
import Badge from '../ui/Badge';
import { AvailabilityBadge } from '../ui/AvailabilityMark';
import AvailabilityReport from '../components/AvailabilityReport';
import { ClubLogo } from '../components/SpelersParts';
import { useI18n } from '../i18nContext';
import { CURRENT_GW, TEAMS_ALPHA } from '../constants';
import { availabilityFor } from '../availability';
import { bySeverity } from '../availabilityReports';
import { AVAILABILITY_DATA, VISIBLE_REPORTS, clubCheck } from '../data/availabilityData';
import './BeschikbaarheidTab.css';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };

function formatCheckedAt(iso, language) {
  const date = iso ? new Date(iso) : null;
  if (!date || !Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(LOCALES[language] ?? 'nl-BE', {
    timeZone: 'Europe/Brussels', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

// Tot wanneer de melding geldt, als korte tekst.
function validityText(t, entry) {
  if (entry.status === 'suspended') {
    return t('availability.page.suspendedGws', { gws: entry.suspension.gws.map(g => t('availability.gwShort', { gw: g })).join(', ') });
  }
  return t('availability.page.validThrough', { gw: entry.validThroughGW });
}

const LEGEND = [
  { kind: 'out', tone: 'danger', labelKey: 'availability.out.injury', textKey: 'availability.legend.out' },
  { kind: 'suspended', tone: 'danger', labelKey: 'availability.legend.suspendedBadge', textKey: 'availability.legend.suspended' },
  { kind: 'doubt', tone: 'warning', labelKey: 'availability.doubt', textKey: 'availability.legend.doubt' },
  { kind: 'pending', tone: 'warning', labelKey: 'availability.pending', textKey: 'availability.legend.pending' },
];

export default function BeschikbaarheidTab({ t, playerDatabase = [], onOpenPlayer, onOpenClub }) {
  const { language } = useI18n();

  const byClub = useMemo(() => {
    const map = new Map(TEAMS_ALPHA.map(team => [team.code, []]));
    for (const entry of VISIBLE_REPORTS) map.get(entry.club)?.push(entry);
    for (const list of map.values()) list.sort((a, b) => bySeverity(a, b) || a.player.localeCompare(b.player));
    return map;
  }, []);

  const dbNameFor = (entry) => playerDatabase.find(p => p.id != null && String(p.id) === String(entry.playerId))?.name ?? entry.player;
  const updated = formatCheckedAt(AVAILABILITY_DATA.updatedAt, language);

  return (
    <div className="bh">
      <PageHeader
        title={t('nav.beschikbaarheid')}
        meta={updated ? <span className="num">{t('availability.page.updated', { date: updated })}</span> : null}
        intro={t('availability.page.intro', { gw: CURRENT_GW })}
      />

      <p className="bh-callout" role="note">{t('availability.page.noGuarantee')}</p>

      <ul className="bh-legend" aria-label={t('availability.legend.aria')}>
        {LEGEND.map(item => (
          <li key={item.kind} className="bh-legend__item">
            <Badge tone={item.tone} className={`ui-avail is-${item.kind}`}>{t(item.labelKey, { gw: CURRENT_GW })}</Badge>
            <span>{t(item.textKey)}</span>
          </li>
        ))}
      </ul>

      <div className="bh-clubs">
        {TEAMS_ALPHA.map(team => {
          const entries = byClub.get(team.code) ?? [];
          const check = clubCheck(team.code);
          const checkedText = check.checkedAt ? formatCheckedAt(check.checkedAt, language) : null;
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
                <span className={`bh-club__check${check.stale ? ' is-stale' : ''}`}>
                  {check.stale
                    ? t('availability.page.notChecked', { gw: CURRENT_GW })
                    : t('availability.page.checkedOn', { date: checkedText })}
                </span>
              </header>

              {entries.length === 0 ? (
                !check.stale && <p className="bh-club__empty">{t('availability.page.none', { date: checkedText })}</p>
              ) : (
                <ul className="bh-list">
                  {entries.map(entry => {
                    const status = availabilityFor({ reports: [entry], currentGw: CURRENT_GW });
                    const name = dbNameFor(entry);
                    return (
                      <li key={entry.id} className="bh-item">
                        <div className="bh-item__head">
                          {onOpenPlayer ? (
                            <button type="button" className="bh-item__name" onClick={() => onOpenPlayer(name, entry.club)}>{entry.player}</button>
                          ) : <span className="bh-item__name">{entry.player}</span>}
                          <AvailabilityBadge status={status} />
                          <span className="bh-item__valid num">{validityText(t, entry)}</span>
                        </div>
                        <AvailabilityReport entry={entry} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
