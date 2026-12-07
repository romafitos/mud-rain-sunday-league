// goalkeeper.js — keeper AI: line positioning, angle tracking, dive on

import { PITCH, GOAL_H, KEEPER } from './config.js';
import { predictLanding } from './ball.js';
import { clamp } from './physics.js';

export function keeperHome(keeper, ball, attackingRight) {
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const t = clamp((ball.y - cy) / (PITCH.h / 2), -1, 1);
  const lineX = goalX + (attackingRight ? -KEEPER.lineOffset : KEEPER.lineOffset);
  return { x: lineX, y: cy + t * (GOAL_H / 2 - 14) };
}

export function updateKeeper(keeper, ball, dt, rainState, rng) {
  const attackingRight = keeper.team === 0;
  const home = keeperHome(keeper, ball, attackingRight);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const shotIncoming = !ball.owner && ballSpeed > 380
    && ((attackingRight && ball.vx > 0) || (!attackingRight && ball.vx < 0));
  if (keeper.state === 'dive') {
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    return null;
  }
  if (shotIncoming) {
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

