// player.js — player state machine: idle / run / tackle / shoot,
// stamina, animation (leg swing), first touch in mud and rain.
//
// A player is a disc with a role, a home formation slot, a stamina meter
// and a state. The human controls one player at a time (the one nearest
// the ball on their team); the rest are driven by teamAI.js.

import { PLAYER, STAMINA, MUD, PITCH } from './config.js';
import { clamp, dampVelocity, integrate, clampToPitch } from './physics.js';

export const ROLES = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW'];

// Formation slots, in fractions of the pitch (x from own goal, y across).
// Attacking direction is +x for the home team; away is mirrored.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.32 },
  { role: 'MF', x: 0.48, y: 0.68 },
  { role: 'FW', x: 0.72, y: 0.30 },
  { role: 'FW', x: 0.72, y: 0.70 },
];

export function createPlayer(team, index, name, number) {
  // Starters use the formation slots; subs (index 7-9) take a bench
  // slot until they come on, with a role of their own.
  const SUB_ROLES = ['MF', 'FW', 'DF'];
  const slot = FORMATION[index] || { role: SUB_ROLES[index - 7] || 'MF', x: 0.5, y: 0.5 };
  return {
    team, index, name, number,
    role: slot.role,
    homeX: slot.x, homeY: slot.y,
    x: 0, y: 0, vx: 0, vy: 0,
    radius: PLAYER.radius, mass: 3,
    facing: team === 0 ? 0 : Math.PI,
    stamina: 100,
    state: 'idle',       // idle | run | tackle | shoot | dive | celebrate
    stateT: 0,           // seconds in the current state
    tackleCooldown: 0,
    shootCharge: 0,      // 0..1 while charging a shot
    legPhase: 0,         // animation: leg swing
    speedMul: 1,         // stamina zone + mud multiplier, recomputed each step
    inMud: false,
    goals: 0, assists: 0, tackles: 0, passes: 0, passesOk: 0, saves: 0,
    motm: 0,
  };
}

// Place a player at their formation slot (mirrored for the away team).
export function placeAtSlot(p, team, pitch = PITCH) {
  const dir = team === 0 ? 1 : -1;
  const fx = team === 0 ? p.homeX : 1 - p.homeX;
  p.x = pitch.x + fx * pitch.w;
  p.y = pitch.y + p.homeY * pitch.h;
  p.vx = 0; p.vy = 0;
  p.facing = team === 0 ? 0 : Math.PI;
  p.state = 'idle'; p.stateT = 0;
}

// Stamina zone for a player: FRESH / BLOWING / SPENT with a speed factor.
export function staminaZone(p) {
  for (const z of STAMINA.zones) {
    if (p.stamina >= z.min) return z;
  }
  return STAMINA.zones[STAMINA.zones.length - 1];
}

// First-touch chance: rain grip, mud penalty, stamina. Returns true when
// the ball sticks to the player's feet.
export function tryFirstTouch(p, rainGrip, inMud, rng) {
  let chance = PLAYER.firstTouchBase * rainGrip;
  if (inMud) chance -= MUD.touchPenalty;
  if (p.stamina < 30) chance -= 0.08;
  return rng.chance(clamp(chance, 0.35, 0.98));
}

// Drain / recover stamina for one step. `moving` and `sprinting` describe
// what the player did; `inMud` whether they ran through a mud patch.
export function updateStamina(p, dt, moving, sprinting, inMud) {
  if (sprinting && moving) {
    p.stamina -= STAMINA.sprintDrain * dt;
    if (inMud) p.stamina -= STAMINA.mudDrain * dt;
  } else if (moving) {
    p.stamina -= STAMINA.runDrain * dt;
    if (inMud) p.stamina -= STAMINA.mudDrain * 0.5 * dt;
  } else {
    p.stamina += STAMINA.recoverIdle * dt;
  }
  if (!sprinting && moving) p.stamina += STAMINA.recoverWalk * dt * 0.4;
  p.stamina = clamp(p.stamina, 0, STAMINA.max);
  p.inMud = inMud;
  const zone = staminaZone(p);
  p.speedMul = zone.speed * (inMud ? MUD.playerSlow : 1);
}

// Move a player toward a target point at a given speed factor.
export function moveToward(p, tx, ty, speed, dt, rainDamp) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { dampVelocity(p, PLAYER.damp, dt); return 0; }
  const nx = dx / d, ny = dy / d;
  const accel = PLAYER.accel * speed / (rainDamp || 1);
  p.vx += nx * accel * dt;
  p.vy += ny * accel * dt;
  const max = speed;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
  p.facing = Math.atan2(ny, nx);
  return d;
}

// Direct control: accelerate from an input vector.
export function moveByInput(p, ix, iy, sprinting, dt, rainDamp) {
  const zone = staminaZone(p);
  let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.runSpeed;
  speed *= zone.speed * (p.inMud ? MUD.playerSlow : 1);
  speed /= rainDamp || 1;
  if (ix !== 0 || iy !== 0) {
    p.vx += ix * PLAYER.accel * dt;
    p.vy += iy * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) { p.vx *= speed / sp; p.vy *= speed / sp; }
    p.facing = Math.atan2(iy, ix);
    p.state = 'run';
  } else {
    dampVelocity(p, PLAYER.damp, dt);
    if (p.state === 'run') p.state = 'idle';
  }
  return speed;
}

// One fixed step of a player's body: integrate, clamp to the pitch,
// animate the legs, tick the state timer and the tackle cooldown.
export function updatePlayerBody(p, dt) {
  integrate(p, dt);
  clampToPitch(p, PITCH, p.radius, false);
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 20) p.legPhase += dt * speed * 0.055;
  p.stateT += dt;
  if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
  if (p.state === 'tackle' && p.stateT > 0.45) { p.state = 'idle'; p.stateT = 0; }
  if (p.state === 'shoot' && p.stateT > 0.4) { p.state = 'idle'; p.stateT = 0; }
  if (p.state === 'dive' && p.stateT > 0.7) { p.state = 'idle'; p.stateT = 0; }
  if (p.state === 'celebrate' && p.stateT > 2.2) { p.state = 'idle'; p.stateT = 0; }
}

// Slide tackle: burst toward a point, then a short recovery.
export function startTackle(p, tx, ty) {
  if (p.tackleCooldown > 0 || p.state === 'tackle') return false;
  const a = Math.atan2(ty - p.y, tx - p.x);
  p.vx = Math.cos(a) * PLAYER.slideSpeed;
  p.vy = Math.sin(a) * PLAYER.slideSpeed;
  p.state = 'tackle';
  p.stateT = 0;
  p.tackleCooldown = PLAYER.tackleCooldown;
  p.facing = a;
  return true;
}

// Charge a shot: hold to build power, release to fire. Returns the
// current charge 0..1.
export function chargeShot(p, dt, charging) {
  if (charging) {
    p.shootCharge = clamp(p.shootCharge + dt * 1.4, 0, 1);
    p.state = 'shoot';
  }
  return p.shootCharge;
}

// MOTM points from the stats table in config.js.
export function motmScore(p, weights) {
  return p.goals * weights.goal + p.assists * weights.assist
    + p.tackles * weights.tackle + p.passesOk * weights.pass
    + p.saves * weights.save;
}
