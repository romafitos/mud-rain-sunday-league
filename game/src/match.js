// match.js — match flow: clock, halves, goals, halftime, full-time,
// golden-goal extra time, penalties, referee (throw-ins, corners, goal
// kicks), stats, MOTM. This is the referee and the scoreboard in one.

import {
  PITCH, GOAL_H, HALF_SECONDS, EXTRA_SECONDS, PLAYER, RAIN, STAMINA,
} from './config.js';
import { createPlayer, placeAtSlot, updateStamina, updatePlayerBody, tryFirstTouch, motmScore, startTackle } from './player.js';
import { createBall, resetBall, updateBall, loftBall } from './ball.js';
import { createRng, hashSeed } from './rng.js';
import { createWeather, inMud, updateWeather, makeForecast, updateRainDrops, updateSplash, addSplash } from './weather.js';
import { createCrowd, crowdGoal, updateCrowd } from './crowd.js';
import { updateKeeper, keeperCatch } from './goalkeeper.js';
import { updateTeamAI, pickControlled } from './teamAI.js';
import { chooseSetPlay, setPlaySetup, arrangeSetPlay, arrangeSetPlayDefence, shapeForScore, FORMATIONS } from './tactics.js';
import { squadNames, SHIRT_NUMBERS, GOAL_LINES, SAVE_LINES, WEATHER_LINES, FULLTIME_LINES } from './data/names.js';
import { clubRating } from './data/teams.js';
import { dist, clamp, kick } from './physics.js';

export function createMatch(S, homeClub, awayClub, opts = {}) {
  const seed = opts.seed || 20261207;
  const rng = createRng(seed);
  const weather = createWeather(seed + 7, opts.rain || 'downpour');
  makeForecast(weather, rng);
  const crowd = createCrowd(seed + 13);

  const teams = [homeClub, awayClub].map((club, ti) => {
    const names = squadNames(createRng(hashSeed(club.id) + seed));
    return names.slice(0, 7).map((name, i) => createPlayer(ti, i, name, SHIRT_NUMBERS[i]));
  });
  // The bench: 3 subs per side, fresh legs for half-time (title count).
  const subs = [homeClub, awayClub].map((club, ti) => {
    const names = squadNames(createRng(hashSeed(club.id) + seed + 1000));
    return names.slice(7, 10).map((name, i) => {
      const p = createPlayer(ti, 7 + i, name, [12, 14, 15][i]);
      p.x = -100; p.y = -100; // off the pitch until called on
      return p;
    });
  });
  for (const team of teams) for (const p of team) placeAtSlot(p, p.team);

  const match = {
    homeClub, awayClub,
    clubRatings: [homeClub, awayClub].map((c) => ({
      attack: c.attack, defence: c.defence, stamina: c.stamina, keeper: c.keeper,
    })),
    teams,
    phase: 'kickoff',        // kickoff | play | goal | halftime | fulltime | extratime | penalties | ended
    phaseT: 0,
    half: 1,
    clock: 0,                // seconds into the current half
    addedTime: 0,
    score: [0, 0],
    kickoffTeam: 0,
    setPlay: null,           // active set piece { play, team, spot, taker, target }
    setPlayT: 0,
    extraTime: false,
    goldenGoal: false,
    penalties: null,
    stats: {
      shots: [0, 0], onTarget: [0, 0], passes: [0, 0], passesOk: [0, 0],
      tackles: [0, 0], possession: [0, 0], saves: [0, 0], fouls: [0, 0],
    },
    lastTouch: null,
    banner: null,            // big centre text { text, sub, t }
    message: null,           // commentary line { text, t }
    motm: null,
    winner: -1,
    loseCause: null,
    shapes: [FORMATIONS['2-2-2'], FORMATIONS['2-2-2']],
    subs,                   // bench: 3 fresh players per side
    subsUsed: [0, 0],
    coinToss: rng.chance(0.5) ? 0 : 1,
  };
  S.match = match;
  S.ball = createBall();
  S.weather = weather;
  S.crowd = crowd;
  S.rng = rng;
  S.clockPaused = false;
  resetForKickoff(S, match.coinToss);
  match.kickoffTeam = match.coinToss;
  setBanner(S, 'MUD & RAIN SUNDAY LEAGUE', `${homeClub.name} v ${awayClub.name} — ${RAIN[weather.state].label} at kick-off`, 3);
  return match;
}

