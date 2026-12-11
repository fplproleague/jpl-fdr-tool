// Speeldagrecap in de Team Planner: een afbeelding om te delen (op X, WhatsApp, ...), met de score van
// je planner-team in een gespeelde speeldag. Volg je je team in Klassement ("Mijn team volgen"), dan
// komen de officiële score en rang erbij. De rekenkant: src/recap.js; het tekenen: src/recapImage.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import Sheet from './Sheet';
import Button from '../ui/Button';
import Segmented from '../ui/Segmented';
import { drawRecap, pitchName } from '../recapImage';
import { drawRecapV2 } from '../recapImageV2';
import { findTeamRow, loadMyRankTeam } from '../myRankTeam';
import './RecapSheet.css';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };

const getStorage = () => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
};

async function fetchRankings(params) {
  const response = await fetch(`/api/rankings?${new URLSearchParams(params)}`);
  const body = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(body?.rows)) throw new Error(body?.error || `HTTP ${response.status}`);
  return body;
}

// Officiële score en rang van het gevolgde team: { points, gwRank, overallRank } of null.
// latest = de bekeken speeldag is de laatst gespeelde: enkel dan klopt de algemene rang van nu.
async function loadOfficial(team, gw, latest) {
  const week = await findTeamRow(page => fetchRankings({ type: 'week', weekId: gw, name: team.naam, page }), team.teamId);
  if (!week) return null;
  let overallRank = null;
  if (latest) {
    const general = await findTeamRow(page => fetchRankings({ type: 'general', name: team.naam, page }), team.teamId).catch(() => null);
    overallRank = general?.rank ?? null;
  }
  return { points: week.points, gwRank: week.rank, overallRank };
}

// Ontwerpen om te vergelijken (december 2026): het huidige, en het nieuwe met truitjes of gezichten.
export const RECAP_DESIGNS = ['classic', 'shirts', 'faces'];

