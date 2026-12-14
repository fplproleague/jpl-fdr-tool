// Tekent de speeldagrecap (src/recap.js) als staande afbeelding van 1080x1350 (4:5: groot op een gsm,
// op X en op Instagram). Ontwerp van december 2026, gekozen op het ontwerpblad (ronde 3, donkere kaartjes):
// - bovenaan: speeldag, teamnaam en kaders met kapitein, bank en (indien bekend) rang; rechts de score;
// - een staand grasveld (keeper onderaan) met per speler een kaartje: clublogo, punten, foto, naam;
// - onderaan de bank, gedimd als ze niet meetelt.
// Enkel in de browser (canvas); geen server nodig.
//
// Vaste huiskleuren (niet de lichte of donkere stand van de site): een gedeelde afbeelding moet er overal
// hetzelfde uitzien. De foto's komen van de fotoserver van Fantasy Pro League, die andere sites toelaat
// (CORS); zonder dat zou de browser de afbeelding niet meer laten downloaden.
export const RECAP_WIDTH = 1080;
export const RECAP_HEIGHT = 1350;

const C = {
  bg: '#061B1C', panel: '#09282A', panel2: '#0F3231', line: '#183D3D',
  text1: '#EEF5F2', text2: '#C5D6D2', text3: '#8AA5A0',
  accent: '#33EDD5', ink: '#061B1C', danger: '#FF6B6B',
  grassA: '#0D4A3F', grassB: '#0B4237',
  font: 'Archivo, system-ui, sans-serif', num: "'Martian Mono', ui-monospace, monospace",
};

const MARGIN = 48;
const PITCH = { x: 40, y: 252, w: 1000, h: 880 };
const CARD = { w: 168, h: 200 };

// De namen komen al kort binnen (de officiële korte naam van Fantasy Pro League, zoals op het veld van
// de planner, bv. "Van Den Kerkhof"): hier wordt er niets meer van afgeknipt. Past een naam niet op
// een kaartje, dan wordt de letter kleiner (fitFont) en pas daarna afgekort met "…".

// De vertaalde teksten voor de afbeelding. t = vertaalfunctie, number = Intl.NumberFormat,
// official = { points, gwRank, overallRank } of null.
export function recapLabels({ t, recap, official = null, number }) {
  const gw = recap.gw;
  const pills = [];
  if (recap.captain) {
    const vice = recap.viceTookOver ? ` (${t('recap.vice')})` : '';
    pills.push([t('recap.img.captain'), `${String(recap.captain.name).trim()}${vice} · ${recap.captainPoints}`]);
  }
  pills.push([t('recap.img.bench'), String(recap.benchPoints)]);
  if (official?.gwRank) pills.push([t('recap.img.gwRank', { gw }), number.format(official.gwRank)]);
  if (official?.overallRank) pills.push([t('recap.img.overallRank'), number.format(official.overallRank)]);
  if (recap.transferCost > 0) pills.push([t('recap.img.hits'), `−${recap.transferCost}`]);
  const booster = recap.benchBoost ? t('teamPlanner.booster.benchBoost.label')
    : recap.tripleCaptain ? t('teamPlanner.booster.tripleCaptain.label') : null;
  return {
    gameweek: t('recap.img.gameweek', { gw }),
    myTeam: t('recap.img.myTeam'),
    points: t('recap.img.points'),
    booster,
    pills,
    bench: recap.benchBoost
      ? t('recap.img.benchCounts', { booster })
      : t('recap.img.benchNotCounted', { count: recap.benchPoints }),
  };
}

function setFont(ctx, weight, size, family, condensed = false) {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('fontStretch' in ctx) ctx.fontStretch = condensed ? 'condensed' : 'normal';
}

function setSpacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