export function setBanner(S, text, sub, t = 2.5) {
  S.match.banner = { text, sub: sub || '', t };
}
export function setMessage(S, text, t = 3) {
  S.match.message = { text, t };
}

// Reset every player to their slot and the ball to the centre spot.
export function resetForKickoff(S, team) {
  const m = S.match;
  for (const players of m.teams) for (const p of players) placeAtSlot(p, p.team);
  resetBall(S.ball, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  S.ball.owner = m.teams[team][5]; // a forward takes the kick-off
  m.kickoffTeam = team;
  m.phase = 'kickoff';
  m.phaseT = 0;
  pickControlled(S);
}

// A pass: kick the ball toward a teammate with power, curl and loft.
// Returns true when the pass was attempted.
export function doPass(S, passer, target, rng) {
  const ball = S.ball;
  if (ball.owner !== passer) return false;
  const d = dist(passer.x, passer.y, target.x, target.y);
  const power = clamp(PLAYER.passPower * (0.7 + d / 700), 200, 620);
  const angle = Math.atan2(target.y - passer.y, target.x - passer.x);
  const rain = RAIN[S.weather.state];
  const err = (rng.jitter() * 0.05) + (1 - rain.grip) * rng.jitter() * 0.08;
  const loft = d > 260 && rng.chance(0.4);
  ball.owner = null;
  ball.lastTouch = passer;
  kick(ball, angle + err, power, rng.jitter() * 0.25);
  if (loft) loftBall(ball, power);
  passer.passes += 1;
  S.match.stats.passes[passer.team] += 1;
  S.audio.kick(loft ? 0.7 : 0.5);
  return true;
}

// A shot: charged power + curl, the ball rises with an arc.
export function doShoot(S, shooter, power, rng) {
  const ball = S.ball;
  if (ball.owner !== shooter) return false;
  const attackingRight = shooter.team === 0;
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const aimY = goalY + rng.jitter() * (GOAL_H / 2 - 12) * (power > 0.8 ? 1 : 0.7);
  const angle = Math.atan2(aimY - shooter.y, goalX - shooter.x);
  const p = PLAYER.shootPower * (0.55 + power * 0.55);
  const curl = rng.jitter() * 0.5 * power;
  ball.owner = null;
  ball.lastTouch = shooter;
  kick(ball, angle, p, curl);
  loftBall(ball, p * 0.6);
  shooter.state = 'shoot'; shooter.stateT = 0;
  shooter.shootCharge = 0;
  S.match.stats.shots[shooter.team] += 1;
  S.match.stats.onTarget[shooter.team] += 1;
  S.audio.kick(1);
  return true;
}

// A slide tackle: burst at the ball, win it or foul the mud.
export function doTackle(S, p, tx, ty) {
  const ok = startTackle(p, tx, ty);
  if (ok) {
    S.match.stats.tackles[p.team] += 1;
    p.tackles += 1;
    if (S.weather && inMud(S.weather, p.x, p.y)) addSplash(S.weather, p.x, p.y, 8);
    S.audio.slide();
  }
  return ok;
}

// Goal! Crowd wave, confetti, banner, stats, then a kick-off reset.
export function onGoalScored(S, scoringTeam) {
  const m = S.match;
  m.score[scoringTeam] += 1;
  const scorer = S.ball.lastTouch;
  if (scorer && scorer.team === scoringTeam) {
    scorer.goals += 1;
    scorer.motm += 3;
  }
  const assist = scorer;
  if (assist) assist.assists += 0; // assists tracked on the pass that led here
  crowdGoal(S.crowd, scoringTeam);
  const club = scoringTeam === 0 ? m.homeClub : m.awayClub;
  setBanner(S, 'GOAL!', `${scorer ? scorer.name : club.name} — ${m.score[0]} : ${m.score[1]}`, 2.8);
  setMessage(S, S.rng.pick(GOAL_LINES));
  S.audio.goal();
  m.phase = 'goal';
  m.phaseT = 0;
  if (m.extraTime && m.goldenGoal) {
    // Golden goal: the match ends right here.
    endMatch(S, scoringTeam, 'golden goal');
    return;
  }
}

// Out of bounds: throw-in, corner or goal kick, with a named routine.
export function onOutOfBounds(S, side) {
  const m = S.match;
  const ball = S.ball;
  const last = ball.lastTouch;
  const lastTeam = last ? last.team : 0;
  ball.vx = 0; ball.vy = 0;
  if (side === 'top' || side === 'bottom') {
    const team = 1 - lastTeam;
    const spot = { x: clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30), y: side === 'top' ? PITCH.y : PITCH.y + PITCH.h };
    startSetPlay(S, 'throwin', team, spot);
  } else {
    // Crossed a goal line outside the mouth.
    const attackingRight = lastTeam === 0;
    const crossedRight = side === 'right';
    const wasAttacking = (attackingRight && crossedRight) || (!attackingRight && !crossedRight);
    if (wasAttacking) {
      // Last touch by the attacker: goal kick for the defenders.
      const team = 1 - lastTeam;
      const spot = { x: team === 0 ? PITCH.x + 60 : PITCH.x + PITCH.w - 60, y: PITCH.y + PITCH.h / 2 };
      startSetPlay(S, 'goalkick', team, spot);
    } else {
      const team = lastTeam;
      const top = ball.y < PITCH.y + PITCH.h / 2;
      const spot = { x: attackingRight ? PITCH.x + PITCH.w : PITCH.x, y: top ? PITCH.y : PITCH.y + PITCH.h };
      startSetPlay(S, 'corner', team, spot);
    }
  }
}

