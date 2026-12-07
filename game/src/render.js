// render.js — camera, draw order, trails, particles, screen shake on
// goal. One function draws the whole match; screens.js draws the menus.

import { PITCH, GOAL_H, GOAL_W, COLORS, CANVAS_W, CANVAS_H } from './config.js';
import { drawPitch, drawRuleStrip } from './pitch.js';
import { crowdBob } from './crowd.js';
import { shadowScale } from './ball.js';
import { staminaZone } from './player.js';
import { drawHUD } from './hud.js';

export function drawGame(ctx, S) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // Sky / surrounds: dark village green, a fence line at the top.
  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawFence(ctx);

  // Screen shake on a goal (decays fast).
  ctx.save();
  if (S.shake > 0) {
    ctx.translate((S.rng.next() - 0.5) * S.shake, (S.rng.next() - 0.5) * S.shake);
    S.shake *= 0.88;
    if (S.shake < 0.4) S.shake = 0;
  }

  drawCrowd(ctx, S);
  drawPitch(ctx, S.weather, S.weather.state);
  drawBallTrail(ctx, S.ball);
  drawPlayers(ctx, S);
  drawBall(ctx, S.ball);
  drawRain(ctx, S.weather);
  drawSplashes(ctx, S.weather);
  drawConfetti(ctx, S.crowd);
  ctx.restore();

  drawHUD(ctx, S);
  drawRuleStrip(ctx, 'MUD SLOWS YOU  ·  RAIN SKIDS THE BALL  ·  STAMINA WINS LATE');
  drawBanner(ctx, S);
  drawMessage(ctx, S);
}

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
  // A couple of village rooftops peeking over the fence.
  ctx.fillStyle = '#24361f';
  ctx.beginPath();
  ctx.moveTo(60, 100); ctx.lineTo(110, 62); ctx.lineTo(160, 100); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(860, 100); ctx.lineTo(915, 58); ctx.lineTo(970, 100); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCrowd(ctx, S) {
  const crowd = S.crowd;
  for (const d of crowd.dots) {
    const bob = crowdBob(d, crowd);
    const waving = crowd.waveT > 0 && d.team === crowd.waveTeam;
    ctx.save();
    ctx.fillStyle = d.color;
    ctx.globalAlpha = waving ? 1 : 0.92;
    ctx.beginPath();
    ctx.arc(d.x, d.baseY + bob, d.r + (waving ? 2 : 0), 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#e8c39e';
    ctx.beginPath();
    ctx.arc(d.x, d.baseY + bob - d.r - 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Chant text above the far stand.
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

// One player: shadow, kit disc with number, direction tick, stamina arc
// when tired, tackle slide pose, celebrate arms.
function drawPlayers(ctx, S) {
  const m = S.match;
  const all = [...m.teams[0], ...m.teams[1]];
  for (const p of all) {
    const club = p.team === 0 ? m.homeClub : m.awayClub;
    const isControlled = S.controlled === p;
    ctx.save();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.state === 'tackle') {
      // Sliding: a long low streak in the tackle direction.
      ctx.translate(p.x, p.y);
      ctx.rotate(p.facing);
      ctx.fillStyle = club.home;
      ctx.fillRect(-18, -6, 36, 12);
      ctx.fillStyle = club.trim;
      ctx.fillRect(8, -6, 6, 12);
      ctx.restore();
      continue;
    }
    if (p.state === 'dive') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = club.home;
      ctx.fillRect(-20, -7, 40, 14);
      ctx.restore();
      continue;
    }

    // Body: kit disc with trim ring and shirt number.
    ctx.fillStyle = club.home;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = club.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.stroke();
    // Shorts wedge.
    ctx.fillStyle = club.away;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, p.radius - 3, p.facing + 2.2, p.facing + 4.1);
    ctx.closePath(); ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.facing) * (p.radius - 2), p.y + Math.sin(p.facing) * (p.radius - 2));
    ctx.lineTo(p.x + Math.cos(p.facing) * (p.radius + 6), p.y + Math.sin(p.facing) * (p.radius + 6));
    ctx.stroke();

    // Stamina ring when not fresh: a coloured arc over the player.
    const zone = staminaZone(p);
    if (zone.name !== 'FRESH') {
      ctx.strokeStyle = zone.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 5, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }

    // Controlled player: a bright marker ring + arrow.
    if (isControlled) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.radius - 22);
      ctx.lineTo(p.x - 7, p.y - p.radius - 12);
      ctx.lineTo(p.x + 7, p.y - p.radius - 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawBall(ctx, ball) {
  // Shadow on the grass (shrinks as the ball rises).
  const ss = shadowScale(ball);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 10 * ss, 4 * ss, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = ball.x, by = ball.y - ball.z;
  // Ball: white with a black pentagon patch and a spin marker so it
  // reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, ball.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(bx, by, ball.radius, 0, Math.PI * 2); ctx.stroke();
  // Spin marker: a black wedge rotating with the roll.
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.rolling);
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, ball.radius - 2, -0.5, 0.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.arc(ball.radius - 3, 0, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Wet-ball sheen.
  if (ball.skidding) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, ball.radius + 3, 0.4, 1.6); ctx.stroke();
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
