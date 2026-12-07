// pitchfx.js — the wet pitch on top of the grass: mowing-stripe sheen,

import { PITCH } from './config.js';

const MAX_PRINTS = 160;
const MAX_SPRAY = 140;

export function createPitchFx() {
  return { prints: [], spray: [], drip: [], t: 0, seed: 1 };
}

function hrand(fx) {
  fx.seed = (Math.imul(fx.seed ^ (fx.seed >>> 15), 2246822507) + 0x6d2b79f5) >>> 0;
  return (fx.seed >>> 8) / 16777216;
}

function rainLevel(state) {
  return state === 'storm' ? 1 : state === 'downpour' ? 0.75 : state === 'drizzle' ? 0.35 : 0;
}

export function drawWetSurface(ctx, weather, t = 0) {
  const wet = rainLevel(weather.state);
  const { x, y, w, h } = PITCH;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const rows = 6;
  for (let i = 0; i < rows; i++) {
    if (i % 2) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, y + (h / rows) * i, w, h / rows);
  }
  if (wet > 0) {
    const g = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
    g.addColorStop(0, `rgba(210,230,255,${0.10 * wet})`);
    g.addColorStop(0.45, 'rgba(210,230,255,0)');
    g.addColorStop(0.7, `rgba(210,230,255,${0.07 * wet})`);
    g.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  if (wet > 0) {
    for (const m of weather.mud) {
      const pr = m.r * (0.32 + 0.25 * wet) * (0.6 + m.depth * 0.4);
      const px = m.x + m.r * 0.18, py = m.y + 2;
      const rg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.2, 1, px, py, pr);
      rg.addColorStop(0, 'rgba(190,205,215,0.85)');
      rg.addColorStop(1, 'rgba(95,110,120,0.75)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.5, 0, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
      const ph = (t * 1.3 + (m.x * 0.013 + m.y * 0.007)) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - ph)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(px - pr * 0.3, py, 3 + ph * pr * 0.45, (3 + ph * pr * 0.45) * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      const ph2 = (ph + 0.5) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - ph2)})`;
      ctx.beginPath(); ctx.ellipse(px + pr * 0.35, py + 1, 2 + ph2 * pr * 0.35, (2 + ph2 * pr * 0.35) * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

export function updatePitchFx(fx, S, dt) {
  fx.t += dt;
  const m = S.match;
  const weather = S.weather;
  if (!m || !weather) return;
  const wet = rainLevel(weather.state);
  for (const team of m.teams) {
    for (const p of team) {
      const speed = Math.hypot(p.vx || 0, p.vy || 0);
      const muddy = inMudFx(weather, p.x, p.y);
      if (muddy) p._mudT = Math.min(30, (p._mudT || 0) + dt);
      const stride = Math.floor((p.legPhase || 0) / Math.PI);
      if (muddy && speed > 30 && stride !== p._lastStride) {
        p._lastStride = stride;
        const side = stride % 2 ? 1 : -1;
        const a = Math.atan2(p.vy, p.vx);
        fx.prints.push({
          x: p.x + Math.cos(a + Math.PI / 2) * side * 4,
          y: p.y + 10 + Math.sin(a + Math.PI / 2) * side * 2,
          a, life: 9,
        });
        if (fx.prints.length > MAX_PRINTS) fx.prints.shift();
      }
      const sliding = p.state === 'tackle';
      if ((muddy && speed > 150) || sliding) {
        const n = sliding ? 3 : 1;
        for (let i = 0; i < n; i++) {
          fx.spray.push({
            x: p.x - (p.vx || 0) * 0.02, y: p.y + 8,
            vx: -(p.vx || 0) * 0.25 + (hrand(fx) - 0.5) * 90,
            vy: -60 - hrand(fx) * 110, z: 0,
            r: 1.6 + hrand(fx) * 2.6,
            life: 0.45 + hrand(fx) * 0.35,
            mud: muddy || sliding,
          });
        }
      }
    }
  }
  const b = S.ball;
  const bs = Math.hypot(b.vx || 0, b.vy || 0);
  if (wet > 0 && !b.owner && bs > 180 && (b.z || 0) < 6) {
    fx.spray.push({
      x: b.x, y: b.y + 3,
      vx: -(b.vx || 0) * 0.15 + (hrand(fx) - 0.5) * 50,
      vy: -40 - hrand(fx) * 50, z: 0, r: 1.2 + hrand(fx) * 1.4,
      life: 0.35 + hrand(fx) * 0.2, mud: false,
    });
  }
  if (fx.spray.length > MAX_SPRAY) fx.spray.splice(0, fx.spray.length - MAX_SPRAY);
  for (const s of fx.spray) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt; s.life -= dt;
  }
  fx.spray = fx.spray.filter((s) => s.life > 0);
  for (const pr of fx.prints) pr.life -= dt * (0.4 + wet * 0.8);
  fx.prints = fx.prints.filter((pr) => pr.life > 0);
}

function inMudFx(weather, x, y) {
  for (const m of weather.mud) {
    const dx = (x - m.x) / m.r, dy = (y - m.y) / (m.r * 0.62);
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

export function isMuddy(p) { return (p._mudT || 0) > 1.5; }

export function drawPrints(ctx, fx) {
  if (!fx.prints.length) return;
  ctx.save();
  for (const pr of fx.prints) {
    ctx.globalAlpha = Math.min(1, pr.life / 3) * 0.7;
    ctx.fillStyle = '#3e2914';
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.a);
    ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4.2, 0, 1.6, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawSpray(ctx, fx) {
  if (!fx.spray.length) return;
  ctx.save();
  for (const s of fx.spray) {
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2.2));
    ctx.fillStyle = s.mud ? '#5d3d1e' : 'rgba(220,235,255,0.9)';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function seedShotFx(fx, S, kind) {
  fx.seed = 99;
  const m = S.match;
  const pts = [];
  for (const team of m.teams) for (const p of team) pts.push(p);
  for (const p of pts) {
    for (const mud of S.weather.mud) {
      const dx = p.x - mud.x, dy = p.y - mud.y;
      if (Math.hypot(dx, dy) < mud.r * 1.6) {
        p._mudT = 5;
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * 0.75 + i * 0.22;
          fx.prints.push({ x: mud.x + Math.cos(a) * mud.r * 0.78, y: mud.y + Math.sin(a) * mud.r * 0.45 + (i % 2 ? 3 : -3), a: a + Math.PI / 2, life: 6 });
        }
      }
    }
  }
  if (kind === 'kickoff' || kind === 'goalcam') {
    const b = S.ball;
    for (let i = 0; i < 26; i++) {
      fx.spray.push({ x: b.x - 10 - i * 5 + (hrand(fx) - 0.5) * 8, y: b.y + 2 - hrand(fx) * 14 - i * 0.4,
        vx: 0, vy: 0, r: 1.2 + hrand(fx) * 1.8, life: 0.4 - i * 0.012, mud: false });
    }
  }
}
