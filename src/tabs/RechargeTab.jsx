// De Recharge-gids (/recharge): per positie en prijsklasse de vijf spelers met de beste combinatie van
// vorm, seizoen, programma en speelminuten voor de periode na het volgende Recharge-venster. De
// rekenkant staat in src/rechargeGuide.js (dezelfde score als "Optimaliseer opstelling", nooit als
// getal getoond), de FDR-ratings zijn die van de bezoeker (ook zijn eigen aanpassingen).
import { useMemo, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import PageHeader from '../ui/PageHeader';
import Segmented from '../ui/Segmented';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import PlayerCell from '../ui/PlayerCell';
import { FixtureStrip } from '../components/FixtureStrip';
import { CURRENT_GW, FIXTURES } from '../constants';
import { buildReportIndex } from '../availability';
import { VISIBLE_REPORTS } from '../data/availabilityData';
import { formAverage, formatForm } from '../spelers';
import {
  GUIDE_POSITIONS, TIER_KEYS, buildRechargeGuide, rechargeGuideWindow, tierBounds,
} from '../rechargeGuide';
import './RechargeTab.css';

function tierLabel(t, position, tier) {
  const bounds = tierBounds(position, tier);
  if (!bounds) return '';
  if (tier === 'budget') return t('recharge.tier.upTo', bounds);
  if (tier === 'premium') return t('recharge.tier.from', bounds);
  return t('recharge.tier.between', bounds);
}

function GuideRow({ t, entry, rank, period, ratings, homeAdvantage, inMyTeam, onOpenPlayer }) {
  const { row } = entry;
  const form = formatForm(formAverage(row.weekly?.pts, row.apiGw));
  const fixtures = FIXTURES[row.teamCode]?.slice(period.from - 1, period.to) ?? [];
  return (
    <li className="rg-row">
      <span className="rg-row__rank num" aria-hidden="true">{rank}</span>
      <div className="rg-row__main">
        <PlayerCell
          name={row.fullName || row.name}
          short={row.name}
          byName
          clubCode={row.teamCode}
          price={row.price}
          onClick={onOpenPlayer ? () => onOpenPlayer(row.name, row.teamCode) : undefined}
          buttonLabel={t('recharge.openPlayer', { name: row.name })}
          badges={inMyTeam ? <Badge tone="accent" className="rg-row__mine">{t('recharge.inMyTeam')}</Badge> : null}
        />
        <p className="rg-row__stats">
          <span>{t('recharge.stat.points', { value: row.points ?? 0, games: row.games ?? 0 })}</span>
          {form && <span>{t('recharge.stat.form', { value: form })}</span>}
          <span>{t('recharge.stat.minutes', { value: Math.round((entry.share ?? 0) * 100) })}</span>
        </p>
        <FixtureStrip
          className="rg-row__fixtures"
          teamCode={row.teamCode}
          fixtures={fixtures}
          startGw={period.from}
          ratings={ratings}
          homeAdvantage={homeAdvantage}
          gwLabel={t('fdr.gwLabel')}
          scrollable
        />
      </div>
    </li>
  );
}

export default function RechargeTab({
  t, playerDatabase = [], playerDatabaseLoading = false, ratings, homeAdvantage, reports = VISIBLE_REPORTS,
  onOpenPlayer, isPlayerInMyTeam, onGoToTeamPlanner,
}) {
  const [position, setPosition] = useState('MID');
  const period = useMemo(() => rechargeGuideWindow(CURRENT_GW), []);
  const reportIndex = useMemo(() => buildReportIndex(reports), [reports]);
  const guide = useMemo(() => buildRechargeGuide(playerDatabase, {
    from: period.from, to: period.to, ratings, homeAdvantage, reportsFor: row => reportIndex.forPlayer(row),
  }), [playerDatabase, period, ratings, homeAdvantage, reportIndex]);

  const intro = period.recharge
    ? t('recharge.intro', { gw: period.from, prev: period.from - 1, from: period.from, to: period.to })
    : t('recharge.introNoWindow', { from: period.from, to: period.to });

  return (
    <div className="rg">
      <PageHeader
        title={t('nav.recharge')}
        meta={<span className="num">GW{period.from} → GW{period.to}</span>}
        intro={intro}
        moreLabel={t('recharge.howLabel')}
        more={(
          <ul className="rg-how">
            <li>{t('recharge.how.score')}</li>
            <li>{t('recharge.how.minutes')}</li>
            <li>{t('recharge.how.ratings')}</li>
            <li>{t('recharge.how.availability')}</li>
            <li>{t('recharge.how.noPrediction')}</li>
          </ul>
        )}
      />

      <div className="rg-tools">
        <Segmented
          ariaLabel={t('recharge.positionAria')}
          value={position}
          onChange={setPosition}
          options={GUIDE_POSITIONS.map(pos => ({ value: pos, label: t(`recharge.pos.${pos}`) }))}
        />
        {onGoToTeamPlanner && (
          <Button variant="secondary" size="sm" icon={CalendarRange} onClick={onGoToTeamPlanner}>
            {t('recharge.toPlanner', { gw: period.from })}
          </Button>
        )}
      </div>

      {playerDatabaseLoading && playerDatabase.length === 0 ? (
        <p className="rg-empty" role="status">{t('shared.loading')}</p>
      ) : (
        <div className="rg-tiers">
          {TIER_KEYS.map(tier => {
            const entries = guide[position]?.[tier] ?? [];
            return (
              <section key={tier} className="rg-tier" aria-labelledby={`rg-tier-${tier}`}>
                <h2 id={`rg-tier-${tier}`} className="rg-tier__title">
                  {t(`recharge.tier.${tier}`)}
                  <span className="rg-tier__price num">{tierLabel(t, position, tier)}</span>
                </h2>
                {entries.length > 0 ? (
                  <ol className="rg-rows">
                    {entries.map((entry, i) => (
                      <GuideRow
                        key={`${entry.row.teamCode}|${entry.row.name}`}
                        t={t}
                        entry={entry}
                        rank={i + 1}
                        period={period}
                        ratings={ratings}
                        homeAdvantage={homeAdvantage}
                        inMyTeam={isPlayerInMyTeam?.(entry.row.name, entry.row.teamCode)}
                        onOpenPlayer={onOpenPlayer}
                      />
                    ))}
                  </ol>
                ) : <p className="rg-empty">{t('recharge.none')}</p>}
              </section>
            );
          })}
        </div>
      )}
      <p className="rg-note" role="note">{t('recharge.note')}</p>
    </div>
  );
}