// Kort een tekst in tot hij past, met een beletselteken.
function fit(ctx, text, maxWidth) {
  const s0 = String(text ?? '');
  if (ctx.measureText(s0).width <= maxWidth) return s0;
  let s = s0;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

// Zet het lettertype op de grootste maat (van size tot minSize) waarin de tekst past en geeft de tekst
// terug; past hij zelfs op minSize niet, dan afgekort met "…".
function fitFont(ctx, text, maxWidth, { weight, size, minSize, family }) {
  const s = String(text ?? '').trim();
  for (let px = size; px >= minSize; px--) {
    setFont(ctx, weight, px, family);
    if (ctx.measureText(s).width <= maxWidth) return s;
  }
  return fit(ctx, s, maxWidth);
}

// De basislijn waarop een tekst in het huidige lettertype optisch in het midden van cy staat
// (gemeten op de hoogte van een hoofdletter, zodat labels en waarden op één lijn staan).
function middleBaseline(ctx, cy) {
  const m = ctx.measureText('H');
  const cap = m.actualBoundingBoxAscent || parseFloat(ctx.font.match(/(\d+)px/)?.[1] ?? 16) * 0.7;
  return cy + cap / 2;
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

async function loadAssets(players) {
  const clubs = [...new Set(players.map(p => p.teamCode).filter(Boolean))];
  const [shirts, logos, faces] = await Promise.all([
    Promise.all(clubs.map(code => loadImage(`/club-shirts/${code}.webp`))),
    Promise.all(clubs.map(code => loadImage(`/club-logos/${code}.webp`))),
    Promise.all(players.map(p => loadImage(photoSrc(p.photo), true))),
  ]);
  return {
    shirt: Object.fromEntries(clubs.map((code, i) => [code, shirts[i]])),
    logo: Object.fromEntries(clubs.map((code, i) => [code, logos[i]])),
    face: new Map(players.map((p, i) => [p.slot, faces[i]])),
  };
}

function drawContain(ctx, img, x, y, w, h) {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPitch(ctx, { x, y, w, h }) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 16);
  ctx.clip();
  // gemaaide banen
  for (let i = 0, by = y; by < y + h; i += 1, by += 80) {
    ctx.fillStyle = i % 2 === 0 ? C.grassA : C.grassB;
    ctx.fillRect(x, by, w, 80);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  const m = 16;
  ctx.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m);
  ctx.beginPath();
  ctx.moveTo(x + m, y + h / 2);
  ctx.lineTo(x + w - m, y + h / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(x + w / 2 - 218, y + m, 436, 130);
  ctx.strokeRect(x + w / 2 - 218, y + h - m - 130, 436, 130);
  ctx.strokeRect(x + w / 2 - 98, y + h - m - 50, 196, 50);
  ctx.restore();
}

// Eén kaartje op het veld: clublogo, punten, foto (of truitje), naam.
function drawCard(ctx, player, cx, top, assets) {
  const { w, h } = CARD;
  const x = cx - w / 2;
  const isCaptain = player.multiplier > 1;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = C.panel;
  roundRect(ctx, x, top, w, h, 12);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, top, w, h, 12);
  ctx.clip();
  ctx.fillStyle = C.panel2;
  roundRect(ctx, x + 8, top + 44, w - 16, h - 88, 8);
  ctx.fill();
  const face = assets.face.get(player.slot);
  const shirt = assets.shirt[player.teamCode];
  // de foto staat op de naambalk en steekt boven het fotovak uit
  if (face) ctx.drawImage(face, cx - 68, top + h - 36 - 136, 136, 136);
  else if (shirt) drawContain(ctx, shirt, cx - 49, top + h - 50 - 98, 98, 98);
  ctx.fillStyle = isCaptain ? C.accent : C.ink;
  ctx.fillRect(x, top + h - 36, w, 36);
  ctx.restore();

  ctx.save();
  if (isCaptain) {
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 3;
    roundRect(ctx, x + 1.5, top + 1.5, w - 3, h - 3, 10.5);
  } else {
    ctx.strokeStyle = 'rgba(238, 245, 242, 0.12)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, top + 0.5, w - 1, h - 1, 11.5);
  }
  ctx.stroke();
  ctx.restore();

  const logo = assets.logo[player.teamCode];
  if (logo) {
    // licht rondje erachter: donkere logo's blijven zo zichtbaar op het donkere kaartje
    ctx.beginPath();
    ctx.arc(x + 24, top + 24, 16, 0, Math.PI * 2);
    ctx.fillStyle = C.text1;
    ctx.fill();
    drawContain(ctx, logo, x + 13, top + 13, 22, 22);
  }

  const pts = player.pts * Math.max(1, player.multiplier);
  setFont(ctx, 700, 28, C.num);
  ctx.fillStyle = pts < 0 ? C.danger : isCaptain ? C.accent : C.text1;
  ctx.textAlign = 'right';
  ctx.fillText(String(pts), x + w - 12, middleBaseline(ctx, top + 24));

  // naam, bij de kapitein met een "C" (of "3×") ervoor
  const barMid = top + h - 18;
  const badge = isCaptain ? 22 : 0;
  const badgeGap = isCaptain ? 6 : 0;
  const name = fitFont(ctx, player.name, w - 16 - badge - badgeGap, { weight: 800, size: 17, minSize: 13, family: C.font });
  const nameW = ctx.measureText(name).width;
  const nameFont = ctx.font;
  const start = cx - (badge + badgeGap + nameW) / 2;
  if (isCaptain) {
    ctx.beginPath();
    ctx.arc(start + badge / 2, barMid, badge / 2, 0, Math.PI * 2);
    ctx.fillStyle = C.ink;
    ctx.fill();
    setFont(ctx, 900, player.multiplier > 2 ? 11 : 13, C.font);
    ctx.fillStyle = C.accent;
    ctx.textAlign = 'center';
    ctx.fillText(player.multiplier > 2 ? '3×' : 'C', start + badge / 2, middleBaseline(ctx, barMid));
    ctx.font = nameFont;
  }
  ctx.fillStyle = isCaptain ? C.ink : C.text1;
  ctx.textAlign = 'left';
  ctx.fillText(name, start + badge + badgeGap, middleBaseline(ctx, barMid));
}

// Kader bovenaan: label (klein, in hoofdletters) en waarde op één lijn. Geeft de breedte terug.
function measurePill(ctx, label, value) {
  setFont(ctx, 700, 12, C.font);
  setSpacing(ctx, 1.7);
  const lw = ctx.measureText(label.toUpperCase()).width;
  setSpacing(ctx, 0);
  setFont(ctx, 800, 20, C.font);
  const vw = Math.min(ctx.measureText(value).width, 280);
  return { lw, vw, w: 14 + lw + 10 + vw + 14 };
}

function drawPill(ctx, x, y, label, value, size) {
  const h = 44;
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.75, y + 0.75, size.w - 1.5, h - 1.5, 10);
  ctx.stroke();
  const cy = y + h / 2;
  ctx.textAlign = 'left';
  setFont(ctx, 700, 12, C.font);
  setSpacing(ctx, 1.7);
  ctx.fillStyle = C.text3;
  ctx.fillText(label.toUpperCase(), x + 14, middleBaseline(ctx, cy));
  setSpacing(ctx, 0);
  setFont(ctx, 800, 20, C.font);
  ctx.fillStyle = C.text1;
  ctx.fillText(fit(ctx, value, size.vw), x + 14 + size.lw + 10, middleBaseline(ctx, cy));
}

