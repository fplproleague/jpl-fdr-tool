// Tekent de speeldagrecap (src/recap.js) als afbeelding van 1200x675 (het formaat dat X groot toont),
// in de kleuren en lettertypes van de site. Enkel in de browser (canvas); geen server nodig.
//
// Links: speeldag, teamnaam, de score groot, (indien bekend) de officiële rang, kapitein, beste speler,
// bank en aftrek. Rechts: de elf (of 15 met Bankzitters) op een veld met hun punten. Onderaan de site.
export const RECAP_WIDTH = 1200;
export const RECAP_HEIGHT = 675;

const FALLBACK = {
  bg: '#061B1C', panel: '#09282A', line: '#183D3D', text1: '#EEF5F2', text2: '#C5D6D2', text3: '#8AA5A0',
  accent: '#33EDD5', accentInk: '#061B1C', danger: '#FF6B6B', font: 'Archivo, system-ui, sans-serif',
  num: "'Martian Mono', ui-monospace, monospace",
};

function themeColors() {
  if (typeof document === 'undefined') return FALLBACK;
  const css = getComputedStyle(document.documentElement);
  const v = (name, fb) => css.getPropertyValue(name).trim() || fb;
  return {
    bg: v('--ink-0', FALLBACK.bg), panel: v('--ink-1', FALLBACK.panel), line: v('--line', FALLBACK.line),
    text1: v('--text-1', FALLBACK.text1), text2: v('--text-2', FALLBACK.text2), text3: v('--text-3', FALLBACK.text3),
    accent: v('--accent', FALLBACK.accent), accentInk: v('--accent-ink', FALLBACK.accentInk),
    danger: v('--danger', FALLBACK.danger), font: v('--font-ui', FALLBACK.font), num: v('--font-num', FALLBACK.num),
  };
}

function setFont(ctx, weight, size, family, condensed = false) {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('fontStretch' in ctx) ctx.fontStretch = condensed ? 'condensed' : 'normal';
}

// Kort een tekst in tot hij past, met een beletselteken.
function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Achternaam als korte naam op het veld ("Hans Vanaken" -> "Vanaken"); een korte naam blijft staan.
export function pitchName(name) {
  const parts = String(name ?? '').trim().split(/\s+/);
  return parts.length > 1 && name.length > 12 ? parts.slice(1).join(' ') : String(name ?? '').trim();
}

