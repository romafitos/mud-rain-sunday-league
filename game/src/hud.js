// hud.js — scoreboard, clock, stamina bars, weather indicator, stats

import { PITCH, COLORS, CANVAS_W } from './config.js';
import { clockText } from './match.js';
import { staminaZone } from './player.js';
import { clubRating } from './data/teams.js';
import { seasonPosition } from './season.js';

export function drawHUD(ctx, S) {
  const m = S.match;
  const cx = CANVAS_W / 2;
  ctx.save();
  ctx.fillStyle = COLORS.board;
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 250, 18, 500, 74, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(m.homeClub.short, cx - 196, 52);
  ctx.fillText(m.awayClub.short, cx + 196, 52);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`${m.score[0]}  :  ${m.score[1]}`, cx, 54);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(clockText(m), cx, 82);
  drawKitSwatch(ctx, m.homeClub, cx - 238, 40);
  drawKitSwatch(ctx, m.awayClub, cx + 238, 40);
  const rain = S.weather.state.toUpperCase();
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = rain === 'STORM' ? '#ff9f1c' : '#cfe3ff';
  ctx.textAlign = 'left';
  ctx.fillText(`☂ ${rain}`, cx + 268, 40);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px system-ui, sans-serif';
  const forecast = S.weather.forecast;
  if (forecast) ctx.fillText(`next: ${forecast.next.toUpperCase()}`, cx + 268, 64);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  if (S.mode === 'season' && S.season) {
    const pos = seasonPosition(S.season);
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(`☂ SUNDAY LEAGUE · MD ${S.season.matchday}/14`, cx - 268, 40);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${pos.position}${pos.position === 1 ? 'st' : pos.position === 2 ? 'nd' : pos.position === 3 ? 'rd' : 'th'} OF 8 · ${pos.points} PTS`, cx - 268, 64);
  } else {
    ctx.fillText(S.mode === 'cup' ? '🏆 VILLAGE CUP' : 'FRIENDLY', cx - 268, 40);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`R${clubRating(m.homeClub)} v R${clubRating(m.awayClub)}`, cx - 268, 64);
  }
  if (S.controlled) drawStaminaBar(ctx, S.controlled, 48, 936, 300);
  drawPossession(ctx, S, cx - 150, 936, 300);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`SHOTS ${m.stats.shots[0]} : ${m.stats.shots[1]}`, CANVAS_W - 48, 950);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`TACKLES ${m.stats.tackles[0]} : ${m.stats.tackles[1]}`, CANVAS_W - 48, 972);
  ctx.restore();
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

function drawKitSwatch(ctx, club, x, y) {
  ctx.save();
  ctx.fillStyle = club.home;
  ctx.fillRect(x - 10, y - 9, 20, 18);
  ctx.strokeStyle = club.trim;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 10, y - 9, 20, 18);
  ctx.restore();
}

function drawStaminaBar(ctx, p, x, y, w) {
  const zone = staminaZone(p);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${p.name.toUpperCase()}  ·  STAMINA ${zone.name}`, x, y - 8);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = zone.color;
  ctx.fillRect(x, y, (w * p.stamina) / 100, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x + w * 0.3, y, 2, 14);
  ctx.fillRect(x + w * 0.6, y, 2, 14);
  ctx.restore();
}

function drawPossession(ctx, S, x, y, w) {
  const m = S.match;
  const total = m.stats.possession[0] + m.stats.possession[1];
  const frac = total > 0 ? m.stats.possession[0] / total : 0.5;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('POSSESSION', x + w / 2, y - 8);
  ctx.fillStyle = m.homeClub.home;
  ctx.fillRect(x, y, w * frac, 14);
  ctx.fillStyle = m.awayClub.home;
  ctx.fillRect(x + w * frac, y, w * (1 - frac), 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${Math.round(frac * 100)}%`, x + w * frac - 24, y + 7);
  ctx.fillText(`${Math.round((1 - frac) * 100)}%`, x + w * frac + 24, y + 7);
  ctx.restore();
}