function drawBench(ctx, rows, assets, label, counts) {
  const y = PITCH.y + PITCH.h + 16;
  setFont(ctx, 700, 13, C.font);
  setSpacing(ctx, 2);
  ctx.fillStyle = C.text3;
  ctx.textAlign = 'left';
  ctx.fillText(label.toUpperCase(), PITCH.x, y + 13);
  setSpacing(ctx, 0);

  const gap = 12;
  const cols = Math.max(4, rows.length);
  const bw = (PITCH.w - gap * (cols - 1)) / cols;
  const bh = 84;
  const top = y + 26;
  rows.forEach((player, i) => {
    const bx = PITCH.x + i * (bw + gap);
    ctx.save();
    ctx.globalAlpha = counts ? 1 : 0.85;
    ctx.fillStyle = C.panel;
    roundRect(ctx, bx, top, bw, bh, 12);
    ctx.fill();
    // fotootje
    ctx.save();
    roundRect(ctx, bx + 10, top + 10, 64, 64, 8);
    ctx.clip();
    ctx.fillStyle = C.panel2;
    ctx.fillRect(bx + 10, top + 10, 64, 64);
    const face = assets.face.get(player.slot);
    const shirt = assets.shirt[player.teamCode];
    if (face) ctx.drawImage(face, bx + 7, top + 10, 70, 70);
    else if (shirt) drawContain(ctx, shirt, bx + 16, top + 16, 52, 52);
    ctx.restore();
    const mid = top + bh / 2;
    setFont(ctx, 700, 18, C.num);
    const pts = String(player.pts);
    const pw = ctx.measureText(pts).width;
    ctx.fillStyle = C.text1;
    ctx.textAlign = 'right';
    ctx.fillText(pts, bx + bw - 14, middleBaseline(ctx, mid));
    const name = fitFont(ctx, player.name, bw - 86 - pw - 24, { weight: 700, size: 18, minSize: 12, family: C.font });
    ctx.textAlign = 'left';
    ctx.fillText(name, bx + 86, middleBaseline(ctx, mid));
    ctx.restore();
  });
}