// recap = gameweekRecap(...); labels = vertaalde teksten; official = { points, gwRank, overallRank } of
// null; teamName = naam van het gevolgde team of null.
export function drawRecap(canvas, { recap, labels, official = null, teamName = null }) {
  const c = themeColors();
  canvas.width = RECAP_WIDTH;
  canvas.height = RECAP_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';

  // Achtergrond
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, 0, RECAP_WIDTH, 6);

  // Woordmerk
  setFont(ctx, 800, 24, c.font, true);
  ctx.fillStyle = c.text1;
  ctx.fillText('FPL PRO LEAGUE', 56, 62);
  const wm = ctx.measureText('FPL PRO LEAGUE').width;
  setFont(ctx, 400, 18, c.font);
  ctx.fillStyle = c.text3;
  ctx.fillText('tools', 56 + wm + 8, 62);

  // Linkerkolom
  const left = 56;
  const colW = 470;
  setFont(ctx, 600, 26, c.font);
  ctx.fillStyle = c.accent;
  ctx.fillText(labels.gameweek, left, 128);
  setFont(ctx, 800, 40, c.font, true);
  ctx.fillStyle = c.text1;
  ctx.fillText(fit(ctx, (teamName || labels.myTeam).toUpperCase(), colW), left, 176);

  const total = official?.points ?? recap.total;
  setFont(ctx, 800, 150, c.font, true);
  ctx.fillStyle = c.accent;
  ctx.fillText(String(total), left - 4, 318);
  const scoreW = ctx.measureText(String(total)).width;
  setFont(ctx, 600, 26, c.font);
  ctx.fillStyle = c.text2;
  ctx.fillText(labels.points, left + scoreW + 12, 318);

  let y = 362;
  if (official?.gwRank || official?.overallRank) {
    setFont(ctx, 500, 22, c.font);
    ctx.fillStyle = c.text2;
    ctx.fillText(fit(ctx, [official.gwRank ? labels.gwRank : null, official.overallRank ? labels.overallRank : null].filter(Boolean).join('   ·   '), colW), left, y);
    y += 44;
  } else {
    y += 8;
  }

  const lines = [
    labels.captain && [labels.captainLabel, labels.captain],
    labels.best && [labels.bestLabel, labels.best],
    [labels.benchLabel, labels.bench],
    recap.transferCost > 0 && [labels.hitsLabel, `−${recap.transferCost}`],
    labels.booster && [labels.boosterLabel, labels.booster],
  ].filter(Boolean);
  for (const [label, value] of lines) {
    setFont(ctx, 600, 16, c.font);
    ctx.fillStyle = c.text3;
    ctx.fillText(label.toUpperCase(), left, y);
    setFont(ctx, 600, 24, c.font);
    ctx.fillStyle = c.text1;
    ctx.fillText(fit(ctx, value, colW - 170), left + 170, y + 2);
    y += 40;
  }

  // Veld rechts
  const px = 580;
  const py = 92;
  const pw = 564;
  const ph = 500;
  ctx.fillStyle = c.panel;
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.fill();
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.stroke();
  // middellijn, middencirkel en strafschopgebied
  ctx.beginPath();
  ctx.moveTo(px, py + ph / 2); ctx.lineTo(px + pw, py + ph / 2);
  ctx.moveTo(px + pw / 2 + 60, py + ph / 2);
  ctx.arc(px + pw / 2, py + ph / 2, 60, 0, Math.PI * 2);
  ctx.rect(px + pw / 2 - 120, py + ph - 70, 240, 70);
  ctx.rect(px + pw / 2 - 120, py, 240, 70);
  ctx.stroke();

  const order = ['FWD', 'MID', 'DEF', 'GK'];
  const rows = order.map(pos => recap.lineup.filter(r => r.position === pos)).filter(r => r.length > 0);
  const rowH = ph / rows.length;
  rows.forEach((row, ri) => {
    const cy = py + rowH * ri + rowH / 2;
    const slotW = pw / row.length;
    row.forEach((player, i) => {
      const cx = px + slotW * i + slotW / 2;
      const chipW = Math.min(118, slotW - 10);
      // naam
      setFont(ctx, 600, 17, c.font);
      const name = fit(ctx, pitchName(player.name), chipW);
      ctx.fillStyle = c.bg;
      roundRect(ctx, cx - chipW / 2, cy - 30, chipW, 28, 4);
      ctx.fill();
      ctx.fillStyle = c.text1;
      ctx.textAlign = 'center';
      ctx.fillText(name, cx, cy - 10);
      // punten
      const isCaptain = player.multiplier > 1;
      const pts = player.pts * Math.max(1, player.multiplier);
      ctx.fillStyle = isCaptain ? c.accent : c.line;
      roundRect(ctx, cx - chipW / 2, cy + 2, chipW, 30, 4);
      ctx.fill();
      setFont(ctx, 700, 18, c.num);
      ctx.fillStyle = isCaptain ? c.accentInk : (pts < 0 ? c.danger : c.text1);
      ctx.fillText(isCaptain ? `${pts} (C)` : String(pts), cx, cy + 24);
      ctx.textAlign = 'left';
    });
  });

  // Voet
  setFont(ctx, 500, 18, c.font);
  ctx.fillStyle = c.text3;
  ctx.fillText('fplproleague.vercel.app', left, RECAP_HEIGHT - 34);
  ctx.textAlign = 'right';
  ctx.fillText('@fpl_proleague', RECAP_WIDTH - 56, RECAP_HEIGHT - 34);
  ctx.textAlign = 'left';
  return canvas;
}
