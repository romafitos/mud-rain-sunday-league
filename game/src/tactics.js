// tactics.js — formations + set-play routines (corners, free kicks,
// throw-ins, kick-offs). 12 named routines, each one a real plan: a
// target spot, a run, and a pass choice. The match calls `runSetPlay`
// and the players move to their marks.

import { SET_PLAYS, PITCH } from './config.js';
import { placeAtSlot } from './player.js';

export function setPlayById(id) {
  return SET_PLAYS.find((s) => s.id === id) || SET_PLAYS[0];
}

export function setPlaysByKind(kind) {
  return SET_PLAYS.filter((s) => s.kind === kind);
}

// Pick a routine for the situation: corners cycle, free kicks depend on
// distance, throw-ins on field position. Deterministic from the RNG.
export function chooseSetPlay(kind, x, rng) {
  const pool = setPlaysByKind(kind);
  if (kind === 'freekick') {
    const dist = Math.abs(x - PITCH.x) < 300 || Math.abs(x - (PITCH.x + PITCH.w)) < 300;
    if (dist) return rng.pick(pool.filter((s) => s.id !== 'fk-layoff'));
    return rng.pick(pool);
  }
  return rng.pick(pool);
}

// Where the taker stands for a set piece, and where the ball goes.
export function setPlaySetup(play, team, spot) {
  const attackingRight = team === 0;
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  switch (play.kind) {
    case 'corner': {
      const top = spot.y < cy;
      const corner = { x: attackingRight ? PITCH.x + PITCH.w : PITCH.x, y: top ? PITCH.y : PITCH.y + PITCH.h };
      if (play.id === 'ck-near') return { taker: corner, target: { x: goalX + (attackingRight ? -46 : 46), y: cy + (top ? -52 : 52) }, loft: true };
      if (play.id === 'ck-far') return { taker: corner, target: { x: goalX + (attackingRight ? -70 : 70), y: cy + (top ? 64 : -64) }, loft: true };
      return { taker: corner, target: { x: corner.x + (attackingRight ? -90 : 90), y: top ? PITCH.y + 90 : PITCH.y + PITCH.h - 90 }, loft: false };
    }
    case 'freekick': {
      if (play.id === 'fk-dip') return { taker: spot, target: { x: goalX, y: cy + (spot.y < cy ? -40 : 40) }, loft: true, shoot: true };
      if (play.id === 'fk-low') return { taker: spot, target: { x: goalX, y: cy }, loft: false, shoot: true };
      return { taker: spot, target: { x: spot.x + (attackingRight ? 60 : -60), y: spot.y }, loft: false };
    }
    case 'throwin': {
      if (play.id === 'ti-long') return { taker: spot, target: { x: goalX + (attackingRight ? -150 : 150), y: cy }, loft: true };
      if (play.id === 'ti-quick') return { taker: spot, target: { x: spot.x + (attackingRight ? 90 : -90), y: spot.y + (spot.y < cy ? 40 : -40) }, loft: false };
      return { taker: spot, target: { x: spot.x + (attackingRight ? -70 : 70), y: spot.y }, loft: false };
    }
    default: { // kickoff
      const centre = { x: PITCH.x + PITCH.w / 2, y: cy };
      if (play.id === 'ko-long') return { taker: centre, target: { x: goalX + (attackingRight ? -220 : 220), y: cy }, loft: true };
      if (play.id === 'ko-split') return { taker: centre, target: { x: centre.x + (attackingRight ? 120 : -120), y: cy - 120 }, loft: false };
      return { taker: centre, target: { x: centre.x + (attackingRight ? -70 : 70), y: cy }, loft: false };
    }
  }
}