export default function RecapSheet({ t, language = 'nl', recap, latest = false, onClose }) {
  const canvasRef = useRef(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [design, setDesign] = useState('shirts');
  const team = useMemo(() => loadMyRankTeam(getStorage()), []);
  const [official, setOfficial] = useState({ loading: !!team, data: null });
  const [canShare, setCanShare] = useState(false);
  const number = useMemo(() => new Intl.NumberFormat(LOCALES[language] ?? 'nl-BE'), [language]);
  const gw = recap.gw;

  useEffect(() => {
    if (!team) return undefined;
    let alive = true;
    loadOfficial(team, gw, latest)
      .then(data => { if (alive) setOfficial({ loading: false, data }); })
      .catch(() => { if (alive) setOfficial({ loading: false, data: null }); });
    return () => { alive = false; };
  }, [team, gw, latest]);

  const data = official.data;
  const captainText = recap.captain
    ? `${pitchName(recap.captain.name)}${recap.viceTookOver ? ` (${t('recap.vice')})` : ''} · ${recap.captainPoints}`
    : null;
  const labels = useMemo(() => ({
    gameweek: t('recap.img.gameweek', { gw }),
    myTeam: t('recap.img.myTeam'),
    points: t('recap.img.points'),
    gwRank: data?.gwRank ? t('recap.img.gwRank', { gw, rank: number.format(data.gwRank) }) : null,
    overallRank: data?.overallRank ? t('recap.img.overallRank', { rank: number.format(data.overallRank) }) : null,
    captainLabel: t('recap.img.captain'),
    captain: captainText,
    bestLabel: t('recap.img.best'),
    best: recap.best ? `${pitchName(recap.best.name)} · ${recap.best.pts}` : null,
    benchLabel: t('recap.img.bench'),
    bench: t('recap.img.benchPoints', { count: recap.benchPoints }),
    hitsLabel: t('recap.img.hits'),
    boosterLabel: t('recap.img.booster'),
    booster: recap.benchBoost ? t('teamPlanner.booster.benchBoost.label')
      : recap.tripleCaptain ? t('teamPlanner.booster.tripleCaptain.label') : null,
  }), [t, gw, data, number, captainText, recap]);

  useEffect(() => {
    if (official.loading) return undefined;
    let alive = true;
    const fontsReady = typeof document !== 'undefined' && document.fonts?.ready ? document.fonts.ready : Promise.resolve();
    setImageUrl(null);
    fontsReady.then(async () => {
      if (!alive || !canvasRef.current) return;
      const options = { recap, labels, official: data, teamName: team?.naam ?? null };
      if (design === 'classic') {
        drawRecap(canvasRef.current, options);
      } else {
        // Eerst op een los canvas: zo kan een trage foto nooit een ander ontwerp overschrijven.
        const scratch = document.createElement('canvas');
        await drawRecapV2(scratch, { ...options, style: design });
        if (!alive || !canvasRef.current) return;
        canvasRef.current.width = scratch.width;
        canvasRef.current.height = scratch.height;
        canvasRef.current.getContext('2d').drawImage(scratch, 0, 0);
      }
      setImageUrl(canvasRef.current.toDataURL('image/png'));
    });
    return () => { alive = false; };
  }, [official.loading, recap, labels, data, team, design]);

  useEffect(() => {
    try {
      const probe = new File([new Blob()], 'x.png', { type: 'image/png' });
      setCanShare(typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [probe] }));
    } catch {
      setCanShare(false);
    }
  }, []);

  const total = data?.points ?? recap.total;
  const shareText = t('recap.shareText', { gw, points: total });
  const fileName = `recap-gw${gw}.png`;

  const share = async () => {
    if (!canvasRef.current) return;
    const blob = await new Promise(resolve => canvasRef.current.toBlob(resolve, 'image/png'));
    if (!blob) return;
    try {
      await navigator.share({ files: [new File([blob], fileName, { type: 'image/png' })], text: shareText });
    } catch {
      // Geannuleerd of niet gelukt: niets te doen, de downloadknop blijft er.
    }
  };

  const differs = data && data.points !== recap.total;

  return (
    <Sheet
      titleId="tp-recap-title"
      title={t('recap.title', { gw })}
      closeLabel={t('infoModal.close')}
      onClose={onClose}
      maxWidth="640px"
      footer={(
        <span className="tp-recap__actions">
          {canShare && <Button variant="primary" size="sm" icon={Share2} onClick={share} disabled={!imageUrl}>{t('recap.share')}</Button>}
          <Button as="a" variant={canShare ? 'secondary' : 'primary'} size="sm" icon={Download} href={imageUrl ?? undefined} download={fileName} aria-disabled={!imageUrl}>
            {t('recap.download')}
          </Button>
        </span>
      )}
    >
      <Segmented
        className="tp-recap__design"
        ariaLabel={t('recap.design.aria')}
        value={design}
        onChange={setDesign}
        size="sm"
        options={RECAP_DESIGNS.map(value => ({ value, label: t(`recap.design.${value}`) }))}
      />
      <canvas ref={canvasRef} className="tp-recap__canvas" aria-hidden="true" />
      {imageUrl ? (
        <img className="tp-recap__img" src={imageUrl} alt={t('recap.alt', { gw, points: total })} />
      ) : (
        <p className="tp-recap__loading" role="status">{t('shared.loading')}</p>
      )}
      <ul className="tp-recap__facts">
        <li>{t('recap.fact.total', { points: recap.total })}{recap.transferCost > 0 ? ` ${t('recap.fact.hits', { cost: recap.transferCost })}` : ''}</li>
        {captainText && <li>{t('recap.fact.captain', { text: captainText })}</li>}
        {recap.subs.length > 0 && (
          <li>{t('recap.fact.subs', {
            subs: recap.subs.map(s => `${pitchName(recap.rows[s.in].name)} ↔ ${pitchName(recap.rows[s.out].name)}`).join(', '),
          })}</li>
        )}
      </ul>
      {differs && <p className="tp-recap__note is-warning">{t('recap.differs', { planner: recap.total, official: data.points, gw })}</p>}
      {!team && <p className="tp-recap__note">{t('recap.followHint')}</p>}
      {team && !official.loading && !data && <p className="tp-recap__note">{t('recap.notFound', { team: team.naam })}</p>}
      {latest && <p className="tp-recap__note">{t('recap.provisional')}</p>}
    </Sheet>
  );
}