// recap = gameweekRecap(...); labels = recapLabels(...); official = { points, gwRank, overallRank } of
// null; teamName = naam van het gevolgde team of null. Async: wacht op de foto's, logo's en truitjes.
export async function drawRecap(canvas, { recap, labels, official = null, teamName = null }) {
  const players = [...recap.pitch, ...recap.benchRows];
  const assets = await loadAssets(players);
  canvas.width = RECAP_WIDTH;
  canvas.height = RECAP_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, RECAP_WIDTH, RECAP_HEIGHT);
  const right = RECAP_WIDTH - MARGIN;

  // --- score rechtsboven ---
  const total = String(official?.points ?? recap.total);
  setFont(ctx, 900, 150, C.font, true);
  ctx.fillStyle = C.accent;
  ctx.textAlign = 'right';
  ctx.fillText(total, right, 142);
  const scoreW = ctx.measureText(total).width;
  setFont(ctx, 700, 16, C.font);
  setSpacing(ctx, 3.8);
  ctx.fillStyle = C.text2;
  ctx.fillText(labels.points.toUpperCase(), right + 3.8, 170);
  const pointsW = ctx.measureText(labels.points.toUpperCase()).width;
  setSpacing(ctx, 0);
  const headerRight = right - Math.max(scoreW, pointsW) - 32;

  // --- links: merk, speeldag, teamnaam ---
  ctx.textAlign = 'left';
  setFont(ctx, 900, 22, C.font, true);
  ctx.fillStyle = C.text1;
  ctx.fillText('FPL PRO LEAGUE', MARGIN, 58);
  const wm = ctx.measureText('FPL PRO LEAGUE').width;
  setFont(ctx, 400, 16, C.font);
  ctx.fillStyle = C.text3;
  ctx.fillText('tools', MARGIN + wm + 8, 58);

  setFont(ctx, 400, 17, C.num);
  setSpacing(ctx, 2.4);
  ctx.fillStyle = C.accent;
  const gwLine = labels.booster ? `${labels.gameweek} · ${labels.booster.toUpperCase()}` : labels.gameweek;
  ctx.fillText(fit(ctx, gwLine, headerRight - MARGIN), MARGIN, 98);
  setSpacing(ctx, 0);

  setFont(ctx, 900, 56, C.font, true);
  ctx.fillStyle = C.text1;
  ctx.fillText(fit(ctx, (teamName || labels.myTeam).toUpperCase(), headerRight - MARGIN), MARGIN, 152);

  // --- kaders: kapitein, bank, rang (over de volle breedte, onder de score) ---
  let px = MARGIN;
  for (const [label, value] of labels.pills) {
    const size = measurePill(ctx, label, value);
    if (px + size.w > right) break;
    drawPill(ctx, px, 186, label, value, size);
    px += size.w + 10;
  }

  // --- veld met kaartjes (keeper onderaan) ---
  drawPitch(ctx, PITCH);
  const rows = ['FWD', 'MID', 'DEF', 'GK']
    .map(pos => recap.pitch.filter(r => r.position === pos))
    .filter(r => r.length > 0);
  const rowStep = rows.length > 1 ? (PITCH.h - 32 - CARD.h) / (rows.length - 1) : 0;
  rows.forEach((row, ri) => {
    const top = PITCH.y + 16 + rowStep * ri;
    const step = Math.min(PITCH.w / row.length, 340);
    const startX = PITCH.x + PITCH.w / 2 - (step * row.length) / 2;
    row.forEach((player, i) => drawCard(ctx, player, startX + step * i + step / 2, top, assets));
  });

  // --- bank ---
  drawBench(ctx, recap.benchRows, assets, labels.bench, recap.benchBoost);

  // --- voet ---
  setFont(ctx, 400, 16, C.font);
  ctx.fillStyle = C.text3;
  ctx.textAlign = 'left';
  ctx.fillText('fplproleague.vercel.app', MARGIN, RECAP_HEIGHT - 26);
  ctx.textAlign = 'right';
  ctx.fillText('@fpl_proleague', right, RECAP_HEIGHT - 26);
  ctx.textAlign = 'left';
  return canvas;
}
