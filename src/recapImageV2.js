// Nieuwe versie van de speeldagrecap-afbeelding (1200x675), voorstel van december 2026. Zelfde inhoud
// als src/recapImage.js, maar met een grasveld en per speler een clubtruitje (style 'shirts') of een
// spelersfoto met clublogo (style 'faces'). Spelers zonder foto krijgen ook in 'faces' hun truitje.
//
// Vaste huiskleuren (niet de lichte of donkere stand van de site): een gedeelde afbeelding moet er overal
// hetzelfde uitzien. De foto's komen van de fotoserver van Fantasy Pro League, die andere sites toelaat
// (CORS); zonder dat zou de browser de afbeelding niet meer laten downloaden.
import { pitchName } from './recapImage';

export const RECAP_WIDTH = 1200;
export const RECAP_HEIGHT = 675;

const C = {
  bg: '#061B1C', panel: '#09282A', panel2: '#0F3231', line: '#183D3D',
  text1: '#EEF5F2', text2: '#C5D6D2', text3: '#8AA5A0',
  accent: '#33EDD5', ink: '#061B1C', gold: '#F2A33A', danger: '#FF6B6B',
  grassTop: '#0D4A3F', grassBottom: '#08332D',
  font: 'Archivo, system-ui, sans-serif', num: "'Martian Mono', ui-monospace, monospace",
};

function setFont(ctx, weight, size, family, condensed = false) {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('fontStretch' in ctx) ctx.fontStretch = condensed ? 'condensed' : 'normal';
}

function fit(ctx, text, maxWidth) {
  const s0 = String(text ?? '');
  if (ctx.measureText(s0).width <= maxWidth) return s0;
  let s = s0;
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

// Laadt een afbeelding; null bij een fout of na 5 seconden (dan tekenen we zonder).
function loadImage(src, crossOrigin = false) {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 5000);
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.decoding = 'async';
    img.src = src;
  });
}

// Een eigen query-string: de site toont dezelfde foto's al zonder CORS, en een browser die die versie
// uit zijn cache haalt, zou het canvas "besmetten" (niet meer te downloaden).
const photoSrc = (url) => (url ? `${url}${url.includes('?') ? '&' : '?'}recap=1` : null);

async function loadAssets(players, style) {
  const clubs = [...new Set(players.map(p => p.teamCode).filter(Boolean))];
  const [shirts, logos, faces] = await Promise.all([
    Promise.all(clubs.map(code => loadImage(`/club-shirts/${code}.webp`))),
    style === 'faces' ? Promise.all(clubs.map(code => loadImage(`/club-logos/${code}.webp`))) : [],
    style === 'faces' ? Promise.all(players.map(p => loadImage(photoSrc(p.photo), true))) : [],
  ]);
  return {
    shirt: Object.fromEntries(clubs.map((code, i) => [code, shirts[i]])),
    logo: Object.fromEntries(clubs.map((code, i) => [code, logos[i] ?? null])),
    face: new Map(players.map((p, i) => [p.slot, faces[i] ?? null])),
  };
}

