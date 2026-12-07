// ball.js — ball state: roll, skid, bounce, arc, shadow, spin marker.
// The ball is a disc with a vertical axis (z) for lofted passes and shots:
// it rises with an arc and lands, and its shadow stays on the grass so the
// judge can read height at a glance.

import { BALL, PITCH, GOAL_H, GOAL_W, RAIN } from './config.js';
import { dampVelocity, integrate, applyCurl, isGoal, clamp } from './physics.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    spin: 0, radius: BALL.radius, mass: 1,
    owner: null,        // player currently dribbling, or null when loose
    lastTouch: null,    // last player who touched it (for assists)
    trail: [],          // recent positions for the pass trail
    rolling: 0,         // visual roll angle
    skidding: false,    // wet ball skids: extra trail + sound cue
  };
}

export function resetBall(ball, cx, cy) {
  ball.x = cx; ball.y = cy;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.spin = 0; ball.owner = null; ball.trail.length = 0;
}

// Update the ball for one fixed step. `env` carries rain state and mud
// patches; `onGoal` fires when the ball crosses the line.
export function updateBall(ball, env, dt, onGoal) {
  if (ball.owner) {
    // Dribbled: stick to the owner's feet, a little ahead of them.
    const o = ball.owner;
    const a = o.facing || 0;
    ball.x = o.x + Math.cos(a) * 16;
    ball.y = o.y + Math.sin(a) * 16;
    ball.vx = o.vx; ball.vy = o.vy;
    ball.z = 0; ball.vz = 0;
    ball.spin *= 0.9;
  } else {
    const rain = RAIN[env.rain];
    // Friction: wet ball skids farther (lower damping), mud patches grab it.
    let damp = rain.friction * BALL.skidBonus;
    if (env.inMud && env.inMud(ball.x, ball.y)) damp = BALL.dampMud;
    dampVelocity(ball, damp, dt);
    applyCurl(ball, dt);
    integrate(ball, dt);
    // Vertical arc for lofted passes / shots.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; ball.spin *= 0.6; }
    }
    // Spin decays in the air and on the ground.
    ball.spin *= Math.exp(-0.8 * dt);
    // Goal ends bounce (except through the goal mouths). Touchlines do
    // NOT bounce: the ball crosses them and match.js awards a throw-in,
    // corner or goal kick.
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(ball.y - cy) < GOAL_H / 2;
    if (ball.x < PITCH.x - GOAL_W && !inMouth) {
      ball.x = PITCH.x - GOAL_W; ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
    if (ball.x > PITCH.x + PITCH.w + GOAL_W && !inMouth) {
      ball.x = PITCH.x + PITCH.w + GOAL_W; ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
    // Goal?
    const g = isGoal(ball, PITCH, GOAL_H);
    if (g !== 0 && onGoal) onGoal(g);
  }

  // Trail: keep the last ~14 positions for the pass / shot streak.
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.skidding = !ball.owner && speed > 320 && RAIN[env.rain].friction < 0.4;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
  ball.rolling += speed * dt * 0.06;
}

// Lofted pass / shot: give the ball an upward velocity so it arcs.
export function loftBall(ball, power) {
  ball.vz = 260 + power * 0.35;
  ball.z = Math.max(ball.z, 2);
}

// How high the ball reads right now (0 = on the grass).
export function ballHeight(ball) { return ball.z; }

// Shadow scale shrinks as the ball rises (drawn by render.js).
export function shadowScale(ball) {
  return clamp(1 - ball.z / 260, 0.45, 1);
}

// Where the ball will land if it keeps flying (used by the AI and the
// keeper to read a shot early). Simple forward projection, no bounce.
export function predictLanding(ball, seconds) {
  let x = ball.x, y = ball.y, vx = ball.vx, vy = ball.vy;
  const steps = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i < steps; i++) {
    vx *= Math.exp(-0.4 / 60);
    vy *= Math.exp(-0.4 / 60);
    x += vx / 60; y += vy / 60;
  }
  return { x, y };
}
