// Kerstthema (24 t.e.m. 27 december 2026, zie src/christmas.js): sneeuw, lichtjes onder de topbalk, een
// muts op het logo, de Kerstman die overvliegt en een kersttafereel met pakjes boven de footer. Alles is
// met één knop (het sneeuwvlokje in de topbalk) uit te zetten. Wie op zijn toestel "minder beweging"
// koos, krijgt enkel de stilstaande versiering.
import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Snowflake, X } from 'lucide-react';
import { isChristmasTime, loadChristmasOn, saveChristmasOn } from '../../christmas';
import { startSnow } from './snow';
import { Ball, CandyCane, Gift, Sleigh, Snowman, Tree } from './art';
import './Christmas.css';

export { SantaHat } from './art';

const FIRST_FLIGHT_MS = 5000;
const NEXT_FLIGHT_MS = 150000;
const CAUGHT_NOTICE_MS = 7000;

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}

function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// null = het is geen kerst (alles blijft weg), anders { on, toggle }.
export function useChristmas() {
  const [season] = useState(() => isChristmasTime());
  const [on, setOn] = useState(() => loadChristmasOn(getStorage()));
  const toggle = useCallback(() => {
    saveChristmasOn(getStorage(), !on);
    setOn(!on);
  }, [on]);
  return season ? { on, toggle } : null;
}

// Versiering mag de tools nooit meesleuren: loopt er iets mis, dan verdwijnt enkel de versiering.
export class ChristmasBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? null : this.props.children; }
}

export function ChristmasToggle({ t, christmas }) {
  const label = t(christmas.on ? 'christmas.turnOff' : 'christmas.turnOn');
  return (
    <button type="button" className={`ui-help xmas-toggle${christmas.on ? ' is-on' : ''}`} onClick={christmas.toggle} aria-label={label} title={label}>
      <Snowflake aria-hidden="true" strokeWidth={1.75} />
    </button>
  );
}

export function ChristmasLights() {
  return (
    <div className="xmas-lights" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => <span key={i} className={`xmas-light xmas-light--${i % 4}`} />)}
    </div>
  );
}

// blocked = er staat iets open (rondleiding, spelerskaart): de Kerstman wacht dan met vertrekken.
export function ChristmasSky({ t, gw, blocked }) {
  const canvasRef = useRef(null);
  const snowRef = useRef(null);
  const [still] = useState(prefersReducedMotion);
  const [flying, setFlying] = useState(false);
  const [flights, setFlights] = useState(0);
  const [caught, setCaught] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    if (still) return undefined;
    const snow = startSnow(canvasRef.current);
    snowRef.current = snow;
    return () => { snowRef.current = null; snow.stop(); };
  }, [still]);

  useEffect(() => {
    if (still || blocked || flying || caught) return undefined;
    const timer = setTimeout(() => setFlying(true), flights === 0 ? FIRST_FLIGHT_MS : NEXT_FLIGHT_MS);
    return () => clearTimeout(timer);
  }, [still, blocked, flying, caught, flights]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(false), CAUGHT_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  function catchSanta(e) {
    const box = e.currentTarget.getBoundingClientRect();
    snowRef.current?.drop(box.left + box.width * 0.3, box.top + box.height * 0.7);
    setCaught(true);
    setNotice(true);
  }

  if (still) return null;
  return (
    <>
      <canvas ref={canvasRef} className="xmas-snow" aria-hidden="true" />
      {flying && (
        <div className="xmas-sky">
          <div
            className="xmas-flight"
            onAnimationEnd={(e) => {
              if (e.target !== e.currentTarget) return;
              setFlying(false);
              setFlights(n => n + 1);
            }}
          >
            <button type="button" tabIndex={-1} className="xmas-santa" onClick={catchSanta} aria-label={t('christmas.santaAria')}>
              <Sleigh />
            </button>
          </div>
        </div>
      )}
      {notice && (
        <div role="status" className="ui-toast">
          <p className="ui-toast__text"><strong>{t('christmas.caughtTitle')}</strong> {t('christmas.caught', { gw })}</p>
          <button type="button" onClick={() => setNotice(false)} aria-label={t('undo.closeAria')} className="ui-toast__close">
            <X aria-hidden="true" strokeWidth={2} />
          </button>
        </div>
      )}
    </>
  );
}

const GIFTS = [
  { color: '#E5483A', ribbon: '#EEF5F2' },
  { color: '#33EDD5', ribbon: '#E5483A' },
  { color: '#E8C547', ribbon: '#C2402C' },
];

export function ChristmasScene({ t }) {
  const [opened, setOpened] = useState([]);
  const [message, setMessage] = useState('christmas.greeting');
  const [party, setParty] = useState(false);
  const [kicks, setKicks] = useState(0);
  const all = opened.length === GIFTS.length;

  function openGift(i) {
    setOpened(prev => (prev.includes(i) ? prev : [...prev, i]));
    setMessage(`christmas.gift${i + 1}`);
  }

  return (
    <section className="xmas-scene" aria-label={t('christmas.sceneAria')}>
      <p className="xmas-scene__text" role="status">
        {t(message)}
        {all && <strong> {t('christmas.hattrick')}</strong>}
      </p>
      <div className="xmas-scene__row">
        <span className="xmas-cane"><CandyCane /></span>
        <button type="button" className={`xmas-item xmas-tree${party || all ? ' is-party' : ''}`} onClick={() => setParty(p => !p)} aria-pressed={party} aria-label={t('christmas.treeAria')}>
          <Tree />
        </button>
        {GIFTS.map((g, i) => (
          <button
            key={g.color}
            type="button"
            className={`xmas-item xmas-gift${opened.includes(i) ? ' is-open' : ''}`}
            onClick={() => openGift(i)}
            aria-label={t('christmas.giftAria', { n: i + 1 })}
          >
            <Gift {...g} />
          </button>
        ))}
        <span className="xmas-snowman"><Snowman /></span>
        <button type="button" className="xmas-item xmas-ball" onClick={() => setKicks(k => k + 1)} aria-label={t('christmas.ballAria')}>
          <span key={kicks} className={kicks > 0 ? 'is-kicked' : undefined}><Ball /></span>
        </button>
      </div>
    </section>
  );
}
