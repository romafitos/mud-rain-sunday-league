// officials.js — referee, two assistant referees, benches, coaches.
import { PITCH } from './config.js';
import { drawFigure } from './figures.js';

const CY = PITCH.y + PITCH.h / 2;
const REF_KIT = ['#151515', '#151515', '#151515'];
const AR_KIT = ['#1d1d1d', '#151515', '#ffd400'];
const COACH_KIT = ['#2b2f36', '#2b2f36', '#111'];
export const BENCH = { y: PITCH.y - 44, w: 120, x: [PITCH.x + PITCH.w / 2 - 150, PITCH.x + PITCH.w / 2 + 30] };

function person(name, x, y) {
  return { name, number: 0, x, y, vx: 0, vy: 0, facing: 0, legPhase: 0, state: 'idle', stateT: 0 };
}

export function createOfficials(m) {
  const ref = person('Referee', PITCH.x + PITCH.w / 2 - 60, CY + 70);
  const ar = [person('Assistant 1', PITCH.x + PITCH.w * 0.75, PITCH.y - 14), person('Assistant 2', PITCH.x + PITCH.w * 0.25, PITCH.y + PITCH.h + 14)];
  const benches = [0, 1].map((t) => ({
    team: t,
    subs: [0, 1, 2].map((i) => Object.assign(person('Sub', BENCH.x[t] + 22 + i * 34, BENCH.y - 6), { number: 12 + i, facing: Math.PI / 2 })),
    coach: Object.assign(person('Coach', BENCH.x[t] + BENCH.w / 2, PITCH.y - 10), { facing: t ? Math.PI : 0 }),
  }));
  m.officials = { ref, ar, benches, pose: 'whistle', poseT: 1.2, point: 0, lastPhase: m.phase, card: null };
}

export function refSignal(m, pose, t, point) {
  const o = m.officials;
  if (!o) return;
  o.pose = pose; o.poseT = t; o.point = point || 0;
}

function stepToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  const v = d < 4 ? 0 : Math.min(speed, d * 3);
  p.vx = d ? dx / d * v : 0; p.vy = d ? dy / d * v : 0;
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (v > 20) { p.legPhase += dt * v * 0.055; p.facing = Math.atan2(p.vy, p.vx); }
}

export function updateOfficials(S, dt) {
  const m = S.match, o = m.officials, ball = S.ball;
  if (!o) return;
  if (m.phase !== o.lastPhase) {
    if (m.phase === 'setplay' && m.setPlay) refSignal(m, 'point', 1.4, m.setPlay.spot.x > ball.x ? 1 : -1);
    else if (['kickoff', 'halftime', 'fulltime', 'goal', 'extratime', 'penalties'].includes(m.phase)) refSignal(m, 'whistle', 1.2);
    o.lastPhase = m.phase;
  }
  if (o.poseT > 0) o.poseT -= dt;
  const side = ball.y < CY ? 1 : -1;
  const tx = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, ball.x - 70 * side));
  const ty = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.h - 30, ball.y + 95 * side));
  stepToward(o.ref, tx, ty, 170, dt);
  const half = PITCH.x + PITCH.w / 2;
  stepToward(o.ar[0], Math.max(half, Math.min(PITCH.x + PITCH.w, ball.x)), PITCH.y - 14, 200, dt);
  stepToward(o.ar[1], Math.min(half, Math.max(PITCH.x, ball.x)), PITCH.y + PITCH.h + 14, 200, dt);
  for (const a of o.ar) a.facing = a.facing && Math.abs(a.vx) < 20 ? Math.PI / 2 : a.facing;
}

function coachPose(S, team) {
  const c = S.crowd;
  if (!c || c.waveT <= 0) return '';
  return c.waveTeam === team ? 'cheer' : 'despair';
}

export function drawBenches(ctx, S) {
  const o = S.match.officials;
  if (!o) return;
  for (const b of o.benches) {
    const club = b.team ? S.match.awayClub : S.match.homeClub;
    const x = BENCH.x[b.team], y = BENCH.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 4, y + 10, BENCH.w, 10);
    ctx.fillStyle = '#5b4a36';
    ctx.fillRect(x + 6, y - 4, BENCH.w - 12, 8);
    const cheer = coachPose(S, b.team) === 'cheer';
    for (const s of b.subs) drawFigure(ctx, cheer ? Object.assign({}, s, { y: s.y - 6 }) : s, { club, pose: cheer ? 'cheer' : 'sit' });
    ctx.fillStyle = club.home;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y - 40); ctx.lineTo(x + BENCH.w, y - 40); ctx.lineTo(x + BENCH.w + 8, y - 30); ctx.lineTo(x - 8, y - 30); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(210,230,255,0.25)';
    ctx.fillRect(x - 6, y - 30, 4, 38); ctx.fillRect(x + BENCH.w + 2, y - 30, 4, 38);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(club.short, x + BENCH.w / 2, y - 32);
    const pose = coachPose(S, b.team);
    const c = pose === 'cheer' ? Object.assign({}, b.coach, { y: b.coach.y - 5 * Math.abs(Math.sin((S.crowd.waveT || 0) * 9)) }) : b.coach;
    drawFigure(ctx, c, { club, kit: COACH_KIT, pose });
  }
}

export function officialItems(S) {
  const o = S.match.officials;
  if (!o) return [];
  const refPose = o.card && o.card.t > 0 ? 'card' : o.poseT > 0 ? o.pose : '';
  if (o.ref.vx === 0 && o.poseT > 0) o.ref.facing = o.point < 0 ? Math.PI : 0;
  return [
    { y: o.ref.y, draw: (ctx) => drawFigure(ctx, o.ref, { kit: REF_KIT, pose: refPose }) },
    ...o.ar.map((a) => ({ y: a.y, draw: (ctx) => drawFigure(ctx, a, { kit: AR_KIT, pose: 'flag', scale: 0.85 }) })),
  ];
}

export function drawCardBanner(ctx, m) {
  const c = m.officials && m.officials.card;
  if (!c || c.t <= 0) return;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(362, 160, 300, 34);
  ctx.fillStyle = '#ffd400';
  ctx.fillRect(374, 166, 16, 22);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('YELLOW — ' + c.name, 400, 184);
}
