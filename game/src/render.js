// render.js — camera, draw order, trails, particles, screen shake on

import { PITCH, GOAL_H, GOAL_W, COLORS, CANVAS_W, CANVAS_H } from './config.js';
import { drawPitch, drawRuleStrip } from './pitch.js';
import { crowdBob } from './crowd.js';
import { shadowScale } from './ball.js';
import { drawHUD } from './hud.js';
import { drawFigure, drawSlide, drawDive } from './figures.js';
import { drawWetSurface, drawPrints, drawSpray, isMuddy } from './pitchfx.js';
import { beginCamera, endCamera, drawCamOverlay } from './camera.js';
import { drawStands, drawCornerFlags } from './stadium.js';
import { drawBenches, officialItems, drawCardBanner } from './officials.js';
import { drawBroadcast } from './broadcast.js';

export function drawGame(ctx, S) {
  if (S.view === 'broadcast' && S.screen !== 'fulltime') return drawBroadcast(ctx, S);
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawFence(ctx);
  ctx.save();
  if (S.shake > 0) {
    ctx.translate((S.rng.next() - 0.5) * S.shake, (S.rng.next() - 0.5) * S.shake);
    S.shake *= 0.88;
    if (S.shake < 0.4) S.shake = 0;
  }
  const cam = S.cam;
  if (cam) beginCamera(ctx, cam);
  drawWorld(ctx, S);
  if (cam) endCamera(ctx);
  drawRain(ctx, S.weather);
  drawConfetti(ctx, S.crowd);
  ctx.restore();
  if (cam) drawCamOverlay(ctx, cam, cam.label || '');
  const goalCamOn = cam && cam.k > 0.5;
  if (!goalCamOn) {
    drawHUD(ctx, S);
    drawRuleStrip(ctx, 'MUD SLOWS YOU  ·  RAIN SKIDS THE BALL  ·  STAMINA WINS LATE');
  }
  drawOverlays(ctx, S);
}

export function drawOverlays(ctx, S) {
  drawBanner(ctx, S);
  drawMessage(ctx, S);
  drawCardBanner(ctx, S.match);
}

export function drawWorld(ctx, S, extra) {
  drawStands(ctx);
  drawCrowd(ctx, S);
  drawBenches(ctx, S);
  drawPitch(ctx, S.weather, S.weather.state);
  drawWetSurface(ctx, S.weather, S.fx ? S.fx.t : 0);
  if (S.fx) drawPrints(ctx, S.fx);
  if (extra) extra(ctx, S);
  drawBallTrail(ctx, S.ball);
  drawCornerFlags(ctx, S);
  drawPlayersAndBall(ctx, S);
  if (S.fx) drawSpray(ctx, S.fx);
  drawSplashes(ctx, S.weather);
}

export { drawRain, drawConfetti };

