// Het kleine symbool voor de beschikbaarheid van een speler (spec B2/B3, BESCHIKBAARHEID_SPEC §5): een
// Badge met een kort woord ("Blessure", "Gesch. GW12", "Twijfel"), met de volledige uitleg (reden,
// terugkeer, bron en datum) als tooltip en voor schermlezers. Eén kaart van een schorsing toont geen
// woord maar een klein geel kaartje met "!" (feedback eigenaar: "1 kaart" leek te zeggen dat de speler
// maar één kaart heeft). Rood (--danger) voor out en geschorst, oranje (--warning) voor twijfel en risico,
// oranje omlijnd voor een dreigende schorsing. Kleur is nooit de enige drager: er staat altijd een woord
// of teken bij. Geeft niets terug als er niets te melden is (en dat betekent niet "fit").
import Badge from './Badge';
import { useI18n } from '../i18nContext';
import { useAvailability } from '../availabilityContext';
import { availabilityTitle } from '../availability';

export function AvailabilityBadge({ status, className = '' }) {
  const { t, language } = useI18n();
  if (!status) return null;
  if (status.kind === 'oneCard') return <AvailabilityMini status={status} className={className} />;
  const title = availabilityTitle(t, status, language);
  return (
    <Badge tone={status.tone} title={title} role="img" aria-label={title} className={`ui-avail is-${status.kind} ${className}`}>
      {t(status.labelKey, status.vars)}
    </Badge>
  );
}

export default function AvailabilityMark({ name, clubCode, gw = null, className }) {
  const status = useAvailability(name, clubCode, gw);
  return <AvailabilityBadge status={status} className={className} />;
}

// Compacte vorm voor plaatsen waar geen woord past (op het shirt in de Team Planner): een klein vierkant
// in dezelfde kleur, met een kaartje voor een schorsing of één kaart, een "+" voor out (blessure, ziekte,
// afwezig), een "?" voor twijfel/risico en een "!" voor een dreigende schorsing. De uitleg staat in de
// tooltip en voor schermlezers. officialOut (spec F3): officieel niet in de basis, een kruisje.
const MINI_GLYPH = { suspended: '', suspendedLater: '', oneCard: '!', out: '+', pending: '!', doubt: '?', risk: '?', notFound: '!', officialOut: '×' };

export function AvailabilityMini({ status, className = '' }) {
  const { t, language } = useI18n();
  if (!status) return null;
  const title = availabilityTitle(t, status, language);
  return (
    <span className={`ui-avail-mini is-${status.tone} is-${status.kind} ${className}`} role="img" aria-label={title} title={title}>
      {MINI_GLYPH[status.kind]}
    </span>
  );
}
