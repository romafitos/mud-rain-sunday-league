// broadcast.js — TV follow-cam (16:10, zoomed on the ball), minimap, live twist chips, pass lanes, depth strip.
import { PITCH, RAIN, MUD, CLUBS_COUNT_HINT, CANVAS_W, CANVAS_H } from './config.js';
import { drawWorld, drawOverlays, drawRain, drawConfetti } from './render.js';
import { clockText } from './match.js';
import { staminaZone } from './player.js';
import { inMud } from './weather.js';
import { CLUBS } from './data/teams.js';
import { seasonPosition } from './season.js';

export const TV = { w: 1280, h: 800, zoom: 2.05 };
const CLAMP = (v, a, b) => (v < a ? a : v > b ? b : v);

export function tvTransform(S) {
  const b = S.ball, z = TV.zoom;
  const vw = TV.w / z, vh = TV.h / z;
  const tx = CLAMP(b.x, vw / 2, CANVAS_W - vw / 2), ty = CLAMP(b.y + 20, 80 + vh / 2, 960 - vh / 2);
  if (!S.tv || S.frozen) S.tv = { x: tx, y: ty };
  S.tv.x += (tx - S.tv.x) * 0.12; S.tv.y += (ty - S.tv.y) * 0.12;
  return { z, ox: TV.w / 2 - S.tv.x * z, oy: TV.h / 2 - S.tv.y * z };
}

export function screenToWorld(S, x, y) {
  const t = S.tvT;
  return t ? { x: (x - t.ox) / t.z, y: (y - t.oy) / t.z } : { x, y };
}

function chip(ctx, x, y, text, col) {
  ctx.font = 'bold 17px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(8,12,8,0.82)';
  ctx.fillRect(x - w / 2, y - 14, w, 26);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y - 14, 4, 26);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 2, y);
}

function passLanes(ctx, S) {
  const own = S.ball.owner;
  if (!own || own.team !== 0) return;
  const foes = S.match.teams[1];
  for (const t of S.match.teams[0]) {
    if (t === own || t.role === 'GK') continue;
    let open = 1;
    for (const f of foes) {
      const dx = t.x - own.x, dy = t.y - own.y, L2 = dx * dx + dy * dy || 1;
      const k = CLAMP(((f.x - own.x) * dx + (f.y - own.y) * dy) / L2, 0, 1);
      const d = Math.hypot(own.x + dx * k - f.x, own.y + dy * k - f.y);
      if (d < 26) open = 0;
    }
    ctx.strokeStyle = open ? 'rgba(126,231,135,0.8)' : 'rgba(255,107,107,0.55)';
    ctx.lineWidth = open ? 3 : 2;
    ctx.setLineDash(open ? [] : [6, 6]);
    ctx.beginPath(); ctx.moveTo(own.x, own.y + 8); ctx.lineTo(t.x, t.y + 8); ctx.stroke();
  }
  ctx.setLineDash([]);
}

function minimap(ctx, S, t) {
  const x = TV.w - 236, y = TV.h - 168, s = 216 / PITCH.w, h = PITCH.h * s;
  ctx.fillStyle = 'rgba(8,12,8,0.78)'; ctx.fillRect(x - 8, y - 8, 232, h + 16);
  ctx.fillStyle = '#2e6b34'; ctx.fillRect(x, y, 216, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
  ctx.strokeRect(x, y, 216, h); ctx.beginPath(); ctx.moveTo(x + 108, y); ctx.lineTo(x + 108, y + h); ctx.stroke();
  const P = (px, py) => [x + (px - PITCH.x) * s, y + (py - PITCH.y) * s];
  for (const team of S.match.teams) for (const p of team) {
    const [a, b] = P(p.x, p.y);
    ctx.fillStyle = (p.team ? S.match.awayClub : S.match.homeClub).home;
    ctx.beginPath(); ctx.arc(a, b, S.controlled === p ? 4.5 : 3.2, 0, 7); ctx.fill();
    if (S.controlled === p) { ctx.strokeStyle = '#ffd23f'; ctx.stroke(); }
  }
  const [bx, by] = P(S.ball.x, S.ball.y);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, 7); ctx.fill();
  const [vx, vy] = P(-t.ox / t.z, -t.oy / t.z);
  ctx.strokeStyle = '#ffd23f'; ctx.strokeRect(vx, vy, TV.w / t.z * s, TV.h / t.z * s);
}

function scoreboard(ctx, S) {
  const m = S.match;
  ctx.fillStyle = 'rgba(10,16,10,0.88)'; ctx.fillRect(24, 20, 540, 58);
  ctx.fillStyle = m.homeClub.home; ctx.fillRect(24, 20, 10, 58);
  ctx.fillStyle = m.awayClub.home; ctx.fillRect(554, 20, 10, 58);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(m.homeClub.short, 84, 49); ctx.fillText(m.awayClub.short, 288, 49);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText(`${m.score[0]} : ${m.score[1]}`, 186, 50);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(clockText(m), 446, 50);
}