function drawFence(ctx) {
  ctx.save();
  ctx.strokeStyle = '#3c5a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 118); ctx.lineTo(CANVAS_W, 118);
  ctx.moveTo(0, 906); ctx.lineTo(CANVAS_W, 906);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,90,58,0.6)';
  ctx.lineWidth = 2;
  for (let x = 20; x < CANVAS_W; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, 100); ctx.lineTo(x, 118); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 906); ctx.lineTo(x, 924); ctx.stroke();
  }
  ctx.fillStyle = '#24361f';
  ctx.beginPath();
  ctx.moveTo(60, 100); ctx.lineTo(110, 62); ctx.lineTo(160, 100); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(860, 100); ctx.lineTo(915, 58); ctx.lineTo(970, 100); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCrowd(ctx, S) {
  const crowd = S.crowd;
  const wet = S.weather.state !== 'dry';
  for (const d of crowd.dots) {
    const bob = crowdBob(d, crowd);
    const waving = crowd.waveT > 0 && d.team === crowd.waveTeam;
    ctx.save();
    ctx.fillStyle = d.color;
    ctx.globalAlpha = waving ? 1 : 0.92;
    ctx.beginPath();
    ctx.arc(d.x, d.baseY + bob, d.r + (waving ? 2 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c39e';
    ctx.beginPath();
    ctx.arc(d.x, d.baseY + bob - d.r - 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (wet && (d.phase * 10 | 0) % 9 === 0) {
      ctx.fillStyle = d.team ? '#2f6fb5' : '#c0392b';
      ctx.beginPath(); ctx.arc(d.x, d.baseY + bob - d.r - 7, 11, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
  }
  if (crowd.chant && crowd.chantT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, crowd.chantT);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♪ ' + crowd.chant, CANVAS_W / 2, 148);
    ctx.restore();
  }
}

function drawBallTrail(ctx, ball) {
  if (!ball.owner && ball.trail.length > 2) {
    ctx.save();
    for (let i = 1; i < ball.trail.length; i++) {
      const a = ball.trail[i - 1], b = ball.trail[i];
      ctx.strokeStyle = `rgba(255,255,255,${(i / ball.trail.length) * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - (a.z || 0));
      ctx.lineTo(b.x, b.y - (b.z || 0));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPlayersAndBall(ctx, S) {
  const m = S.match;
  const items = [];
  for (const p of [...m.teams[0], ...m.teams[1]]) items.push({ y: p.y, p });
  items.push({ y: S.ball.y + 2, ball: true });
  for (const o of officialItems(S)) items.push(o);
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.ball) { drawBall(ctx, S.ball); continue; }
    if (it.draw) { it.draw(ctx); continue; }
    const p = it.p;
    const club = p.team === 0 ? m.homeClub : m.awayClub;
    if (p.state === 'tackle') { drawSlide(ctx, p, club); continue; }
    if (p.state === 'dive') { drawDive(ctx, p, club); continue; }
    drawFigure(ctx, p, {
      club,
      gk: p.role === 'GK',
      controlled: S.controlled === p,
      muddy: isMuddy(p),
    });
  }
}

function drawBall(ctx, ball) {
  const ss = shadowScale(ball);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 13 * ss, 5 * ss, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x, by = ball.y - ball.z;
  const R = ball.radius * 1.5;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.clip();
  ctx.translate(bx, by);
  ctx.rotate(ball.rolling || 0);
  ctx.fillStyle = '#1d1d1d';
  for (let i = 0; i < 6; i++) {
    const a0 = i === 0 ? 0 : (i - 1) * (Math.PI * 2 / 5);
    const d = i === 0 ? 0 : R * 0.95;
    const cx = Math.cos(a0) * d, cy = Math.sin(a0) * d;
    const pr = i === 0 ? R * 0.38 : R * 0.32;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const ak = a0 + Math.PI / 2 + k * (Math.PI * 2 / 5);
      const px = cx + Math.cos(ak) * pr, py = cy + Math.sin(ak) * pr;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(bx - R * 0.35, by - R * 0.4, R * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.stroke();
  if (ball.skidding) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, ball.radius * 1.5 + 3, 0.4, 1.6); ctx.stroke();
  }
  ctx.restore();
}

function drawRain(ctx, weather) {
  const drops = weather.rainDrops;
  if (!drops.length) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 220, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 4, d.y + d.len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSplashes(ctx, weather) {
  if (!weather.splash.length) return;
  ctx.save();
  ctx.fillStyle = '#6b4a2b';
  for (const s of weather.splash) {
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawConfetti(ctx, crowd) {
  if (!crowd.confetti.length) return;
  ctx.save();
  for (const c of crowd.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();
}

function drawBanner(ctx, S) {
  const b = S.match.banner;
  if (!b || b.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, b.t);
  ctx.textAlign = 'center';
  const cx = CANVAS_W / 2, cy = 430;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(b.text, cx, cy);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(b.text, cx, cy);
  if (b.sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(b.sub, cx, cy + 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, cx, cy + 44);
  }
  ctx.restore();
}

function drawMessage(ctx, S) {
  const msg = S.match.message;
  if (!msg || msg.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, msg.t);
  ctx.fillStyle = 'rgba(16,26,16,0.85)';
  const w = ctx.measureText(msg.text).width + 36;
  ctx.fillRect(CANVAS_W / 2 - w / 2, 872, w, 34);
  ctx.fillStyle = '#f2f5ea';
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg.text, CANVAS_W / 2, 890);
  ctx.restore();
}
