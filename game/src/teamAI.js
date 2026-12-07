// teamAI.js — outfield AI: press nearest, hold formation, support runs,
// pass-target utility. The nearest player presses the ball; everyone else
// holds their shape and only breaks it for a support run or a set piece.

import { AI, PLAYER, PITCH, GOAL_H } from './config.js';
import { moveToward } from './player.js';
import { dist, angleTo, clamp } from './physics.js';
import { kick } from './physics.js';

// Which player on a team is nearest the ball (the presser / the one the
// human takes over when defending).
export function nearestToBall(players, ball) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, dist: bestD };
}

// Formation home for a player, shifted toward the ball (the team leans
// as a unit, nobody chases alone).
export function formationHome(p, team, ball, shape) {
  const slot = shape[p.index];
  const fx = team === 0 ? slot.x : 1 - slot.x;
  let hx = PITCH.x + fx * PITCH.w;
  let hy = PITCH.y + slot.y * PITCH.h;
  // Lean: the whole shape slides a little toward the ball.
  const lean = 0.18;
  hx += (ball.x - (PITCH.x + PITCH.w / 2)) * lean * (team === 0 ? 1 : -1) * 0.35;
  hy += (ball.y - (PITCH.y + PITCH.h / 2)) * lean;
  return { x: clamp(hx, PITCH.x + 20, PITCH.x + PITCH.w - 20),
           y: clamp(hy, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

// Score a pass target: open space, forward progress, and a clear lane.
export function passUtility(from, to, ball, opponents, attackingRight) {
  const d = dist(from.x, from.y, to.x, to.y);
  if (d < 30) return -999;
  let score = 0;
  // Forward progress matters most.
  const fwd = (to.x - from.x) * (attackingRight ? 1 : -1);
  score += fwd * 0.9;
  // Space around the receiver.
  let nearestOpp = Infinity;
  for (const o of opponents) nearestOpp = Math.min(nearestOpp, dist(to.x, to.y, o.x, o.y));
  score += Math.min(nearestOpp, 200) * 0.6;
  // Short passes are safer than long ones.
  score -= d * 0.25;
  // Penalty for a defender standing in the lane.
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  for (const o of opponents) {
    if (dist(mx, my, o.x, o.y) < 40) score -= 60;
  }
  return score;
}

export function choosePassTarget(carrier, teammates, opponents, attackingRight, rng) {
  let best = null, bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier || t.role === 'GK') continue;
    const u = passUtility(carrier, t, null, opponents, attackingRight);
    if (u > bestScore) { bestScore = u; best = t; }
  }
  // Occasionally the AI mis-reads and picks the second-best (human-like).
  if (best && rng.chance(0.12)) {
    const others = teammates.filter((t) => t !== carrier && t !== best && t.role !== 'GK');
    if (others.length) best = rng.pick(others);
  }
  return best;
}

// Shoot or pass? The carrier decides from distance, angle and pressure.
export function carrierDecision(carrier, team, ball, opponents, goalX, rng, ratings) {
  const goalY = PITCH.y + PITCH.h / 2;
  const dGoal = dist(carrier.x, carrier.y, goalX, goalY);
  const angle = Math.abs(Math.atan2(goalY - carrier.y, goalX - carrier.x)
    - (team === 0 ? 0 : Math.PI));
  const nearestOpp = opponents.reduce((m, o) => Math.min(m, dist(carrier.x, carrier.y, o.x, o.y)), Infinity);
  const attackBoost = (ratings.attack - 75) / 100;
  if (dGoal < AI.shootDistance && Math.cos(angle) > AI.shootAngle * 0.8) {
    if (rng.chance(0.55 + attackBoost)) return { action: 'shoot', power: clamp(0.55 + (1 - dGoal / AI.shootDistance) * 0.45, 0, 1) };
  }
  if (nearestOpp < 46 && rng.chance(AI.passWhenPressed)) return { action: 'pass' };
  if (dGoal > 420 && rng.chance(0.3)) return { action: 'pass' };
  return { action: 'dribble' };
}

// One AI step for a whole team (called every AI.decideEvery seconds, but
// the movement itself runs every frame via the stored orders).
export function updateTeamAI(S, team, dt) {
  const match = S.match;
  const players = match.teams[team];
  const opponents = match.teams[1 - team];
  const ball = S.ball;
  const attackingRight = team === 0;
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const hasBall = ball.owner && ball.owner.team === team;
  const shape = match.shapes[team];
  const ratings = match.clubRatings[team];
  const rain = S.weather.state;
  const rainDamp = rain === 'storm' ? 1.12 : rain === 'downpour' ? 1.06 : 1;

  const { player: presser } = nearestToBall(players, ball);

  for (const p of players) {
    if (p.role === 'GK') continue; // the keeper module owns the keeper
    if (p.state === 'tackle' || p.state === 'dive') continue;

    const isControlled = S.controlled === p;
    if (isControlled) continue; // the human drives this one

    const speedBase = PLAYER.runSpeed * (0.92 + ratings.stamina / 400);

    if (hasBall && ball.owner === p) {
      // Carrier: dribble, pass or shoot.
      const decision = carrierDecision(p, team, ball, opponents, goalX, S.rng, ratings);
      if (decision.action === 'shoot') {
        S.shoot(p, decision.power, S.rng);
      } else if (decision.action === 'pass') {
        const target = choosePassTarget(p, players, opponents, attackingRight, S.rng);
        if (target) S.pass(p, target, S.rng);
        else moveToward(p, goalX, PITCH.y + PITCH.h / 2, speedBase * 0.9, dt, rainDamp);
      } else {
        // Dribble toward goal, veering away from the nearest opponent.
        const opp = opponents.reduce((m, o) => (dist(p.x, p.y, o.x, o.y) < dist(p.x, p.y, m.x, m.y) ? o : m), opponents[0]);
        let tx = goalX, ty = PITCH.y + PITCH.h / 2;
        if (opp && dist(p.x, p.y, opp.x, opp.y) < 70) {
          ty += (p.y < opp.y ? -1 : 1) * 90; // step around them
        }
        moveToward(p, tx, ty, speedBase, dt, rainDamp);
        p.state = 'run';
      }
    } else if (hasBall) {
      // Teammate of the carrier: support run into space.
      const home = formationHome(p, team, ball, shape);
      let tx = home.x, ty = home.y;
      if (p.role === 'FW' && S.rng.chance(AI.supportRunChance * dt * 4)) {
        tx = goalX + (attackingRight ? -140 : 140) + (p.index % 2 === 0 ? -70 : 70);
        ty = PITCH.y + PITCH.h / 2 + (p.index % 2 === 0 ? -90 : 90);
      }
      moveToward(p, tx, ty, speedBase * 0.85, dt, rainDamp);
      p.state = 'run';
    } else {
      // Defending: the nearest presses, the rest hold shape.
      if (p === presser && dist(p.x, p.y, ball.x, ball.y) < AI.pressRadius) {
        moveToward(p, ball.x, ball.y, speedBase * 1.06, dt, rainDamp);
        p.state = 'run';
        // Slide in when close and the ball is loose or dribbling slowly.
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.tackleRange + 6
          && (!ball.owner || Math.hypot(ball.owner.vx, ball.owner.vy) < 120)) {
          if (S.tackle(p, ball.x, ball.y)) p.tackles += 1;
        }
      } else {
        const home = formationHome(p, team, ball, shape);
        moveToward(p, home.x, home.y, speedBase * 0.8, dt, rainDamp);
        p.state = 'run';
      }
    }
  }
}

// When the human's team has the ball, the controlled player is the one
// nearest the ball; when defending, the same rule applies. Call on
// possession change and after every pass.
export function pickControlled(S) {
  const team = S.match.teams[0];
  const { player } = nearestToBall(team, S.ball);
  if (player) S.controlled = player;
  return S.controlled;
}
