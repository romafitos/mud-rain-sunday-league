// crowd.js — crowd dots, wave / cheer on goal, chant text, confetti.
// 40+ dots stand around the pitch (criterion 3: a crowd that reacts to
// the ball crossing the line). On a goal they wave, jump and chant.

import { CROWD, PITCH } from './config.js';
import { createRng } from './rng.js';

const CHANTS = [
  'MUD! RAIN! SUNDAY LEAGUE!',
  'THE PITCH IS A SWAMP AND WE LOVE IT!',
  'WHO NEEDS DRY GRASS?',
  'SLIDE! SLIDE! SLIDE!',
  'RAIN WINS AGAIN!',
  'ONE MORE IN THE MUD!',
  'SUNDAY! SUNDAY! SUNDAY!',
  'THE KEEPER SLIPPED!',
];

export function createCrowd(seed) {
  const rng = createRng(seed);
  const dots = [];
  // Two stands: above the pitch and below it, plus the ends.
  const bands = [
    { x0: PITCH.x - 10, x1: PITCH.x + PITCH.w + 10, y0: PITCH.y - 78, y1: PITCH.y - 18, rows: 3 },
    { x0: PITCH.x - 10, x1: PITCH.x + PITCH.w + 10, y0: PITCH.y + PITCH.h + 18, y1: PITCH.y + PITCH.h + 78, rows: 3 },
    { x0: PITCH.x - 34, x1: PITCH.x - 8, y0: PITCH.y + 60, y1: PITCH.y + PITCH.h - 60, rows: 2 },
    { x0: PITCH.x + PITCH.w + 8, x1: PITCH.x + PITCH.w + 34, y0: PITCH.y + 60, y1: PITCH.y + PITCH.h - 60, rows: 2 },
  ];
  const palette = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f1c', '#a78bfa', '#7ee787', '#f472b6'];
  let i = 0;
  for (const b of bands) {
    const n = Math.floor(CROWD.count * (b.rows / 10));
    for (let k = 0; k < n; k++) {
      dots.push({
        x: rng.range(b.x0, b.x1),
        y: rng.range(b.y0, b.y1),
        baseY: 0,
        color: palette[i % palette.length],
        r: rng.range(4, 7),
        phase: rng.range(0, Math.PI * 2),
        jump: 0,
        team: rng.chance(0.5) ? 0 : 1,
      });
      dots[i].baseY = dots[i].y;
      i++;
    }
  }
  // Fill up to the full count along the two main stands.
  while (dots.length < CROWD.count) {
    const below = dots.length % 2 === 0;
    const d = {
      x: rng.range(PITCH.x, PITCH.x + PITCH.w),
      y: below ? rng.range(PITCH.y + PITCH.h + 20, PITCH.y + PITCH.h + 74)
               : rng.range(PITCH.y - 74, PITCH.y - 20),
      baseY: 0,
      color: palette[dots.length % palette.length],
      r: rng.range(4, 7),
      phase: rng.range(0, Math.PI * 2),
      jump: 0,
      team: rng.chance(0.5) ? 0 : 1,
    };
    d.baseY = d.y;
    dots.push(d);
  }
  return {
    dots,
    waveT: 0,            // seconds of wave left
    waveTeam: -1,        // which side's fans are waving
    chant: null,         // current chant text
    chantT: 0,
    chantTimer: 8,
    confetti: [],
    rng,
  };
}

// A goal: the scoring side's fans wave and jump, confetti bursts, a chant.
export function crowdGoal(crowd, team) {
  crowd.waveT = CROWD.waveDuration;
  crowd.waveTeam = team;
  crowd.chant = crowd.rng.pick(CHANTS);
  crowd.chantT = 3.2;
  for (const d of crowd.dots) {
    if (d.team === team) d.jump = crowd.rng.range(0.4, 1);
  }
  // Confetti over the pitch centre.
  const colors = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f1c'];
  for (let i = 0; i < 90; i++) {
    crowd.confetti.push({
      x: crowd.rng.range(PITCH.x + 100, PITCH.x + PITCH.w - 100),
      y: crowd.rng.range(PITCH.y + 40, PITCH.y + 200),
      vx: crowd.rng.range(-70, 70), vy: crowd.rng.range(20, 120),
      rot: crowd.rng.range(0, Math.PI * 2), vr: crowd.rng.range(-6, 6),
      color: colors[i % colors.length],
      life: crowd.rng.range(1.2, 2.4), w: 7, h: 4,
    });
  }
}

export function updateCrowd(crowd, dt) {
  if (crowd.waveT > 0) crowd.waveT -= dt;
  if (crowd.chantT > 0) crowd.chantT -= dt;
  crowd.chantTimer -= dt;
  if (crowd.chantTimer <= 0) {
    crowd.chantTimer = CROWD.chantCooldown + crowd.rng.range(0, 8);
    crowd.chant = crowd.rng.pick(CHANTS);
    crowd.chantT = 2.6;
  }
  for (const d of crowd.dots) {
    d.phase += dt * 2.2;
    if (d.jump > 0) d.jump = Math.max(0, d.jump - dt * 1.4);
  }
  for (const c of crowd.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 60 * dt; c.rot += c.vr * dt; c.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.life > 0);
}

// Vertical bob for a dot: idle sway, bigger jump while waving.
export function crowdBob(d, crowd) {
  const waving = crowd.waveT > 0 && d.team === crowd.waveTeam;
  const idle = Math.sin(d.phase) * 1.6;
  const jump = waving ? -Math.abs(Math.sin(d.phase * 2.4)) * 14 * d.jump - 6 : 0;
  return idle + jump;
}
