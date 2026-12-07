// commentary.js — the village commentator. A small engine that watches
// the match (score, phase, weather, stamina) and queues one-line
// commentary, so the game talks back: a tired team gets warned, a
// weather change gets announced, a dominant side gets praised.
// It never overrides a banner or an active message; it waits its turn.

import { RAIN } from './config.js';
import { weatherAdvice } from './weather.js';
import {
  COMMENTARY_KICKOFF, COMMENTARY_GOAL, COMMENTARY_SAVE,
  COMMENTARY_TIRED, COMMENTARY_DOMINANT, COMMENTARY_WEATHER,
  COMMENTARY_SETPLAY, COMMENTARY_GENERIC,
} from './data/names.js';

export function createCommentary(rng) {
  return {
    rng,
    cooldown: 6,          // seconds before the first ambient line
    lastScore: [0, 0],
    lastPhase: null,
    lastRain: null,
    lastShots: [0, 0],
    lastSaves: [0, 0],
    warnedSpent: false,
    queue: [],
  };
}

function pick(engine, pool) {
  return engine.rng.pick(pool);
}

// Watch the match for one fixed step. Returns a line to show, or null.
export function commentaryTick(S, engine, dt) {
  const m = S.match;
  if (!m) return null;
  engine.cooldown -= dt;

  // Goal just happened: celebrate it in words.
  if (m.score[0] !== engine.lastScore[0] || m.score[1] !== engine.lastScore[1]) {
    const scorer = S.ball.lastTouch;
    engine.lastScore = m.score.slice();
    engine.cooldown = 8;
    return pick(engine, COMMENTARY_GOAL).replace('{SCORER}', scorer ? scorer.name : 'someone')
      .replace('{SCORE}', `${m.score[0]}–${m.score[1]}`);
  }

  // Phase change: kick-off, half-time, extra time.
  if (m.phase !== engine.lastPhase) {
    engine.lastPhase = m.phase;
    if (m.phase === 'play' && m.half === 1 && m.clock < 2) {
      engine.cooldown = 10;
      return pick(engine, COMMENTARY_KICKOFF);
    }
    if (m.phase === 'halftime') {
      engine.cooldown = 6;
      return `Half-time: ${m.score[0]}–${m.score[1]}. The tea is hot, the boots are not.`;
    }
    if (m.phase === 'extratime') {
      engine.cooldown = 6;
      return 'Golden goal! The next goal wins it — the rain decides.';
    }
    if (m.phase === 'penalties') {
      engine.cooldown = 6;
      return 'Penalties. Five kicks each. Nerves of mud.';
    }
  }

  // A save just happened.
  const saves = m.stats.saves[0] + m.stats.saves[1];
  const prevSaves = engine.lastSaves[0] + engine.lastSaves[1];
  if (saves > prevSaves) {
    engine.lastSaves = m.stats.saves.slice();
    engine.cooldown = 7;
    return pick(engine, COMMENTARY_SAVE);
  }
  engine.lastSaves = m.stats.saves.slice();

  // Weather changed mid-match.
  if (S.weather && S.weather.state !== engine.lastRain) {
    const prev = engine.lastRain;
    engine.lastRain = S.weather.state;
    if (prev !== null) {
      engine.cooldown = 8;
      return pick(engine, COMMENTARY_WEATHER).replace('{RAIN}', RAIN[S.weather.state].label)
        + ' ' + weatherAdvice(S.weather.state);
    }
  }
  if (engine.lastRain === null && S.weather) engine.lastRain = S.weather.state;

  // Set piece about to be taken.
  if (m.phase === 'setplay' && m.setPlay && !engine.setPlayAnnounced) {
    engine.setPlayAnnounced = true;
    engine.cooldown = 5;
    return pick(engine, COMMENTARY_SETPLAY).replace('{PLAY}', m.setPlay.play.name);
  }
  if (m.phase !== 'setplay') engine.setPlayAnnounced = false;

  // A player on the human team has hit SPENT: warn once per match.
  if (!engine.warnedSpent && m.teams[0].some((p) => p.stamina < 30)) {
    const tired = m.teams[0].filter((p) => p.stamina < 30);
    if (tired.length >= 2) {
      engine.warnedSpent = true;
      engine.cooldown = 9;
      return pick(engine, COMMENTARY_TIRED).replace('{NAME}', tired[0].name);
    }
  }

  // Dominance: one side has had 65%+ of the ball for a while.
  if (engine.cooldown <= 0) {
    const total = m.stats.possession[0] + m.stats.possession[1];
    if (total > 45) {
      const frac = m.stats.possession[0] / total;
      if (frac > 0.65) {
        engine.cooldown = 16;
        return pick(engine, COMMENTARY_DOMINANT).replace('{CLUB}', m.homeClub.short);
      }
      if (frac < 0.35) {
        engine.cooldown = 16;
        return pick(engine, COMMENTARY_DOMINANT).replace('{CLUB}', m.awayClub.short);
      }
    }
    // Ambient filler: only when nothing else is saying anything.
    if (m.phase === 'play' && engine.cooldown <= -6) {
      engine.cooldown = 14;
      return pick(engine, COMMENTARY_GENERIC);
    }
  }
  return null;
}

// Convenience: run the tick and show the line if the message slot is free.
export function commentaryUpdate(S, engine, dt) {
  const line = commentaryTick(S, engine, dt);
  if (!line) return;
  const m = S.match;
  if (m.message && m.message.t > 0.4) return; // let the current line finish
  if (m.banner && m.banner.t > 0.4) return;   // never talk over a GOAL banner
  S.match.message = { text: line, t: 4 };
}
