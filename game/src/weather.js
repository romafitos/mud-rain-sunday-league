// weather.js — rain / mud model: friction + grip tables per rain state,

import { RAIN, RAIN_ORDER, MUD, WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX, PITCH } from './config.js';
import { createRng } from './rng.js';

export function createWeather(seed, initial) {
  const rng = createRng(seed);
  const mud = [];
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
      depth: rng.range(0.5, 1),
    });
  }
  return {
    state: initial || 'downpour',
    timer: rng.range(WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX),
    mud,
    rainDrops: [],
    splash: [],
    rng,
    forecast: null,
  };
}

export function makeForecast(weather, rng) {
  const cur = RAIN[weather.state];
  const next = rng.pick(cur.next);
  weather.forecast = { now: weather.state, next, then: rng.pick(RAIN[next].next) };
  return weather.forecast;
}

export function inMud(weather, x, y) {
  for (const m of weather.mud) {
    const dx = x - m.x, dy = y - m.y;
    if (dx * dx + dy * dy < m.r * m.r) return m;
  }
  return null;
}

export function updateWeather(weather, dt) {
  weather.timer -= dt;
  if (weather.timer <= 0) {
    const cur = RAIN[weather.state];
    const next = weather.rng.pick(cur.next);
    weather.state = next;
    weather.timer = weather.rng.range(WEATHER_CHANGE_MIN, WEATHER_CHANGE_MAX);
    return next;
  }
  const rain = RAIN[weather.state];
  if (rain.mudGrow > 0) {
    for (const m of weather.mud) m.depth = Math.min(1, m.depth + rain.mudGrow * dt * 0.02);
  }
  return null;
}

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
    d.x -= d.speed * 0.18 * dt;
    if (d.y > 1030) { d.y = -30; d.x = weather.rng.range(0, 1150); }
  }
}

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