export function startSetPlay(S, kind, team, spot) {
  const m = S.match;
  const play = chooseSetPlay(kind === 'goalkick' ? 'freekick' : kind, spot.x, S.rng);
  const players = m.teams[team];
  const taker = players.reduce((a, b) => (dist(a.x, a.y, spot.x, spot.y) < dist(b.x, b.y, spot.x, spot.y) ? a : b));
  const setup = setPlaySetup(play, team, spot);
  arrangeSetPlay(players, team, play, taker);
  arrangeSetPlayDefence(m.teams[1 - team], 1 - team);
  S.ball.x = setup.taker.x; S.ball.y = setup.taker.y;
  S.ball.vx = 0; S.ball.vy = 0; S.ball.z = 0; S.ball.vz = 0;
  S.ball.owner = taker;
  m.setPlay = { play, team, spot, taker, target: setup.target, loft: setup.loft, shoot: setup.shoot || false };
  m.setPlayT = 0;
  m.phase = 'setplay';
  setMessage(S, `SET PLAY — ${play.name}: ${play.desc}`);
  S.audio.whistle(1);
}

// Execute the set piece: the taker plays it to the routine's target.
function executeSetPlay(S) {
  const m = S.match;
  const sp = m.setPlay;
  if (!sp) return;
  const taker = sp.taker;
  const ball = S.ball;
  ball.owner = null;
  ball.lastTouch = taker;
  const angle = Math.atan2(sp.target.y - taker.y, sp.target.x - taker.x);
  const d = dist(taker.x, taker.y, sp.target.x, sp.target.y);
  const power = sp.shoot ? PLAYER.shootPower * 0.8 : clamp(300 + d * 0.7, 280, 640);
  kick(ball, angle, power, S.rng.jitter() * 0.3);
  if (sp.loft) loftBall(ball, power);
  if (sp.shoot) m.stats.shots[taker.team] += 1;
  taker.passes += 1;
  m.stats.passes[taker.team] += 1;
  m.setPlay = null;
  m.phase = 'play';
  S.audio.kick(sp.loft ? 0.7 : 0.5);
  pickControlled(S);
}

// Half-time substitutions: the three most tired outfield players make
// way for fresh legs from the bench. A spent team that does not change
// concedes late — the subs are the stamina answer.
export function doSubstitutions(S) {
  const m = S.match;
  const lines = [];
  for (let team = 0; team < 2; team++) {
    const players = m.teams[team];
    const bench = m.subs[team];
    if (!bench.length) continue;
    // Most tired outfield players first (never the keeper).
    const tired = players
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, Math.min(3, bench.length));
    for (const out of tired) {
      const sub = bench.shift();
      const idx = players.indexOf(out);
      // The sub takes the outgoing player's formation slot.
      sub.homeX = out.homeX; sub.homeY = out.homeY;
      sub.index = out.index;
      sub.stamina = 100;
      sub.state = 'idle'; sub.stateT = 0;
      placeAtSlot(sub, team);
      players[idx] = sub;
      m.subs[team] = bench;
      lines.push(`${sub.name} on for ${out.name}`);
      if (S.controlled === out) S.controlled = sub;
    }
    m.subsUsed[team] += tired.length;
  }
  if (lines.length) {
    setMessage(S, `SUBSTITUTIONS — ${lines.join('; ')}`, 5);
  }
  return lines;
}