function infoCard(ctx, S) {
  const m = S.match, w = S.weather.state;
  let modeLine = S.mode === 'cup' ? 'VILLAGE CUP · KNOCKOUT' : 'SUNDAY FRIENDLY · MATCHDAY';
  if (S.mode === 'season' && S.season) {
    const pos = seasonPosition(S.season);
    const ord = pos.position === 1 ? 'st' : pos.position === 2 ? 'nd' : pos.position === 3 ? 'rd' : 'th';
    modeLine = `SUNDAY LEAGUE · MD ${S.season.matchday}/14 · ${pos.position}${ord} OF 8 · ${pos.points} PTS`;
  }
  const lines = [`GROUND ${CLUBS.indexOf(m.homeClub) + 1}/8 · ${m.homeClub.village.toUpperCase()}`, `☂ ${RAIN[w].label}  →  next ${S.weather.forecast ? S.weather.forecast.next.toUpperCase() : '—'}`, modeLine];
  ctx.save();
  ctx.font = 'bold 17px system-ui, sans-serif';
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const bw = Math.max(360, widest + 28);
  ctx.fillStyle = 'rgba(10,16,10,0.85)'; ctx.fillRect(TV.w - 24 - bw, 20, bw, 84);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(TV.w - 24 - bw, 20, bw, 3);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => { ctx.fillStyle = i === 1 ? '#cfe3ff' : '#fff'; ctx.font = `bold ${i ? 16 : 17}px system-ui, sans-serif`; ctx.fillText(l, TV.w - 10 - bw, 40 + i * 24); });
  ctx.restore();
}

function playerCard(ctx, p) {
  const z = staminaZone(p), x = 24, y = TV.h - 150;
  ctx.fillStyle = 'rgba(10,16,10,0.85)'; ctx.fillRect(x, y, 330, 76);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.fillText(String(p.number), x + 14, y + 38);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillText(p.name.toUpperCase(), x + 62, y + 22);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 62, y + 42, 250, 14);
  ctx.fillStyle = z.color; ctx.fillRect(x + 62, y + 42, 250 * CLAMP(p.stamina / 100, 0, 1), 14);
  ctx.fillStyle = '#dfe8d2'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText(`STAMINA ${Math.round(p.stamina)}% · ${z.name}`, x + 62, y + 66);
}

export function depthStrip(ctx, w, y) {
  ctx.fillStyle = 'rgba(8,12,8,0.9)'; ctx.fillRect(0, y, w, 34);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(CLUBS_COUNT_HINT, w / 2, y + 17);
}

export function drawBroadcast(ctx, S) {
  const cv = ctx.canvas;
  if (cv.width !== TV.w) { cv.width = TV.w; cv.height = TV.h; }
  const t = (S.tvT = tvTransform(S));
  ctx.fillStyle = '#1c2b1a'; ctx.fillRect(0, 0, TV.w, TV.h);
  ctx.save();
  ctx.translate(t.ox, t.oy); ctx.scale(t.z, t.z);
  drawWorld(ctx, S, passLanes);
  ctx.restore();
  ctx.save(); ctx.scale(TV.w / CANVAS_W, TV.h / CANVAS_H); drawRain(ctx, S.weather); drawConfetti(ctx, S.crowd); ctx.restore();
  const sx = (wx) => wx * t.z + t.ox, sy = (wy) => wy * t.z + t.oy;
  const p = S.controlled, m = S.match, rain = RAIN[S.weather.state];
  if (p) {
    const chips = [];
    if (inMud(S.weather, p.x, p.y)) chips.push([`MUD −${Math.round((1 - MUD.playerSlow) * 100)}% SPEED`, '#b07a43']);
    chips.push([`STAMINA ${Math.round(p.stamina)}%`, staminaZone(p).color]);
    chips.forEach((c, i) => chip(ctx, sx(p.x), sy(p.y) - 120 - i * 30, c[0], c[1]));
  }
  const b = S.ball, sp = Math.hypot(b.vx, b.vy);
  if (!b.owner && sp > 150 && S.weather.state !== 'dry') chip(ctx, sx(b.x), sy(b.y) + 40, `RAIN SKID +${Math.round((RAIN.dry.friction / rain.friction - 1) * 100)}% ROLL`, '#4ea8ff');
  if ((m.chain || 0) >= 2) chip(ctx, 130, 104, `PASS CHAIN ×${m.chain}`, '#7ee787');
  scoreboard(ctx, S);
  infoCard(ctx, S);
  if (p) playerCard(ctx, p);
  minimap(ctx, S, t);
  depthStrip(ctx, TV.w, TV.h - 34);
  ctx.save(); ctx.scale(TV.w / CANVAS_W, TV.h / CANVAS_H); drawOverlays(ctx, S); ctx.restore();
}
