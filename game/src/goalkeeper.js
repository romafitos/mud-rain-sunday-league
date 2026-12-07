// goalkeeper.js — keeper AI: line positioning, angle tracking, dive on
// shot. The keeper reads the ball, not the shooter: in the wet the ball
// skids, so the reaction is slower and the dive is shorter.

import { PITCH, GOAL_H, KEEPER } from './config.js';
import { predictLanding } from './ball.js';
import { clamp } from './physics.js';

export function keeperHome(keeper, ball, attackingRight) {
  // Stand on the line, shifted toward the ball's angle.
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const t = clamp((ball.y - cy) / (PITCH.h / 2), -1, 1);
  const lineX = goalX + (attackingRight ? -KEEPER.lineOffset : KEEPER.lineOffset);
  return { x: lineX, y: cy + t * (GOAL_H / 2 - 14) };
}

// One fixed step for a keeper. Returns 'save' when the keeper gets a
// hand to a shot, 'concede' when a shot passes them, null otherwise.
export function updateKeeper(keeper, ball, dt, rainState, rng) {
  const attackingRight = keeper.team === 0; // home attacks right
  const home = keeperHome(keeper, ball, attackingRight);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const shotIncoming = !ball.owner && ballSpeed > 380
    && ((attackingRight && ball.vx > 0) || (!attackingRight && ball.vx < 0));

  if (keeper.state === 'dive') {
    // Diving: keep moving on the dive vector, arms out.
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    return null;
  }

  if (shotIncoming) {
    // React after a delay that grows in the wet, then dive at the
    // predicted landing point.
    const reaction = rainState === 'dry' ? KEEPER.reactionDry : KEEPER.reactionWet;
    keeper.reactT = (keeper.reactT || 0) + dt;
    if (keeper.reactT >= reaction) {
      const land = predictLanding(ball, 0.45);
      const tx = clamp(land.x, PITCH.x - 20, PITCH.x + PITCH.w + 20);
      const ty = clamp(land.y, PITCH.y + PITCH.h / 2 - GOAL_H / 2 - 10,
        PITCH.y + PITCH.h / 2 + GOAL_H / 2 + 10);
      const dx = tx - keeper.x, dy = ty - keeper.y;
      const d = Math.hypot(dx, dy) || 1;
      const wet = rainState === 'storm' || rainState === 'downpour';
      const diveSpeed = KEEPER.diveSpeed * (wet ? 0.86 : 1);
      keeper.vx = (dx / d) * diveSpeed;
      keeper.vy = (dy / d) * diveSpeed;
      keeper.state = 'dive';
      keeper.stateT = 0;
      keeper.reactT = 0;
      keeper.diveTarget = { x: tx, y: ty };
    }
    return null;
  }

  keeper.reactT = 0;
  // Shuffle along the line to track the ball's angle.
  const dx = home.x - keeper.x, dy = home.y - keeper.y;
  const d = Math.hypot(dx, dy);
  if (d > 3) {
    const sp = 190;
    keeper.vx = (dx / d) * Math.min(sp, d * 8);
    keeper.vy = (dy / d) * Math.min(sp, d * 8);
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    keeper.facing = attackingRight ? 0 : Math.PI;
  } else {
    keeper.vx *= 0.8; keeper.vy *= 0.8;
  }
  return null;
}

// Did the keeper smother the ball? Call after the ball moves: if the
// loose ball is within the keeper's reach and slow, it is caught.
export function keeperCatch(keeper, ball, rainState) {
  if (ball.owner) return false;
  const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const reach = KEEPER.saveRadius * (keeper.state === 'dive' ? 1.5 : 1);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (d < reach && speed < 620) {
    ball.owner = keeper;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    keeper.saves += 1;
    keeper.state = 'idle'; keeper.stateT = 0;
    return true;
  }
  return false;
}

// Penalty shootout keeper: pick a dive side, commit when the kick starts.
export function penaltyKeeperDive(keeper, rng, difficulty) {
  const side = rng.weighted([[-1, 1], [0, 0.6], [1, 1]]);
  // Better keepers read the run-up: bias toward the true side.
  const read = rng.chance(0.25 + difficulty * 0.3);
  return { side, read };
}
