// Sneeuw op een canvas over de pagina. Vlokjes wijken uit voor de muis, spatten open als je erop tikt en
// schuiven licht mee met het scrollen. drop() laat pakjes vallen (de slee van de Kerstman).
import { flakeCount } from '../../christmas';

const TAU = Math.PI * 2;
const GIFT_COLORS = [['#FF5A47', '#EEF5F2'], ['#33EDD5', '#FF5A47'], ['#E8C547', '#1F7A4D'], ['#3FD68F', '#EEF5F2']];
const WIND_RADIUS = 90;
const POP_RADIUS = 26;
const rand = (min, max) => min + Math.random() * (max - min);

function newFlake(width, height, anywhere) {
  const depth = Math.random(); // 0 = ver weg (klein, traag, vaag), 1 = dichtbij
  return {
    x: rand(0, width), y: anywhere ? rand(0, height) : -10, vx: 0, vy: 0,
    r: 0.9 + depth * 1.9, speed: 16 + depth * 26, alpha: 0.22 + depth * 0.42,
    phase: rand(0, TAU), sway: rand(6, 16), crystal: depth > 0.82, angle: rand(0, TAU),
  };
}

function drawCrystal(ctx, f) {
  const size = f.r * 2.4;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    ctx.moveTo(0, 0); ctx.lineTo(0, -size);
    ctx.moveTo(-size * 0.28, -size * 0.85); ctx.lineTo(0, -size * 0.55); ctx.lineTo(size * 0.28, -size * 0.85);
    ctx.rotate(TAU / 6);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGift(ctx, g) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle);
  ctx.fillStyle = g.colors[0];
  ctx.fillRect(-7, -6, 14, 12);
  ctx.fillStyle = g.colors[1];
  ctx.fillRect(-1.5, -6, 3, 12);
  ctx.fillRect(-4, -9, 8, 3);
  ctx.restore();
}

export function startSnow(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { drop() {}, stop() {} };
  let width = 0;
  let height = 0;
  let flakes = [];
  let bits = [];
  let gifts = [];
  let frame = 0;
  let last = 0;
  let scrollY = window.scrollY;
  const pointer = { x: -999, y: -999 };

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = flakeCount(width, height);
    flakes = flakes.slice(0, count);
    while (flakes.length < count) flakes.push(newFlake(width, height, true));
  }

  function step(dt, time) {
    const scrolled = window.scrollY - scrollY;
    scrollY = window.scrollY;
    const damp = Math.exp(-2.2 * dt);
    for (const f of flakes) {
      const dx = f.x - pointer.x;
      const dy = f.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < WIND_RADIUS && dist > 0) {
        const push = (1 - dist / WIND_RADIUS) * 260 * dt;
        f.vx += (dx / dist) * push;
        f.vy += (dy / dist) * push;
      }
      f.vx *= damp;
      f.vy *= damp;
      f.x += (f.vx + Math.sin(time / 1400 + f.phase) * f.sway) * dt;
      f.y += (f.vy + f.speed) * dt - scrolled * 0.12 * f.alpha;
      f.angle += dt * 0.3;
      if (f.y > height + 10) Object.assign(f, newFlake(width, height, false));
      else if (f.y < -14) f.y = height + 8;
      if (f.x > width + 10) f.x = -8;
      else if (f.x < -10) f.x = width + 8;
    }
    for (const b of bits) { b.life -= dt * 1.8; b.vy += 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    bits = bits.filter(b => b.life > 0);
    for (const g of gifts) { g.vy = Math.min(g.vy + 220 * dt, 240); g.x += g.vx * dt; g.y += g.vy * dt; g.angle += g.spin * dt; }
    gifts = gifts.filter(g => g.y < height + 20);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha;
      if (f.crystal) drawCrystal(ctx, f);
      else { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); }
    }
    for (const b of bits) {
      ctx.globalAlpha = Math.max(0, b.life) * 0.9;
      ctx.beginPath(); ctx.arc(b.x, b.y, 1.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    gifts.forEach(g => drawGift(ctx, g));
  }

  function loop(time) {
    // Na een pauze (tabblad op de achtergrond) geen grote sprong.
    const dt = Math.min((time - last) / 1000, 0.05);
    last = time;
    step(dt, time);
    draw();
    frame = requestAnimationFrame(loop);
  }

  function onMove(e) { pointer.x = e.clientX; pointer.y = e.clientY; }
  function onLeave() { pointer.x = -999; pointer.y = -999; }
  // Na een tik blijft er op een gsm geen "muis" achter die de vlokjes wegduwt.
  function onUp(e) { if (e.pointerType !== 'mouse') onLeave(); }
  function onDown(e) {
    for (const f of flakes) {
      if (Math.hypot(f.x - e.clientX, f.y - e.clientY) > POP_RADIUS) continue;
      for (let i = 0; i < 7; i += 1) {
        const a = rand(0, TAU);
        const v = rand(30, 90);
        bits.push({ x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 1 });
      }
      Object.assign(f, newFlake(width, height, false));
    }
  }

  const passive = { passive: true };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, passive);
  window.addEventListener('pointerdown', onDown, passive);
  window.addEventListener('pointerup', onUp, passive);
  window.addEventListener('pointercancel', onLeave, passive);
  document.documentElement.addEventListener('pointerleave', onLeave);
  frame = requestAnimationFrame((time) => { last = time; loop(time); });

  return {
    drop(x, y, count = 9) {
      for (let i = 0; i < count; i += 1) {
        gifts.push({
          x: x + rand(-20, 20), y: y + rand(-4, 14), vx: rand(-90, 90), vy: rand(-110, 10),
          angle: rand(-0.5, 0.5), spin: rand(-2.5, 2.5), colors: GIFT_COLORS[i % GIFT_COLORS.length],
        });
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onLeave);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    },
  };
}