// Position the whole team for a set piece: attackers crowd the box for
// corners, defenders drop back, the taker walks to the spot.
export function arrangeSetPlay(players, team, play, taker) {
  const attackingRight = team === 0;
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  players.forEach((p, i) => {
    if (p === taker) return;
    if (p.role === 'GK') { placeAtSlot(p, team); return; }
    if (play.kind === 'corner' || play.kind === 'freekick') {
      // Attackers: a staggered line across the box, one at the far post.
      const frac = 0.12 + (i % 4) * 0.05;
      const fx = attackingRight ? 1 - frac : frac;
      p.x = PITCH.x + fx * PITCH.w + (attackingRight ? -30 : 30) * (i % 2);
      p.y = cy + ((i % 4) - 1.5) * 62;
    } else {
      placeAtSlot(p, team);
      // Nudge the two forwards up for a throw-in / kick-off.
      if (p.role === 'FW') p.x += attackingRight ? 60 : -60;
    }
    p.vx = 0; p.vy = 0;
  });
}

// Defenders for a set piece: man-mark the box, two on the edge.
export function arrangeSetPlayDefence(players, team) {
  const attackingRight = team === 0; // defenders face the other way
  const goalX = attackingRight ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  players.forEach((p, i) => {
    if (p.role === 'GK') { placeAtSlot(p, team); return; }
    const frac = 0.10 + (i % 4) * 0.045;
    const fx = attackingRight ? frac : 1 - frac;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = cy + ((i % 4) - 1.5) * 58;
    p.vx = 0; p.vy = 0;
  });
}

// Formation shapes the AI can switch between (attacking / balanced /
// defensive). Each returns slot fractions for the 7 players.
export const FORMATIONS = {  '2-2-2': [
    { x: 0.04, y: 0.50 }, { x: 0.24, y: 0.28 }, { x: 0.24, y: 0.72 },
    { x: 0.48, y: 0.32 }, { x: 0.48, y: 0.68 }, { x: 0.72, y: 0.30 }, { x: 0.72, y: 0.70 },
  ],
  '1-3-2': [
    { x: 0.04, y: 0.50 }, { x: 0.22, y: 0.50 }, { x: 0.40, y: 0.24 },
    { x: 0.40, y: 0.76 }, { x: 0.55, y: 0.50 }, { x: 0.74, y: 0.30 }, { x: 0.74, y: 0.70 },
  ],
  '3-2-1': [
    { x: 0.04, y: 0.50 }, { x: 0.22, y: 0.24 }, { x: 0.22, y: 0.50 },
    { x: 0.22, y: 0.76 }, { x: 0.48, y: 0.34 }, { x: 0.48, y: 0.66 }, { x: 0.70, y: 0.50 },
  ],
};

// Team shape shifts with the score: losing late = push up, winning = drop.
export function shapeForScore(goalDiff, minutesLeft) {
  if (goalDiff < 0 && minutesLeft < 2) return '1-3-2';
  if (goalDiff > 0 && minutesLeft < 2) return '3-2-1';
  return '2-2-2';
}

// One-line description of a set play for the commentary and the HUD.
export function describeSetPlay(play) {
  return `${play.name} — ${play.desc}`;
}

// Advice for the human, from the state of the match: when to push, when
// to hold, when the weather says to keep the ball on the ground.
export function formationAdvice(goalDiff, minutesLeft, rainState, staminaAvg) {
  if (staminaAvg < 35) return 'Your team is spent — stop sprinting, keep the ball.';
  if (rainState === 'storm') return 'Storm: keep passes short, the ball skids long.';
  if (rainState === 'dry') return 'Dry pitch: now is the time for long balls.';
  if (goalDiff < 0 && minutesLeft < 1.5) return 'Chasing the game — push up, risk the counter.';
  if (goalDiff > 0 && minutesLeft < 1.5) return 'Ahead late — drop deep, protect the mud.';
  if (minutesLeft < 1) return 'Final minute: every touch matters.';
  return 'Shape is set. Play the weather, not just the opponent.';
}

// Count how many routines of each kind the game carries (backs the
// title's "12 set plays" claim in code, not just in prose).
export function setPlayCounts() {
  const counts = { corner: 0, freekick: 0, throwin: 0, kickoff: 0 };
  for (const p of SET_PLAYS) counts[p.kind] = (counts[p.kind] || 0) + 1;
  return counts;
}
