// Speeldagrecap in de Team Planner: een afbeelding om te delen (op X, WhatsApp, ...), met de score van
// je planner-team in een gespeelde speeldag. Volg je je team in Klassement ("Mijn team volgen"), dan
// komen de officiële score en rang erbij. De rekenkant: src/recap.js; het tekenen: src/recapImage.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import Sheet from './Sheet';
import Button from '../ui/Button';
import { drawRecap, recapLabels } from '../recapImage';
import { loadMyRankTeam } from '../myRankTeam';
import { loadOfficial } from '../recapOfficial';
import './RecapSheet.css';

const LOCALES = { nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' };

const getStorage = () => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
};

export default function RecapSheet({ t, language = 'nl', recap, latest = false, onClose }) {
  const canvasRef = useRef(null);
  const [imageUrl, setImageUrl] = useState(null);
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
    ? `${recap.captain.name}${recap.viceTookOver ? ` (${t('recap.vice')})` : ''} · ${recap.captainPoints}`
    : null;
  const labels = useMemo(() => recapLabels({ t, recap, official: data, number }), [t, recap, data, number]);

  useEffect(() => {
    if (official.loading) return undefined;
    let alive = true;
    const fontsReady = typeof document !== 'undefined' && document.fonts?.ready ? document.fonts.ready : Promise.resolve();
    setImageUrl(null);
    fontsReady.then(async () => {
      if (!alive || !canvasRef.current) return;
      // Eerst op een los canvas: zo kan een trage foto nooit een nieuwere tekening overschrijven.
      const scratch = document.createElement('canvas');
      await drawRecap(scratch, { recap, labels, official: data, teamName: team?.naam ?? null });
      if (!alive || !canvasRef.current) return;
      canvasRef.current.width = scratch.width;
      canvasRef.current.height = scratch.height;
      canvasRef.current.getContext('2d').drawImage(scratch, 0, 0);
      setImageUrl(canvasRef.current.toDataURL('image/png'));
    });
    return () => { alive = false; };
  }, [official.loading, recap, labels, data, team]);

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
            subs: recap.subs.map(s => `${recap.rows[s.in].name} ↔ ${recap.rows[s.out].name}`).join(', '),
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