// End of the match: full-time stats, MOTM, the lose cause.
export function endMatch(S, winner, cause) {
  const m = S.match;
  m.phase = 'fulltime';
  m.phaseT = 0;
  m.winner = winner;
  m.loseCause = cause || (winner === 0 ? 'You won the mud.' : 'Outplayed in the rain.');
  // MOTM: best player on either side by the weighted table.
  let best = null, bestScore = -1;
  for (const team of m.teams) for (const p of team) {
    const s = motmScore(p, { goal: 3, assist: 2, tackle: 0.4, pass: 0.05, save: 1.2 });
    if (s > bestScore) { bestScore = s; best = p; }
  }
  m.motm = best;
  setBanner(S, 'FULL TIME', S.rng.pick(FULLTIME_LINES), 4);
  S.audio.whistle(3);
  S.saveTournamentProgress && S.saveTournamentProgress();
}

// Start the penalty shootout after a drawn match.
export function startPenalties(S) {
  const m = S.match;
  m.phase = 'penalties';
  m.phaseT = 0;
  m.penalties = {
    round: 1, kicks: [0, 0], scored: [0, 0], taken: [0, 0],
    turn: 0, state: 'aim', // aim | kick | result
    aim: 0, power: 0.6, keeperSide: 0, result: null, resultT: 0,
    log: [],
  };
  setBanner(S, 'PENALTIES', 'Five kicks each. Nerves of mud.', 3);
}

// One penalty kick resolves: aim side vs keeper dive side.
export function resolvePenalty(S) {
  const m = S.match;
  const pen = m.penalties;
  const rng = S.rng;
  const keeperSkill = (pen.turn === 0 ? m.awayClub.keeper : m.homeClub.keeper) / 100;
  // The keeper reads the run-up sometimes; otherwise guesses a side.
  const read = rng.chance(0.2 + keeperSkill * 0.35);
  const keeperSide = read ? pen.aim : rng.pick([-1, 0, 1]);
  pen.keeperSide = keeperSide;
  let scored = true;
  if (keeperSide === pen.aim && rng.chance(0.55 + keeperSkill * 0.25)) scored = false;
  if (rng.chance(0.08)) scored = false; // skied it over the bar, rain on the ball
  pen.result = scored ? 'SCORED' : (keeperSide === pen.aim ? 'SAVED!' : 'WIDE!');
  pen.resultT = 0;
  pen.scored[pen.turn] += scored ? 1 : 0;
  pen.taken[pen.turn] += 1;
  pen.log.push(`Kick ${pen.taken[0] + pen.taken[1]}: ${pen.turn === 0 ? m.homeClub.short : m.awayClub.short} — ${pen.result}`);
  if (scored) S.audio.goal(); else S.audio.save();
  pen.state = 'result';
}

// Advance the shootout after a kick resolves.
export function advancePenalty(S) {
  const m = S.match;
  const pen = m.penalties;
  const total = pen.taken[0] + pen.taken[1];
  const left = (5 - pen.taken[0]) + (5 - pen.taken[1]);
  // Decided early? (one side cannot catch up)
  const diff = pen.scored[0] - pen.scored[1];
  const remaining0 = 5 - pen.taken[0], remaining1 = 5 - pen.taken[1];
  if ((diff > remaining1) || (-diff > remaining0)) return finishPenalties(S);
  if (total >= 10) return finishPenalties(S);
  pen.turn = 1 - pen.turn;
  pen.round = Math.max(pen.taken[0], pen.taken[1]) + 1;
  pen.state = 'aim';
  pen.result = null;
  pen.aim = 0;
}

function finishPenalties(S) {
  const m = S.match;
  const pen = m.penalties;
  const winner = pen.scored[0] > pen.scored[1] ? 0 : pen.scored[0] < pen.scored[1] ? 1 : -1;
  if (winner === -1) { // sudden death continues: reset to 1 kick each
    pen.taken = [0, 0]; pen.scored = [0, 0]; pen.turn = 0; pen.state = 'aim'; pen.result = null;
    setBanner(S, 'SUDDEN DEATH', 'Next goal wins it.', 2.5);
    return;
  }
  endMatch(S, winner, `Penalties ${pen.scored[0]}–${pen.scored[1]}. ${winner === 0 ? 'Ice in your veins.' : 'The shootout slipped away in the rain.'}`);
}

