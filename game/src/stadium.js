// stadium.js — terraces with roofs, corner flags in the wind.
import { PITCH } from './config.js';

const L = PITCH.x, R = PITCH.x + PITCH.w, T = PITCH.y, B = PITCH.y + PITCH.h;

function terrace(ctx, x, y, w, h, steps, roofUp) {
  for (let i = 0; i < steps; i++) {
    ctx.fillStyle = i % 2 ? '#4b4a44' : '#5a584f';
    ctx.fillRect(x, y + (h / steps) * i, w, h / steps);
  }
  ctx.fillStyle = '#2a2622';
  const ry = roofUp ? y - 12 : y + h;
  ctx.fillRect(x - 6, ry, w + 12, 12);
  ctx.fillStyle = '#7a3b2a';
  ctx.fillRect(x - 6, roofUp ? ry + 9 : ry, w + 12, 3);
}

export function drawStands(ctx) {
  ctx.save();
  terrace(ctx, L - 20, T - 92, PITCH.w + 40, 74, 4, true);
  terrace(ctx, L - 20, B + 16, PITCH.w + 40, 70, 4, false);
  terrace(ctx, 4, T + 50, 32, PITCH.h - 100, 2, false);
  terrace(ctx, R + 12, T + 50, 32, PITCH.h - 100, 2, false);
  ctx.restore();
}

export function drawCornerFlags(ctx, S) {
  const t = S.fx ? S.fx.t : 0;
  const w = S.weather.state === 'storm' ? 2.2 : S.weather.state === 'dry' ? 0.6 : 1.3;
  ctx.save();
  for (const x of [L, R]) for (const y of [T, B]) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30); ctx.stroke();
    const f = Math.sin(t * 6 * w + x * 0.01) * 4 * w;
    ctx.fillStyle = (x === L) === (y === T) ? '#ffd23f' : '#ff5a36';
    ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + 16, y - 25 + f); ctx.lineTo(x, y - 19); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
