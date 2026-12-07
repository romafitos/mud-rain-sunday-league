// physics.js — disc physics: accel, damping, circle-circle collision,
// kick impulse, spin / curl. No rendering here, only numbers.

import { BALL } from './config.js';

export function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Exponential damping: v *= exp(-damp * dt).
export function dampVelocity(body, damp, dt) {
  const f = Math.exp(-damp * dt);
  body.vx *= f;
  body.vy *= f;
}

// Integrate position from velocity.
export function integrate(body, dt) {
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

// Circle-circle collision: push two discs apart and exchange a little
// velocity along the contact normal. Returns true when they overlapped.
export function collideDiscs(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = a.radius + b.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d, ny = dy / d;
  const overlap = min - d;
  const totalMass = (a.mass || 1) + (b.mass || 1);
  const aShare = (b.mass || 1) / totalMass;
  const bShare = (a.mass || 1) / totalMass;
  a.x -= nx * overlap * aShare; a.y -= ny * overlap * aShare;
  b.x += nx * overlap * bShare; b.y += ny * overlap * bShare;
  // Soft bounce along the normal.
  const relVx = b.vx - a.vx, relVy = b.vy - a.vy;
  const vn = relVx * nx + relVy * ny;
  if (vn < 0) {
    const impulse = -vn * 0.4;
    a.vx -= nx * impulse * aShare; a.vy -= ny * impulse * aShare;
    b.vx += nx * impulse * bShare; b.vy += ny * impulse * bShare;
  }
  return true;
}

// Kick impulse: add a directional impulse to a body, capped at max speed.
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

// Curl: a spinning ball bends sideways while it flies.
export function applyCurl(ball, dt) {
  if (!ball.spin) return;
  const perp = Math.atan2(ball.vy, ball.vx) + Math.PI / 2;
  const a = BALL.spinCurl * ball.spin;
  ball.vx += Math.cos(perp) * a * dt;
  ball.vy += Math.sin(perp) * a * dt;
}

// Keep a disc inside the pitch rectangle (players) or inside the pitch
// plus goal mouths (ball). Returns which wall was hit, or null.
export function clampToPitch(body, pitch, radius, allowGoals) {
  let hit = null;
  if (body.x < pitch.x + radius) { body.x = pitch.x + radius; hit = 'left'; }
  if (body.x > pitch.x + pitch.w - radius) { body.x = pitch.x + pitch.w - radius; hit = 'right'; }
  if (body.y < pitch.y + radius) { body.y = pitch.y + radius; hit = 'top'; }
  if (body.y > pitch.y + pitch.h - radius) { body.y = pitch.y + pitch.h - radius; hit = 'bottom'; }
  return hit;
}

// Reflect a ball off the pitch boundary, except through a goal mouth.
export function bounceOffBoundary(ball, pitch, goalH, goalDepth) {
  const cy = pitch.y + pitch.h / 2;
  const inLeftMouth = Math.abs(ball.y - cy) < goalH / 2;
  const inRightMouth = Math.abs(ball.y - cy) < goalH / 2;
  let bounced = null;
  if (ball.x < pitch.x - goalDepth && !inLeftMouth) {
    ball.x = pitch.x - goalDepth; ball.vx = Math.abs(ball.vx) * BALL.bounce; bounced = 'left';
  }
  if (ball.x > pitch.x + pitch.w + goalDepth && !inRightMouth) {
    ball.x = pitch.x + pitch.w + goalDepth; ball.vx = -Math.abs(ball.vx) * BALL.bounce; bounced = 'right';
  }
  if (ball.y < pitch.y) { ball.y = pitch.y; ball.vy = Math.abs(ball.vy) * BALL.bounce; bounced = 'top'; }
  if (ball.y > pitch.y + pitch.h) { ball.y = pitch.y + pitch.h; ball.vy = -Math.abs(ball.vy) * BALL.bounce; bounced = 'bottom'; }
  return bounced;
}

// Goal test: ball fully across the goal line inside the mouth.
export function isGoal(ball, pitch, goalH) {
  const cy = pitch.y + pitch.h / 2;
  if (Math.abs(ball.y - cy) >= goalH / 2) return 0;
  if (ball.x <= pitch.x - 6) return -1; // right team scores on the left goal
  if (ball.x >= pitch.x + pitch.w + 6) return 1; // left team scores on the right
  return 0;
}