// The per-frame match update: clock, ball, players, AI, keeper, weather.
export function updateMatch(S, dt) {
  const m = S.match;
  const ball = S.ball;
  m.phaseT += dt;
  if (m.banner && m.banner.t > 0) m.banner.t -= dt;
  if (m.message && m.message.t > 0) m.message.t -= dt;

  updateWeather(S.weather, dt);
  updateRainDrops(S.weather, dt);
  updateSplash(S.weather, dt);
  updateCrowd(S.crowd, dt);

  const weatherChange = null; // updateWeather already rolled; announce via message in main loop
  void weatherChange;

  if (m.phase === 'kickoff') {
    if (m.phaseT > 1.2) { m.phase = 'play'; m.phaseT = 0; }
  } else if (m.phase === 'goal') {
    if (m.phaseT > 2.6) {
      if (m.extraTime && m.goldenGoal) return; // endMatch already ran
      resetForKickoff(S, 1 - (ball.lastTouch ? ball.lastTouch.team : 0));
    }
  } else if (m.phase === 'halftime') {
    if (m.phaseT > 6) {
      m.half = 2; m.clock = 0; m.phase = 'kickoff'; m.phaseT = 0;
      resetForKickoff(S, 1 - m.kickoffTeam);
      setBanner(S, 'SECOND HALF', 'The mud is deeper now.', 2.5);
    }
  } else if (m.phase === 'setplay') {
    m.setPlayT += dt;
    // Auto-play after a beat (or the human presses pass).
    if (m.setPlayT > 1.4) executeSetPlay(S);
  } else if (m.phase === 'penalties') {
    // Penalties are driven by screens.js input; nothing ticks here.
  } else if (m.phase === 'play' || m.phase === 'extratime') {
    // Clock.
    m.clock += dt;
    const limit = m.phase === 'extratime' ? EXTRA_SECONDS : HALF_SECONDS;
    if (m.clock >= limit) {
      if (m.phase === 'play' && m.half === 1) {
        m.phase = 'halftime'; m.phaseT = 0;
        doSubstitutions(S);
        setBanner(S, 'HALF TIME', `${m.score[0]} : ${m.score[1]} — grab a hot drink.`, 4);
        S.audio.whistle(2);
      } else if (m.phase === 'play') {
        if (m.score[0] === m.score[1]) {
          m.extraTime = true; m.goldenGoal = true; m.phase = 'extratime'; m.phaseT = 0; m.clock = 0;
          setBanner(S, 'GOLDEN GOAL', 'Next goal wins. The rain decides.', 3);
          resetForKickoff(S, m.coinToss);
        } else {
          endMatch(S, m.score[0] > m.score[1] ? 0 : 1,
            m.score[0] > m.score[1] ? 'You won the mud.' : 'Outplayed in the rain.');
        }
      } else if (m.phase === 'extratime') {
        startPenalties(S);
      }
    }
    // Possession clock.
    if (ball.owner) m.stats.possession[ball.owner.team] += dt;

    // Shape shifts with the score late on.
    const minutesLeft = Math.max(0, (limit - m.clock) / 60);
    const diff0 = m.score[0] - m.score[1];
    m.shapes[0] = FORMATIONS[shapeForScore(diff0, minutesLeft)];
    m.shapes[1] = FORMATIONS[shapeForScore(-diff0, minutesLeft)];
  }

  // During a set piece the players hold their arranged marks: no ball,
  // trapping, keeper or AI movement until the piece is played.
  if (m.phase === 'play' || m.phase === 'extratime' || m.phase === 'goal') {
    // Ball.
    const rain = RAIN[S.weather.state];
    updateBall(ball, {
      rain: S.weather.state,
      inMud: (x, y) => !!inMud(S.weather, x, y),
    }, dt, (side) => {
      if (m.phase === 'play' || m.phase === 'extratime') onGoalScored(S, side === 1 ? 0 : 1);
    });

    // Out of bounds (touchline / goal line outside the mouth).
    if (ball.z === 0 && !ball.owner && (m.phase === 'play' || m.phase === 'extratime')) {
      if (ball.y < PITCH.y - 4) onOutOfBounds(S, 'top');
      else if (ball.y > PITCH.y + PITCH.h + 4) onOutOfBounds(S, 'bottom');
      else if (ball.x < PITCH.x - 4) onOutOfBounds(S, 'left');
      else if (ball.x > PITCH.x + PITCH.w + 4) onOutOfBounds(S, 'right');
    }

    // Trapping: a loose ball near a player sticks if the first touch holds.
    if (!ball.owner && ball.z < 24) {
      for (const team of m.teams) {
        for (const p of team) {
          if (p.state === 'tackle' || p.state === 'dive') continue;
          const d = dist(p.x, p.y, ball.x, ball.y);
          if (d < PLAYER.controlRadius) {
            const mud = inMud(S.weather, p.x, p.y);
            const ok = tryFirstTouch(p, rain.grip, !!mud, S.rng);
            if (ok) {
              if (ball.lastTouch && ball.lastTouch.team === p.team && ball.lastTouch !== p) {
                ball.lastTouch.passesOk += 1;
                m.stats.passesOk[p.team] += 1;
              }
              ball.owner = p;
              ball.vx = 0; ball.vy = 0;
              if (p.team === 0) pickControlled(S);
              break;
            }
            // A heavy touch: the ball bounces off the player.
            ball.vx += (ball.x - p.x) * 2;
            ball.vy += (ball.y - p.y) * 2;
          }
        }
        if (ball.owner) break;
      }
    }

    // Tackle resolution: a sliding player near a loose ball wins it.
    for (const team of m.teams) {
      for (const p of team) {
        if (p.state !== 'tackle') continue;
        if (!ball.owner && dist(p.x, p.y, ball.x, ball.y) < PLAYER.tackleRange) {
          ball.owner = p;
          ball.vx = 0; ball.vy = 0;
          if (p.team === 0) pickControlled(S);
        } else if (ball.owner && ball.owner.team !== p.team
          && dist(p.x, p.y, ball.owner.x, ball.owner.y) < PLAYER.tackleRange) {
          const victim = ball.owner;
          ball.owner = p;
          ball.vx = 0; ball.vy = 0;
          victim.state = 'idle';
          if (p.team === 0) pickControlled(S);
        }
      }
    }

    // Keeper.
    for (const team of m.teams) {
      const keeper = team[0];
      updateKeeper(keeper, ball, dt, S.weather.state, S.rng);
      if (keeperCatch(keeper, ball, S.weather.state)) {
        m.stats.saves[keeper.team] += 1;
        setMessage(S, S.rng.pick(SAVE_LINES));
        if (keeper.team === 0) pickControlled(S);
      }
    }

    // Outfield players: bodies + stamina + AI (both teams; the human's
    // controlled player is driven by input in main.js).
    for (const team of m.teams) {
      for (const p of team) {
        if (p.role === 'GK') continue;
        const moving = Math.hypot(p.vx, p.vy) > 30;
        const sprinting = moving && p.state === 'run' && Math.hypot(p.vx, p.vy) > PLAYER.runSpeed * 0.95;
        updateStamina(p, dt, moving, sprinting, !!inMud(S.weather, p.x, p.y));
        updatePlayerBody(p, dt);
      }
    }
    // AI decisions run on a slower tick.
    m.aiT = (m.aiT || 0) + dt;
    if (m.aiT > 0.25) {
      m.aiT = 0;
      updateTeamAI(S, 0, 0.25);
      updateTeamAI(S, 1, 0.25);
    }

    // Player-player collisions (soft, cheap: 14 players).
    const all = [...m.teams[0], ...m.teams[1]];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (Math.abs(a.x - b.x) > 30 || Math.abs(a.y - b.y) > 30) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (d > 0 && d < min) {
          const nx = dx / d, ny = dy / d, ov = (min - d) / 2;
          a.x -= nx * ov; a.y -= ny * ov;
          b.x += nx * ov; b.y += ny * ov;
        }
      }
    }
  }
}

// Clock text: "12:34" plus the half.
export function clockText(m) {
  const total = Math.floor(m.clock);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  const half = m.phase === 'extratime' ? 'ET' : `H${m.half}`;
  return `${mm}:${ss} ${half}`;
}
