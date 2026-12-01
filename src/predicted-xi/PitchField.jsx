// De volledige exporteerbare oppervlakte: grasveld + belijning, club-header, formatielabel, en alle
// speler-kaartjes. Dit is de ENIGE component die binnen de forwardRef zit die exportImage.js capture't
// — niets anders (notities, drafts-lijst, zoekpaneel) mag hier ooit binnen komen te staan.
import { forwardRef, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PITCH_GRADIENT, PITCH_ASPECT_RATIO, MOBILE_BREAKPOINT_PX, NARROW_BREAKPOINT_PX } from './theme';
import { POSITION_PRESETS } from './formations';
import { computeCardPositions } from './cardLayout';
import PitchSlot from './PitchSlot';

// Redelijke standaardbreedte vóór de eerste ResizeObserver-meting (zie hieronder) — voorkomt een
// layout-flits waarbij kaarten heel even op hun ongecorrigeerde, mogelijk overlappende positie staan.
// Komt overeen met de container's aanvankelijke maxWidth (560px) min padding.
const DEFAULT_PITCH_WIDTH_PX = 520;

// De viewBox-hoogte wordt afgeleid van PITCH_ASPECT_RATIO (breedte blijft 68 SVG-eenheden, dezelfde
// orde-grootte als de echte veldbreedte in meters) zodat viewBox en container-aspectratio altijd exact
// overeenkomen. preserveAspectRatio="none" rekt dan uniform (geen vervorming) i.p.v. de middencirkel
// scheef te trekken zoals zou gebeuren als de viewBox-verhouding niet meer overeenkwam met de container
// na het compacter maken van het veld. Strafschop-/doelgebied-diepte (Y-richting) wordt proportioneel
// mee-verkleind zodat ze niet onrealistisch diep ogen op het kortere veld; hun breedte (X-richting,
// zelfde eenheden als de echte 40.32m/18.32m) blijft ongewijzigd.
const VIEWBOX_WIDTH = 68;
const VIEWBOX_HEIGHT = VIEWBOX_WIDTH / PITCH_ASPECT_RATIO;
const DEPTH_SCALE = VIEWBOX_HEIGHT / 105; // 105 = echte veldlengte in meters, referentie voor de originele diepte-maten

