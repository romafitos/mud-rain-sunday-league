// weather.js — rain / mud model: friction + grip tables per rain state,
// pitch wear, mid-match weather shifts. Weather is the opponent: a wet
// ball skids farther, a tired leg sinks in the mud.

import { RAIN, RAIN_ORDER, MUD, WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX, PITCH } from './config.js';
import { createRng } from './rng.js';

export function createWeather(seed, initial) {
  const rng = createRng(seed);
  const mud = [];
  // Scatter mud patches: denser near the centre circle and the boxes,
  // where boots churn the grass hardest.
  const hotspots = [
    { x: 0.5, y: 0.5 }, { x: 0.16, y: 0.5 }, { x: 0.84, y: 0.5 },
    { x: 0.5, y: 0.22 }, { x: 0.5, y: 0.78 }, { x: 0.3, y: 0.5 },
    { x: 0.7, y: 0.5 }, { x: 0.12, y: 0.3 }, { x: 0.88, y: 0.7 },
  ];
  for (let i = 0; i < MUD.count; i++) {
    const h = hotspots[i % hotspots.length];
    mud.push({
      x: PITCH.x + (h.x + rng.jitter() * 0.06) * PITCH.w,
      y: PITCH.y + (h.y + rng.jitter() * 0.08) * PITCH.h,
      r: rng.range(MUD.radiusMin, MUD.radiusMax),
      depth: rng.range(0.5, 1), // visual darkness / grip loss
    });
  }
  return {
    state: initial || 'downpour',
    timer: rng.range(WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX),
    mud,
    rainDrops: [],       // animated streaks, recycled each frame
    splash: [],          // mud splashes kicked up by boots and the ball
    rng,
    forecast: null,      // pre-match forecast shown on the select screen
  };
}

// Forecast for the select screen: the next two states the match may see.
export function makeForecast(weather, rng) {
  const cur = RAIN[weather.state];
  const next = rng.pick(cur.next);
  weather.forecast = { now: weather.state, next, then: rng.pick(RAIN[next].next) };
  return weather.forecast;
}

// Is a point inside any mud patch? (players slow, first touch suffers,
// the ball is grabbed by the mud.)
export function inMud(weather, x, y) {
  for (const m of weather.mud) {
    const dx = x - m.x, dy = y - m.y;
    if (dx * dx + dy * dy < m.r * m.r) return m;
  }
  return null;
}

// One fixed step: count down to the next weather shift, then roll the
// transition table of the current state. Rain makes mud grow.
export function updateWeather(weather, dt) {
  weather.timer -= dt;
  if (weather.timer <= 0) {
    const cur = RAIN[weather.state];
    const next = weather.rng.pick(cur.next);
    weather.state = next;
    weather.timer = weather.rng.range(WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX);
    return next; // caller announces the change ("THE RAIN EASES…")
  }
  // Mud deepens while it rains.
  const rain = RAIN[weather.state];
  if (rain.mudGrow > 0) {
    for (const m of weather.mud) m.depth = Math.min(1, m.depth + rain.mudGrow * dt * 0.02);
  }
  return null;
}

// Rain streaks for the render layer: recycle drops falling diagonally.
export function updateRainDrops(weather, dt) {
  const rain = RAIN[weather.state];
  const want = rain.rainDraw;
  while (weather.rainDrops.length < want) {
    weather.rainDrops.push({
      x: weather.rng.range(0, 1024), y: weather.rng.range(-40, 1024),
      len: weather.rng.range(10, 26), speed: rain.streakSpeed * weather.rng.range(0.8, 1.2),
    });
  }
  weather.rainDrops.length = Math.min(weather.rainDrops.length, want);
  for (const d of weather.rainDrops) {
    d.y += d.speed * dt;
    d.x -= d.speed * 0.18 * dt; // wind slants the rain
    if (d.y > 1030) { d.y = -30; d.x = weather.rng.range(0, 1150); }
  }
}

// Kick up a mud splash (boot through a patch, ball skidding through mud).
export function addSplash(weather, x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    weather.splash.push({
      x, y,
      vx: weather.rng.range(-60, 60), vy: weather.rng.range(-90, -10),
      life: weather.rng.range(0.3, 0.7), max: 0.7,
      r: weather.rng.range(2, 5),
    });
  }
}

export function updateSplash(weather, dt) {
  for (const s of weather.splash) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; s.life -= dt;
  }
  weather.splash = weather.splash.filter((s) => s.life > 0);
}

// Table the rest of the game reads: friction, grip, player damping.
export function rainTable(state) { return RAIN[state]; }
export function rainLabel(state) { return RAIN[state].label; }
export function rainStates() { return RAIN_ORDER.slice(); }

// One-line tactical advice for a rain state, used by the commentator
// when the weather turns mid-match.
export function weatherAdvice(state) {
  switch (state) {
    case 'dry':
      return 'The pitch is drying — long balls are on again.';
    case 'drizzle':
      return 'Light rain: grip is fine, but the ball runs a touch long.';
    case 'downpour':
      return 'Heavy rain: pass early, the wet ball skids farther.';
    case 'storm':
      return 'Storm: keep it short, aim wide, expect the unexpected.';
    default:
      return 'The weather is doing something. Watch the ball.';
  }
}

// How much the ball will skid in this rain, 0 (dry grip) to 1 (ice rink).
export function skidFactor(state) {
  const f = RAIN[state].friction;
  return Math.round((1 - f / RAIN.dry.friction) * 100) / 100;
}

// Is the pitch getting heavier? True once rain has soaked in.
export function pitchIsHeavy(weather) {
  const deep = weather.mud.filter((m) => m.depth > 0.8).length;
  return deep >= Math.ceil(weather.mud.length / 2);
}
