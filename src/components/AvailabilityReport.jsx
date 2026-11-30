// De details van één goedgekeurde melding (BESCHIKBAARHEID_SPEC §2.4): reden, verwachte terugkeer en de
// bronnen met datum en een link. Gebruikt op de spelerskaart en op de pagina /beschikbaarheid.
import { useI18n } from '../i18nContext';
import { formatReportDate } from '../availability';
import { localizedText } from '../availabilityReports';
import './AvailabilityReport.css';

export function ReportSources({ entry }) {
  const { t } = useI18n();
  const sources = entry?.sources ?? [];
  if (sources.length === 0) return null;
  return (
    <span className="avr-sources">
      {t('availability.report.sourceLabel')}{' '}
      {sources.map((s, i) => (
        <span key={`${s.url}-${i}`}>
          {i > 0 && ' · '}
          <a href={s.url} target="_blank" rel="noopener noreferrer">{s.outlet}</a>
          {', '}{formatReportDate(s.publishedAt)}
        </span>
      ))}
    </span>
  );
}

export default function AvailabilityReport({ entry, className = '' }) {
  const { t, language } = useI18n();
  if (!entry) return null;
  const reason = localizedText(entry.reason, language);
  const ret = localizedText(entry.expectedReturn, language);
  return (
    <span className={`avr ${className}`}>
      {reason && <span className="avr-reason">{reason}</span>}
      {ret && <span className="avr-return">{t('availability.report.return', { text: ret })}</span>}
      <ReportSources entry={entry} />
    </span>
  );
}