// theme: enkel meegegeven door de publieke site (variant="site"): vlak veld zonder strepen, dunne
// lijnen in de sitekleur. Zonder theme exact zoals voorheen.
function PitchMarkings({ theme = null }) {
  const stripeCount = theme ? 0 : 8;
  const penaltyDepth = 16.5 * DEPTH_SCALE;
  const goalDepth = 5.5 * DEPTH_SCALE;
  return (
    <svg viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      {Array.from({ length: stripeCount }).map((_, i) => (
        <rect
          key={i} x={0} y={i * (VIEWBOX_HEIGHT / stripeCount)} width={VIEWBOX_WIDTH} height={VIEWBOX_HEIGHT / stripeCount}
          fill={i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'}
        />
      ))}
      <g
        fill="none"
        stroke={theme ? theme.line : 'rgba(255,255,255,0.55)'}
        strokeWidth={theme ? 1 : '0.4'}
        vectorEffect={theme ? 'non-scaling-stroke' : undefined}
      >
        <rect x="1" y="1" width={VIEWBOX_WIDTH - 2} height={VIEWBOX_HEIGHT - 2} />
        <line x1="1" y1={VIEWBOX_HEIGHT / 2} x2={VIEWBOX_WIDTH - 1} y2={VIEWBOX_HEIGHT / 2} />
        <circle cx="34" cy={VIEWBOX_HEIGHT / 2} r="9.15" />
        <circle cx="34" cy={VIEWBOX_HEIGHT / 2} r="0.4" fill={theme ? theme.line : 'rgba(255,255,255,0.55)'} />
        {/* strafschop-/doelgebied bovenaan (bij de aanvalslinie) */}
        <rect x="13.84" y="1" width="40.32" height={penaltyDepth} />
        <rect x="24.84" y="1" width="18.32" height={goalDepth} />
        {/* strafschop-/doelgebied onderaan (bij de doelman) */}
        <rect x="13.84" y={VIEWBOX_HEIGHT - 1 - penaltyDepth} width="40.32" height={penaltyDepth} />
        <rect x="24.84" y={VIEWBOX_HEIGHT - 1 - goalDepth} width="18.32" height={goalDepth} />
      </g>
    </svg>
  );
}

// Mobiele stijl-overrides via de bestaande @media (max-width: 640px)-conventie (zie FDRTool.jsx) i.p.v.
// een JS-berekende drempel op de gemeten veldbreedte — de klassen hieronder krijgen hun desktop-waarden
// gewoon via de normale inline style (zie de JSX hieronder), en enkel de mobiele afwijkingen staan hier,
// met !important om de inline basisstijl te overschrijven (dezelfde techniek als .fdr-tab-btn e.a. in
// FDRTool.jsx). Kleinere buitenmarge/hoofding op mobiel geeft het veld zelf meer bruikbare breedte,
// precies waar de kleinere kaarten (zie PitchSlot.jsx) die nodig hebben.
const MOBILE_STYLE = `
  @media (max-width: ${MOBILE_BREAKPOINT_PX}px) {
    .pxi-field { padding: 8px !important; gap: 8px !important; }
    .pxi-field-header { gap: 4px !important; padding-bottom: 8px !important; }
    .pxi-field-logo { width: 26px !important; height: 26px !important; }
    .pxi-field-clubname { font-size: 15px !important; }
    .pxi-field-opp-logo { width: 13px !important; height: 13px !important; }
    .pxi-field-opp-name { font-size: 10px !important; }
    /* Speler-kaartjes (zie PitchSlot.jsx) — kleinere tekst/padding zodat de formatie leesbaar blijft
       ondanks minder schermbreedte. De shirt-breedte zelf staat hier bewust NIET meer als CSS-override:
       die is nu per render adaptief berekend (zie shirtWidthPx/computeAdaptiveShirtWidth in
       cardLayout.js, afhankelijk van het werkelijke aantal rijen in DEZE opstelling, niet enkel het
       viewport) en komt als expliciete inline-stijl op elke <PitchSlot> terecht — een CSS !important-regel
       zou die per-render waarde altijd overschrijven, ongeacht specificiteit. */
    .pxi-card--filled { gap: 3px !important; }
    .pxi-card-name { font-size: 9px !important; }
    .pxi-card-price { font-size: 7px !important; }
    .pxi-card--empty { min-width: 44px !important; padding: 5px 6px !important; }
  }
`;

const PitchField = forwardRef(function PitchField({
  club, opponent, slots, activeSlotIndex,
  onSlotClick, onRemove, onCycleSafety, onDragStart, onSlotDrop,
  // Puur-visuele weergave voor de publieke Predicted Lineups-tab (zie PredictedLineupsTab.jsx) — zie
  // PitchSlot.jsx voor wat dit per kaartje uitschakelt. Hier laat het bovendien de sleep-naar-veld-
  // afhandeling van de container zelf weg. Standaard false: de privé Predicted XI Builder (die deze
  // prop nooit meegeeft) is hierdoor op geen enkele manier veranderd.
  readOnly = false,
  // Doorgegeven aan elke PitchSlot; enkel de publieke tab geeft deze mee. Zie PitchSlot.jsx.
  onViewPlayer,
  viewPlayerLabel,
  // Idem voor de clubnaam in de veldkop; enkel de publieke tab geeft deze mee.
  onViewClub,
  viewClubLabel,
  // Optioneel badge-label (bv. "GW4") naast de formatie-pil — enkel voor de publieke Predicted
  // Lineups-tab, die dit meegeeft zodat een screenshot van het veld (die buiten de site rondgaat op
  // X, los van elke pagina-context) zijn eigen speeldag meedraagt. null = niets extra tonen; de privé
  // Predicted XI Builder geeft dit nooit mee en is dus op geen enkele manier veranderd.
  gwLabel = null,
  // Weergave op de publieke site (Verwachte XI's): variant="site" + siteTheme (stijlwaarden uit
  // SITE_PITCH_THEME in tabs/PredictedLineupsTab.jsx). Vlak veld, geen eigen kop (de tab toont die
  // zelf), en de klasse pxi-field--site voor het naamlabel. Zonder variant blijft alles exact zoals
  // voorheen: de privé-builder en de PNG-export geven deze props nooit mee.
  variant = 'default',
  siteTheme = null,
  // Optioneel, enkel de publieke tab (spec E1): (naam, clubcode) -> true als die speler in het team
  // van de bezoeker zit. Zonder deze prop krijgt geen enkel kaartje een markering.
  highlightPlayer = null,
  // Optioneel, enkel de publieke tab (spec F3): (naam, clubcode) -> { state: 'starts'|'bench'|'out',
  // label } of null, uit de officiële opstelling. Zonder deze prop verandert er niets.
  officialStatus = null,
  // Optioneel, enkel de publieke tab (BESCHIKBAARHEID_SPEC §5): (naam, clubcode) -> een klein
  // beschikbaarheidsicoon (React-element) of null, onder de naam. Zonder deze prop verandert er niets.
  renderBadge = null,
}, ref) {
  const site = variant === 'site' && siteTheme;
  const pitchSlots = slots.filter(s => s.positionId !== '_unassigned');
  const pitchInnerRef = useRef(null);
  const [pitchWidthPx, setPitchWidthPx] = useState(DEFAULT_PITCH_WIDTH_PX);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT_PX,
  );
  // Extra-smal segment binnen "mobiel" (zie NARROW_BREAKPOINT_PX in theme.js) — enkel betekenisvol als
  // isMobile ook true is, zie computeAdaptiveShirtWidth in cardLayout.js.
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= NARROW_BREAKPOINT_PX,
  );

  // Houdt de werkelijke, gerenderde veldbreedte bij (verandert bij window-resize of bv. het
  // openen/sluiten van het zoekpaneel ernaast) — de botsingsvrije layout hieronder rekent in echte
  // pixels, dus moet altijd de actuele breedte kennen, niet enkel de breedte bij eerste render.
  useLayoutEffect(() => {
    const el = pitchInnerRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width) setPitchWidthPx(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Volgt dezelfde @media (max-width: 640px)-drempel als de CSS hierboven en in PitchSlot.jsx — bepaalt
  // welke kaartmaten cardLayout.js voor zijn botsingsvrije herberekening moet aannemen, zodat de
  // pixel-wiskunde altijd overeenkomt met wat er werkelijk gerenderd wordt.
  useLayoutEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`);
    const handleChange = () => setIsMobile(mql.matches);
    handleChange();
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // Zelfde patroon als hierboven, voor het extra-smalle segment.
  useLayoutEffect(() => {
    const mql = window.matchMedia(`(max-width: ${NARROW_BREAKPOINT_PX}px)`);
    const handleChange = () => setIsNarrow(mql.matches);
    handleChange();
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // Kaartbreedte groeit mee met de naam (zie PitchSlot.jsx), dus de vaste xPercent-coördinaten
  // garanderen geen overlapvrije positie meer — computeCardPositions herberekent de werkelijke
  // pixel-posities per "rij" (zie cardLayout.js), zowel horizontaal (kaarten raken elkaar nooit, vallen
  // nooit over de veldrand) als verticaal (rijen die ongewoon dicht bij een buurlijn liggen — bv. een
  // handmatig verplaatste CAM — schuiven net genoeg uit elkaar), ongeacht naamlengte of schermbreedte.
  const pitchHeightPx = pitchWidthPx / PITCH_ASPECT_RATIO;
  const { positions: cardPositions, shirtWidthPx } = useMemo(
    () => computeCardPositions(pitchSlots, pitchWidthPx, pitchHeightPx, isMobile, isNarrow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots, pitchWidthPx, pitchHeightPx, isMobile, isNarrow],
  );

  // Automatische settle: bereken bij loslaten de dichtstbijzijnde vaste positie (in echte pixels,
  // niet ruwe procenten — het veld is geen vierkant, dus anders zou "dichtstbij" scheef getrokken
  // worden) en wijs de gesleepte speler daaraan toe. Dezelfde toewijzingslogica (incl. wisselen bij een
  // bezette positie) als de klik-positiekiezer — sleep en klik werken dus naast elkaar op hetzelfde pad.
  function handleDrop(e) {
    e.preventDefault();
    const sourceIndex = Number(e.dataTransfer.getData('text/plain'));
    if (Number.isNaN(sourceIndex) || !pitchInnerRef.current) return;
    const rect = pitchInnerRef.current.getBoundingClientRect();
    const dropXPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const dropYPercent = ((e.clientY - rect.top) / rect.height) * 100;

    let nearestId = null;
    let nearestDistance = Infinity;
    for (const [id, preset] of Object.entries(POSITION_PRESETS)) {
      const dx = (preset.xPercent - dropXPercent) * (rect.width / 100);
      const dy = (preset.yPercent - dropYPercent) * (rect.height / 100);
      const distance = dx * dx + dy * dy;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestId = id;
      }
    }
    if (nearestId) onSlotDrop(sourceIndex, nearestId);
  }

  return (
    <>
      {/* Buiten de forwardRef-div (zie hierboven) zodat exportImage.js's html2canvas-capture nooit per
          ongeluk dit <style>-element als onderdeel van de kaart zou behandelen. */}
      <style>{MOBILE_STYLE}</style>
      <div
        ref={ref}
        className={site ? 'pxi-field pxi-field--site' : 'pxi-field'}
        style={site ? siteTheme.field : {
          background: '#2A1440', borderRadius: '18px', padding: '18px',
          display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '560px', width: '100%',
        }}
      >
        {/* Verticaal gecentreerde stack (logo boven naam boven formatie-pil) i.p.v. een naast-elkaar-rij —
            blijft symmetrisch gecentreerd ongeacht logobreedte, met een subtiele scheidingslijn naar het
            veld toe voor een rustiger, "cleaner" export-header. Krimpt mee op mobiel (zie MOBILE_STYLE
            hierboven) — op mobiel neemt deze header anders onevenredig veel ruimte in t.o.v. het veld
            zelf, wat bijdraagt aan een "vol" ogende opstelling. */}
        {!site && (
        <div className="pxi-field-header" style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
          paddingBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}>
          {club && (
            <img
              src={`/club-logos/${club.code}.webp`}
              alt=""
              className="pxi-field-logo"
              style={{
                width: '44px', height: '44px',
                objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.35))',
              }}
              onError={(e) => { e.target.style.display = 'none'; }}
            />
          )}
          {/* De clubnaam opent de clubkaart op de publieke tab. Als knop zonder eigen achtergrond of
              rand, zodat het veld er identiek uitziet — ook op de screenshot die hiervan rondgaat. */}
          {onViewClub && club ? (
            <button
              type="button"
              onClick={() => onViewClub(club.code)}
              aria-label={viewClubLabel?.(club.name)}
              className="pxi-field-clubname"
              style={{
                color: '#FFF', fontWeight: 900, fontSize: '20px', lineHeight: 1.1, textAlign: 'center',
                background: 'none', border: 'none', padding: 0, fontFamily: 'inherit', cursor: 'pointer',
              }}
            >
              {club.name}
            </button>
          ) : (
            <div className="pxi-field-clubname" style={{
              color: '#FFF', fontWeight: 900, fontSize: '20px', lineHeight: 1.1, textAlign: 'center',
            }}>
              {club?.name ?? 'Kies een club'}
            </div>
          )}
          {/* Hier stond een pil met de formatie ("4-3-3"). Bewust weg, uit het veld zelf en dus uit
              álle plekken waar dit veld getoond wordt: de publieke tab, de club- en spelerkaart, en de
              PNG-export. Het cijfer is intern gereedschap — het hoort bij het opstellen, niet bij het
              lezen van een opstelling. Wie kijkt, ziet de linies gewoon op het veld staan.
              In de privé Predicted XI Builder blijft het zichtbaar waar het thuishoort: in de
              formatie-<select> boven het veld (zie PredictedXiBuilder.jsx). */}
          {gwLabel && (
            <div style={{
              color: '#8F79AD', fontWeight: 700, fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase',
            }}>
              {gwLabel}
            </div>
          )}
          {opponent && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: '#A794C2', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>vs</span>
              <img
                src={`/club-logos/${opponent.code}.webp`}
                alt=""
                className="pxi-field-opp-logo"
                style={{ width: '18px', height: '18px', objectFit: 'contain' }}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
              <span className="pxi-field-opp-name" style={{ color: '#C9B8E0', fontSize: '13px', fontWeight: 700 }}>{opponent.name}</span>
            </div>
          )}
        </div>
        )}

        <div
          ref={pitchInnerRef}
          onDragOver={readOnly ? undefined : (e) => e.preventDefault()}
          onDrop={readOnly ? undefined : handleDrop}
          style={site ? { position: 'relative', width: '100%', aspectRatio: PITCH_ASPECT_RATIO, overflow: 'hidden', ...siteTheme.pitch } : {
            position: 'relative', width: '100%', aspectRatio: PITCH_ASPECT_RATIO,
            borderRadius: '14px', overflow: 'hidden', background: PITCH_GRADIENT,
            border: '1px solid rgba(255,255,255,0.15)',
          }}>
          <PitchMarkings theme={site ? siteTheme.markings : null} />
          {pitchSlots.map((slot) => {
            const index = slots.indexOf(slot);
            const position = cardPositions.get(slot);
            return (
              <PitchSlot
                key={index}
                slot={slot}
                index={index}
                leftPx={position?.leftPx}
                widthPx={position?.widthPx}
                topPx={position?.topPx}
                isActiveSearchTarget={activeSlotIndex === index}
                onSlotClick={onSlotClick}
                onRemove={onRemove}
                onCycleSafety={onCycleSafety}
                onDragStart={onDragStart}
                readOnly={readOnly}
                onViewPlayer={onViewPlayer}
                viewPlayerLabel={viewPlayerLabel}
                highlighted={highlightPlayer && slot.playerName ? highlightPlayer(slot.playerName, slot.playerTeamCode || club?.code) : undefined}
                official={officialStatus && slot.playerName ? officialStatus(slot.playerName, slot.playerTeamCode || club?.code) : undefined}
                badge={renderBadge && slot.playerName ? renderBadge(slot.playerName, slot.playerTeamCode || club?.code) : undefined}
                teamCode={club?.code}
                shirtWidthPx={shirtWidthPx}
              />
            );
          })}
        </div>
      </div>
    </>
  );
});

export default PitchField;
