// physics.js — disc physics: accel, damping, circle-circle collision,

import { BALL } from './config.js';

export function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

export function dampVelocity(body, damp, dt) {
  const f = Math.exp(-damp * dt);
  body.vx *= f;
  body.vy *= f;
}

export function integrate(body, dt) {
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}


export function kick(body, angle, power, spin = 0) {
  body.vx += Math.cos(angle) * power;
  body.vy += Math.sin(angle) * power;
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > BALL.maxSpeed) {
    body.vx *= BALL.maxSpeed / speed;
    body.vy *= BALL.maxSpeed / speed;
  }
  if (body.spin !== undefined) body.spin = clamp((body.spin || 0) + spin, -1, 1);
}

export function applyCurl(ball, dt) {
  if (!ball.spin) return;
  const perp = Math.atan2(ball.vy, ball.vx) + Math.PI / 2;
  const a = BALL.spinCurl * ball.spin;
  ball.vx += Math.cos(perp) * a * dt;
  ball.vy += Math.sin(perp) * a * dt;
}

export function clampToPitch(body, pitch, radius, allowGoals) {
  let hit = null;
  if (body.x < pitch.x + radius) { body.x = pitch.x + radius; hit = 'left'; }
  if (body.x > pitch.x + pitch.w - radius) { body.x = pitch.x + pitch.w - radius; hit = 'right'; }
  if (body.y < pitch.y + radius) { body.y = pitch.y + radius; hit = 'top'; }
  if (body.y > pitch.y + pitch.h - radius) { body.y = pitch.y + pitch.h - radius; hit = 'bottom'; }
  return hit;
}


export function isGoal(ball, pitch, goalH) {
  const cy = pitch.y + pitch.h / 2;
  if (Math.abs(ball.y - cy) >= goalH / 2) return 0;
  if (ball.x <= pitch.x - 6) return -1;
  if (ball.x >= pitch.x + pitch.w + 6) return 1;
  return 0;
}