function drawContain(ctx, img, x, y, w, h) {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawBackground(ctx) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  // zachte gloed linksboven
  const glow = ctx.createRadialGradient(120, 80, 10, 120, 80, 620);
  glow.addColorStop(0, 'rgba(51, 237, 213, 0.20)');
  glow.addColorStop(1, 'rgba(51, 237, 213, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  // schuine strepen links onderaan
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 500, RECAP_HEIGHT);
  ctx.clip();
  ctx.strokeStyle = 'rgba(51, 237, 213, 0.05)';
  ctx.lineWidth = 14;
  for (let x = -700; x < 600; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, RECAP_HEIGHT);
    ctx.lineTo(x + 420, RECAP_HEIGHT - 420);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPitch(ctx, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  const grass = ctx.createLinearGradient(0, y, 0, y + h);
  grass.addColorStop(0, C.grassTop);
  grass.addColorStop(1, C.grassBottom);
  ctx.fillStyle = grass;
  ctx.fillRect(x, y, w, h);
  // gemaaide banen
  const bands = 10;
  for (let i = 0; i < bands; i += 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fillRect(x, y + (h / bands) * i, w, h / bands);
  }
  // lijnen
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  const m = 16;
  ctx.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m);
  ctx.beginPath();
  ctx.moveTo(x + m, y + h / 2);
  ctx.lineTo(x + w - m, y + h / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(x + w / 2 - 150, y + m, 300, 84);
  ctx.strokeRect(x + w / 2 - 150, y + h - m - 84, 300, 84);
  ctx.strokeRect(x + w / 2 - 64, y + h - m - 32, 128, 32);
  ctx.strokeRect(x + w / 2 - 64, y + m, 128, 32);
  ctx.restore();
}

// Eén speler: truitje of foto (token), daaronder naam en punten.
function drawPlayer(ctx, player, cx, top, width, assets, style, bestSlot) {
  const token = 74;
  const shirt = assets.shirt[player.teamCode];
  const face = style === 'faces' ? assets.face.get(player.slot) : null;
  const isCaptain = player.multiplier > 1;

  if (face) {
    const r = token / 2;
    const cy = top + r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = C.panel2;
    ctx.fill();
    ctx.clip();
    // portret iets groter dan de cirkel, met het hoofd in het midden
    const size = token * 1.18;
    ctx.drawImage(face, cx - size / 2, cy - r - 2, size, size);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = isCaptain ? C.accent : 'rgba(238, 245, 242, 0.35)';
    ctx.stroke();
    const logo = assets.logo[player.teamCode];
    if (logo) {
      const lx = cx - r + 8;
      const ly = cy + r - 10;
      ctx.beginPath();
      ctx.arc(lx, ly, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      drawContain(ctx, logo, lx - 10, ly - 10, 20, 20);
    }
  } else if (shirt && style === 'faces') {
    // geen foto: het truitje in dezelfde cirkel, zodat de rij er gelijk uitziet
    const r = token / 2;
    const cy = top + r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = C.panel2;
    ctx.fill();
    ctx.clip();
    drawContain(ctx, shirt, cx - r * 0.72, cy - r * 0.68, r * 1.44, r * 1.44);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = isCaptain ? C.accent : 'rgba(238, 245, 242, 0.35)';
    ctx.stroke();
  } else if (shirt) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    drawContain(ctx, shirt, cx - token / 2 - 4, top - 4, token + 8, token + 8);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(cx, top + token / 2, token / 2, 0, Math.PI * 2);
    ctx.fillStyle = C.panel2;
    ctx.fill();
  }

  if (isCaptain) {
    const bx = cx + token / 2 - 6;
    const by = top + 8;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fillStyle = C.accent;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    setFont(ctx, 800, 14, C.font);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.fillText(player.multiplier > 2 ? '3×' : 'C', bx, by + 5);
  }

  const plateW = Math.min(122, width - 8);
  const nameY = top + token + 6;
  ctx.fillStyle = 'rgba(6, 27, 28, 0.92)';
  roundRect(ctx, cx - plateW / 2, nameY, plateW, 24, 5);
  ctx.fill();
  setFont(ctx, 600, 15, C.font);
  ctx.fillStyle = C.text1;
  ctx.textAlign = 'center';
  ctx.fillText(fit(ctx, pitchName(player.name), plateW - 10), cx, nameY + 17);

  const pts = player.pts * Math.max(1, player.multiplier);
  const ptsY = nameY + 26;
  const fill = pts < 0 ? C.danger : isCaptain ? C.accent : player.slot === bestSlot ? C.gold : C.text1;
  ctx.fillStyle = fill;
  roundRect(ctx, cx - plateW / 2, ptsY, plateW, 26, 5);
  ctx.fill();
  setFont(ctx, 700, 16, C.num);
  ctx.fillStyle = C.ink;
  ctx.fillText(String(pts), cx, ptsY + 19);
  ctx.textAlign = 'left';
}

function drawTile(ctx, x, y, w, h, label, value) {
  ctx.fillStyle = 'rgba(15, 50, 49, 0.85)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  setFont(ctx, 700, 13, C.font);
  ctx.fillStyle = C.text3;
  ctx.fillText(label.toUpperCase(), x + 16, y + 30);
  setFont(ctx, 700, 26, C.font, true);
  ctx.fillStyle = C.text1;
  ctx.fillText(fit(ctx, value, w - 32), x + 16, y + 64);
}

// Zelfde parameters als drawRecap, plus style: 'shirts' | 'faces'. Async: wacht op de truitjes en foto's.
export async function drawRecapV2(canvas, { recap, labels, official = null, teamName = null, style = 'shirts' }) {
  const assets = await loadAssets(recap.lineup, style);
  canvas.width = RECAP_WIDTH;
  canvas.height = RECAP_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';
  drawBackground(ctx);

  // --- links ---
  const left = 52;
  const colW = 404;
  setFont(ctx, 800, 22, C.font, true);
  ctx.fillStyle = C.text1;
  ctx.fillText('FPL PRO LEAGUE', left, 66);
  const wm = ctx.measureText('FPL PRO LEAGUE').width;
  setFont(ctx, 400, 17, C.font);
  ctx.fillStyle = C.text3;
  ctx.fillText('tools', left + wm + 8, 66);

  // speeldag als label
  setFont(ctx, 800, 18, C.font);
  const gwText = labels.gameweek.toUpperCase();
  const gwW = ctx.measureText(gwText).width + 28;
  ctx.fillStyle = C.accent;
  roundRect(ctx, left, 98, gwW, 34, 17);
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.fillText(gwText, left + 14, 121);

  setFont(ctx, 800, 38, C.font, true);
  ctx.fillStyle = C.text1;
  ctx.fillText(fit(ctx, (teamName || labels.myTeam).toUpperCase(), colW), left, 180);

  const total = official?.points ?? recap.total;
  setFont(ctx, 900, 168, C.font, true);
  ctx.fillStyle = C.accent;
  ctx.shadowColor = 'rgba(51, 237, 213, 0.35)';
  ctx.shadowBlur = 30;
  ctx.fillText(String(total), left - 6, 340);
  ctx.shadowBlur = 0;
  const scoreW = ctx.measureText(String(total)).width;
  setFont(ctx, 700, 24, C.font);
  ctx.fillStyle = C.text2;
  ctx.fillText(labels.points.toUpperCase(), left + scoreW + 8, 340);

  let y = 366;
  const chips = [labels.gwRank, labels.overallRank].filter(Boolean);
  if (chips.length) {
    let cx = left;
    setFont(ctx, 600, 16, C.font);
    for (const text of chips) {
      const w = ctx.measureText(text).width + 24;
      ctx.strokeStyle = 'rgba(51, 237, 213, 0.55)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx, y, w, 30, 15);
      ctx.stroke();
      ctx.fillStyle = C.text1;
      ctx.fillText(text, cx + 12, y + 20);
      cx += w + 10;
    }
    y += 46;
  } else {
    y += 14;
  }

  const tiles = [
    labels.captain && [labels.captainLabel, labels.captain],
    labels.best && [labels.bestLabel, labels.best],
    [labels.benchLabel, labels.bench],
    labels.booster ? [labels.boosterLabel, labels.booster] : recap.transferCost > 0 ? [labels.hitsLabel, `−${recap.transferCost}`] : null,
  ].filter(Boolean).slice(0, 4);
  const gap = 12;
  const tileW = (colW - gap) / 2;
  const tileH = 84;
  tiles.forEach(([label, value], i) => {
    const lastAlone = tiles.length % 2 === 1 && i === tiles.length - 1;
    const tx = left + (i % 2) * (tileW + gap);
    const ty = y + Math.floor(i / 2) * (tileH + gap);
    drawTile(ctx, tx, ty, lastAlone ? colW : tileW, tileH, label, value);
  });

  // --- veld rechts ---
  const px = 500;
  const py = 34;
  const pw = 664;
  const ph = 580;
  drawPitch(ctx, px, py, pw, ph);
  const order = ['FWD', 'MID', 'DEF', 'GK'];
  const rows = order.map(pos => recap.lineup.filter(r => r.position === pos)).filter(r => r.length > 0);
  const rowH = (ph - 24) / rows.length;
  const blockH = 74 + 6 + 24 + 2 + 26;
  rows.forEach((row, ri) => {
    const top = py + 12 + rowH * ri + (rowH - blockH) / 2;
    const slotW = (pw - 24) / row.length;
    row.forEach((player, i) => {
      const cx = px + 12 + slotW * i + slotW / 2;
      drawPlayer(ctx, player, cx, top, slotW, assets, style, recap.best?.slot);
    });
  });

  // --- voet ---
  setFont(ctx, 600, 17, C.font);
  ctx.fillStyle = C.text3;
  ctx.fillText('fplproleague.vercel.app', left, RECAP_HEIGHT - 30);
  ctx.textAlign = 'right';
  ctx.fillText('@fpl_proleague', px + pw, RECAP_HEIGHT - 30);
  ctx.textAlign = 'left';
  return canvas;
}
