// main.js — boot, fixed-timestep loop (60 Hz), screen state machine,
// human input, save/load, deterministic ?shot= states for screenshots.
//
// Screens: menu | select | cup | match | pause | fulltime | penalties.
// The match itself lives in match.js; this file wires input to it.

import { CANVAS_W, CANVAS_H, DT, PITCH, SAVE_KEYS, RAIN } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, updateMatch, doPass, doShoot, doTackle, setMessage, setBanner, resolvePenalty, advancePenalty, startPenalties, endMatch, onGoalScored } from './match.js';
import { drawGame } from './render.js';
import { drawMenu, drawSelect, drawPause, drawFulltime, drawPenalties, drawCup, drawHelp, loseCauseText, randomTip } from './screens.js';
import { CLUBS, clubById, pickRival, cupDraw } from './data/teams.js';
import { WEATHER_LINES } from './data/names.js';
import { createRng } from './rng.js';
import { choosePassTarget } from './teamAI.js';
import { moveByInput, chargeShot } from './player.js';
import { crowdGoal } from './crowd.js';
import { createCommentary, commentaryUpdate } from './commentary.js';
import { createWeather, makeForecast, updateRainDrops } from './weather.js';
import { dist } from './physics.js';
import { createPitchFx, updatePitchFx, seedShotFx } from './pitchfx.js';
import { createCamera, updateCamera, goalCam, lockGoalCam } from './camera.js';

// Forecast shown on the select screen: what the weather may do.
function previewForecast() {
  const w = createWeather(99 + S.selectIndex, 'downpour');
  return makeForecast(w, w.rng);
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- State ------------------------------------------------------------
const S = {
  screen: 'menu',
  mode: 'friendly',        // friendly | cup | penalties
  match: null,
  ball: null,
  weather: null,
  crowd: null,
  rng: createRng(20261207),
  controlled: null,
  audio: createAudio(),
  input: createInput(canvas),
  settings: { muted: false, mode: 'friendly' },
  menuIndex: 0,
  menuItems: [
    { label: 'KICK OFF — FRIENDLY', mode: 'friendly' },
    { label: 'VILLAGE CUP (4 TEAMS)', mode: 'cup' },
    { label: 'PENALTY SHOOTOUT', mode: 'penalties' },
  ],
  selectIndex: 0,
  forecast: null,
  cup: null,
  cupLine: '',
  shake: 0,
  tip: '',
  frozen: false,           // deterministic ?shot= states stop the sim
  shot: null,
  help: false,
  charging: false,
  prevRain: null,
  fx: createPitchFx(),      // boot prints, spray (visual only)
  cam: createCamera(),      // wide view; GOAL CAM on goals
};

S.pass = (p, t, r) => doPass(S, p, t, r);
S.shoot = (p, power, r) => doShoot(S, p, power, r);
S.tackle = (p, x, y) => doTackle(S, p, x, y);
S.saveTournamentProgress = saveCup;

// ---- Save / load (localStorage, try/catch fallback) --------------------
function loadSettings() {
  try {
    const raw = localStorage.getItem(SAVE_KEYS.settings);
    if (raw) Object.assign(S.settings, JSON.parse(raw));
  } catch (e) { /* storage unavailable: play with defaults */ }
  S.mode = S.settings.mode || 'friendly';
  if (S.settings.muted) S.audio.toggleMute();
}
function saveSettings() {
  try {
    localStorage.setItem(SAVE_KEYS.settings, JSON.stringify(S.settings));
  } catch (e) { /* ignore */ }
}
function loadCup() {
  try {
    const raw = localStorage.getItem(SAVE_KEYS.tournament);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return null;
}
function saveCup() {
  if (!S.cup) return;
  try {
    localStorage.setItem(SAVE_KEYS.tournament, JSON.stringify(S.cup));
  } catch (e) { /* ignore */ }
}
function clearCup() {
  try { localStorage.removeItem(SAVE_KEYS.tournament); } catch (e) { /* ignore */ }
}

// ---- Match start --------------------------------------------------------
function startMatch(homeId, awayId, seed) {
  const home = clubById(homeId);
  const away = clubById(awayId);
  createMatch(S, home, away, { seed: seed || (20261207 + Math.floor(Math.random() * 1000)) });
  S.commentary = createCommentary(S.rng);
  S.forecast = S.weather.forecast;
  S.prevRain = S.weather.state;
  S.fx = createPitchFx();
  S.cam = createCamera();
  S.audio.startRain();
  S.audio.setRainLevel(RAIN[S.weather.state].rainDraw / 260);
  S.screen = 'match';
  S.tip = randomTip(S.rng);
}

function startFriendly() {
  const home = CLUBS[S.selectIndex];
  const away = pickRival(home, S.rng);
  startMatch(home.id, away.id);
}

function startCupMatch() {
  const cup = S.cup;
  const game = cup.games[cup.next];
  if (!game) return;
  S.mode = 'cup';
  startMatch(game.homeId, game.awayId);
}

function newCup() {
  const home = CLUBS[S.selectIndex];
  const draw = cupDraw(home, S.rng);
  S.cup = {
    playerClub: home.id,
    teams: draw.map((c) => c.id),
    games: [
      { home: draw[0].name, away: draw[1].name, homeId: draw[0].id, awayId: draw[1].id, done: false, score: null, winner: null },
      { home: draw[2].name, away: draw[3].name, homeId: draw[2].id, awayId: draw[3].id, done: false, score: null, winner: null },
      { home: null, away: null, homeId: null, awayId: null, done: false, score: null, winner: null },
    ],
    next: 0,
    champion: null,
  };
  saveCup();
  S.screen = 'cup';
}

function advanceCup() {
  const cup = S.cup;
  const m = S.match;
  const game = cup.games[cup.next];
  game.done = true;
  game.score = [m.score[0], m.score[1]];
  const winnerClub = m.winner === 0 ? m.homeClub : m.awayClub;
  game.winner = winnerClub.name;
  if (cup.next === 0) {
    // Final pairs the two semi winners: store winner as finalist 1.
    cup.finalists = cup.finalists || [];
    cup.finalists.push(winnerClub.id);
    cup.next = 1;
    S.cupLine = `${winnerClub.name} through to the next round!`;
  } else if (cup.next === 1) {
    cup.finalists.push(winnerClub.id);
    const f1 = clubById(cup.finalists[0]);
    const f2 = clubById(cup.finalists[1]);
    cup.games[2] = { home: f1.name, away: f2.name, homeId: f1.id, awayId: f2.id, done: false, score: null, winner: null };
    cup.next = 2;
    S.cupLine = `THE FINAL: ${f1.name} v ${f2.name}!`;
  } else {
    cup.champion = winnerClub.name;
    S.cupLine = `🏆 ${winnerClub.name} WIN THE VILLAGE CUP!`;
    clearCup();
    S.cup = null;
  }
  saveCup();
}

// ---- Deterministic ?shot= states (screenshots) --------------------------
function setupShot(shot) {
  S.shot = shot;
  S.frozen = true;
  if (shot === 'select') {
    S.screen = 'select';
    S.selectIndex = 0;
    S.forecast = { now: 'downpour', next: 'storm', then: 'drizzle' };
    return;
  }
  // A match scene for kickoff / goal / fulltime.
  const home = CLUBS[0], away = CLUBS[3];
  createMatch(S, home, away, { seed: 777, rain: 'downpour' });
  S.screen = 'match';
  S.match.phase = 'play';
  S.match.clock = 754; // 12:34, first half
  S.audio.startRain();
  S.fx = createPitchFx();
  S.cam = createCamera();

  if (shot === 'kickoff') {
    // Attacking move in the downpour: ball mid-pass with a trail.
    const m = S.match;
    m.clock = 84; // 01:24, inside the 3-minute first half
    const fwd = m.teams[0][5];
    fwd.x = PITCH.x + PITCH.w * 0.62; fwd.y = PITCH.y + PITCH.h * 0.42;
    const fwd2 = m.teams[0][6];
    fwd2.x = PITCH.x + PITCH.w * 0.78; fwd2.y = PITCH.y + PITCH.h * 0.62;
    const mid = m.teams[0][3];
    mid.x = PITCH.x + PITCH.w * 0.5; mid.y = PITCH.y + PITCH.h * 0.5;
    S.ball.owner = null;
    S.ball.x = PITCH.x + PITCH.w * 0.68;
    S.ball.y = PITCH.y + PITCH.h * 0.52;
    S.ball.vx = 420; S.ball.vy = 60;
    S.ball.trail = [];
    for (let i = 0; i < 14; i++) {
      S.ball.trail.push({ x: S.ball.x - i * 22, y: S.ball.y - i * 3, z: 0 });
    }
    S.controlled = fwd;
    fwd.vx = 160; fwd.vy = 40; fwd.legPhase = 1.2;
    fwd2.vx = 120; fwd2.vy = -30; fwd2.legPhase = 2.6;
    mid.vx = 90; mid.vy = 10; mid.legPhase = 0.4;
    const chaser = m.teams[1][3];
    chaser.x = PITCH.x + PITCH.w * 0.6; chaser.y = PITCH.y + PITCH.h * 0.47;
    chaser.vx = 140; chaser.vy = 20; chaser.legPhase = 2.0;
    setBanner(S, '', '', 0);
    S.match.banner = null;
    seedShotFx(S.fx, S, 'kickoff');
    return;
  }

  if (shot === 'goalcam') {
    // GOAL CAM: the net bulging, the keeper beaten at full stretch, the
    // scorer wheeling away in the rain. Camera frozen at full zoom.
    const m = S.match;
    m.score = [2, 1];
    m.stats.shots = [6, 4]; m.stats.onTarget = [4, 2];
    m.clock = 151; // 02:31, second half
    m.half = 2;
    const gx = PITCH.x + PITCH.w, gy = PITCH.y + PITCH.h / 2;
    const scorer = m.teams[0][5];
    scorer.goals = 2;
    scorer.x = gx - 120; scorer.y = gy + 48;
    scorer.state = 'celebrate'; scorer.stateT = 0.4;
    scorer.facing = Math.PI; scorer._mudT = 5;
    const keeper = m.teams[1][0];
    keeper.x = gx - 26; keeper.y = gy - 40;
    keeper.state = 'dive'; keeper.vx = -60; keeper.vy = -200;
    const def = m.teams[1][1];
    def.x = gx - 70; def.y = gy + 4; def.facing = 0; def.vx = 60; def.vy = 0; def.legPhase = 2.2;
    const mate = m.teams[0][6];
    mate.x = gx - 200; mate.y = gy - 30; mate.vx = 150; mate.vy = 20; mate.legPhase = 0.9; mate.state = 'celebrate';
    S.ball.x = gx + 20; S.ball.y = gy + 30; S.ball.z = 0;
    S.ball.owner = null; S.ball.vx = 0; S.ball.vy = 0;
    S.ball.trail = [];
    for (let i = 0; i < 12; i++) S.ball.trail.push({ x: S.ball.x - 24 - i * 18, y: S.ball.y + 4 + i * 4, z: Math.max(0, 10 - i) });
    crowdGoal(S.crowd, 0);
    S.crowd.waveT = 999;
    seedShotFx(S.fx, S, 'goalcam');
    lockGoalCam(S.cam, gx - 110, gy + 4);
    S.cam.label = m.homeClub.short + ' 2 – 1 ' + m.awayClub.short + '   ·   ' + scorer.name.toUpperCase() + " 47'";
    S.match.banner = null;
    return;
  }

  if (shot === 'goal') {
    const m = S.match;
    m.score = [1, 0];
    // Stats must reconcile with the goal: it came from a shot on target,
    // after ~90s of play (clock 01:30), so possession sums to 90s.
    m.stats.shots = [1, 0];
    m.stats.onTarget = [1, 0];
    m.stats.tackles = [1, 0];
    m.stats.possession = [55, 35];
    m.clock = 1530 % 180; // 02:30 into the half
    const scorer = m.teams[0][5];
    scorer.goals = 1;
    scorer.x = PITCH.x + PITCH.w * 0.86; scorer.y = PITCH.y + PITCH.h * 0.4;
    scorer.state = 'celebrate'; scorer.stateT = 0.5;
    S.ball.x = PITCH.x + PITCH.w + 4; S.ball.y = PITCH.y + PITCH.h / 2 - 10;
    S.ball.owner = null; S.ball.vx = 0; S.ball.vy = 0;
    crowdGoal(S.crowd, 0);
    S.crowd.waveT = 999; // frozen wave for the shot
    setBanner(S, 'GOAL!', `${scorer.name} — ${m.homeClub.short} 1 : 0 ${m.awayClub.short}`, 999);
    return;
  }

  if (shot === 'fulltime') {
    const m = S.match;
    m.score = [2, 1];
    m.stats.shots = [14, 9];
    m.stats.passes = [120, 98];
    m.stats.passesOk = [96, 71];
    m.stats.tackles = [11, 8];
    m.stats.saves = [3, 5];
    m.stats.possession = [132, 96];
    m.teams[0][5].goals = 2;
    m.teams[0][5].tackles = 6;
    m.teams[1][6].goals = 1;
    S.screen = 'fulltime';
    m.phase = 'fulltime';
    m.winner = 0;
    m.loseCause = 'You won the mud. The village sings tonight.';
    m.motm = m.teams[0][5];
    S.match.banner = null;
    return;
  }
}

// ---- Human input during a match ------------------------------------------
function humanPassTarget() {
  const m = S.match;
  const carrier = S.controlled;
  if (!carrier || S.ball.owner !== carrier) return null;
  // Mouse click: pass to the teammate nearest the click.
  if (S.input.mouse.down) {
    let best = null, bestD = Infinity;
    for (const t of m.teams[0]) {
      if (t === carrier || t.role === 'GK') continue;
      const d = dist(t.x, t.y, S.input.mouse.x, S.input.mouse.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    if (best) return best;
  }
  return choosePassTarget(carrier, m.teams[0], m.teams[1], true, S.rng);
}

function updateHuman(dt) {
  const input = S.input;
  const m = S.match;
  if (!m || (m.phase !== 'play' && m.phase !== 'extratime' && m.phase !== 'setplay')) return;
  const p = S.controlled;
  if (!p) return;

  // Movement.
  const mv = input.moveVector();
  const sprinting = input.keys.has('sprint') && (mv.x !== 0 || mv.y !== 0);
  moveByInput(p, mv.x, mv.y, sprinting, dt, 1);

  // Pass (Space) or click-to-pass.
  if (input.wasPressed('pass') || input.wasClicked()) {
    if (m.phase === 'setplay') {
      m.setPlayT = 99; // play the set piece now
    } else {
      const target = humanPassTarget();
      if (target) S.pass(p, target, S.rng);
    }
  }
  // Shoot: hold X to charge, release to fire.
  if (input.keys.has('shoot') && S.ball.owner === p) {
    S.charging = true;
    chargeShot(p, dt, true);
  } else if (S.charging) {
    S.charging = false;
    if (S.ball.owner === p) S.shoot(p, Math.max(0.3, p.shootCharge), S.rng);
  }
  // Slide tackle.
  if (input.wasPressed('tackle')) {
    S.tackle(p, S.ball.x, S.ball.y);
  }
  // Pause / restart / mute.
  if (input.wasPressed('pause')) { S.screen = 'pause'; S.audio.click(); }
  if (input.wasPressed('restart')) { startMatch(m.homeClub.id, m.awayClub.id); }
  if (input.wasPressed('mute')) {
    S.settings.muted = S.audio.toggleMute();
    saveSettings();
  }
}

// ---- Screen input ---------------------------------------------------------
function updateScreenInput() {
  const input = S.input;
  if (S.screen === 'menu') {
    if (input.wasPressed('help')) { S.help = !S.help; S.audio.click(); return; }
    if (S.help) return;
    if (input.wasPressed('down')) S.menuIndex = (S.menuIndex + 1) % S.menuItems.length;
    if (input.wasPressed('up')) S.menuIndex = (S.menuIndex - 1 + S.menuItems.length) % S.menuItems.length;
    if (input.wasPressed('confirm') || input.wasPressed('pass')) {
      const item = S.menuItems[S.menuIndex];
      S.audio.unlock();
      S.audio.click();
      if (item.mode === 'cup') { S.mode = 'cup'; S.screen = 'select'; S.forecast = previewForecast(); }
      else if (item.mode === 'penalties') {
        S.mode = 'penalties';
        const home = CLUBS[0];
        const away = pickRival(home, S.rng);
        createMatch(S, home, away, { seed: 4242, rain: 'drizzle' });
        startPenalties(S);
        S.screen = 'match';
      } else { S.mode = 'friendly'; S.screen = 'select'; S.forecast = previewForecast(); }
    }
    return;
  }
  if (S.screen === 'select') {
    if (input.wasPressed('down')) S.selectIndex = Math.min(7, S.selectIndex + 2);
    if (input.wasPressed('up')) S.selectIndex = Math.max(0, S.selectIndex - 2);
    if (input.wasPressed('left')) S.mode = 'friendly';
    if (input.wasPressed('right')) S.mode = 'cup';
    if (input.wasPressed('confirm') || input.wasPressed('pass')) {
      S.audio.unlock();
      S.audio.click();
      S.settings.mode = S.mode;
      saveSettings();
      if (S.mode === 'cup') newCup();
      else startFriendly();
    }
    return;
  }
  if (S.screen === 'cup') {
    if (input.wasPressed('confirm') || input.wasPressed('pass')) startCupMatch();
    return;
  }
  if (S.screen === 'pause') {
    if (input.wasPressed('pause') || input.wasPressed('confirm')) S.screen = 'match';
    if (input.wasPressed('restart')) startMatch(S.match.homeClub.id, S.match.awayClub.id);
    return;
  }
  if (S.screen === 'fulltime') {
    if (input.wasPressed('restart')) {
      if (S.mode === 'cup' && S.cup) { advanceCup(); S.screen = 'cup'; }
      else startMatch(S.match.homeClub.id, S.match.awayClub.id);
    }
    if (input.wasPressed('confirm')) {
      if (S.mode === 'cup' && S.cup) { advanceCup(); S.screen = 'cup'; }
      else S.screen = 'menu';
    }
    return;
  }
  if (S.screen === 'match' && S.match && S.match.phase === 'penalties') {
    const pen = S.match.penalties;
    if (pen.state === 'aim') {
      if (input.wasPressed('left')) pen.aim = Math.max(-1, pen.aim - 1);
      if (input.wasPressed('right')) pen.aim = Math.min(1, pen.aim + 1);
      if (input.keys.has('shoot')) pen.power = Math.min(1, pen.power + 0.02);
      if (input.wasPressed('confirm') || input.wasPressed('pass')) {
        resolvePenalty(S);
      }
    } else if (pen.state === 'result') {
      pen.resultT += DT;
      if (pen.resultT > 1.6 || input.wasPressed('confirm') || input.wasPressed('pass')) {
        advancePenalty(S);
      }
    }
    if (input.wasPressed('restart')) startMatch(S.match.homeClub.id, S.match.awayClub.id);
  }
}

// ---- Main loop -------------------------------------------------------------
let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25; // tab was hidden: don't spiral
  acc += elapsed;
  tick();
}

// Run every whole fixed step owed, then draw one frame.
function tick() {
  while (acc >= DT) {
    acc -= DT;
    updateScreenInput();
    if (S.screen === 'match' && S.match) {
      if (!S.frozen) {
        updateHuman(DT);
        const prevScore = S.match.score[0] + S.match.score[1];
        updateMatch(S, DT);
        if (S.commentary) commentaryUpdate(S, S.commentary, DT);
        if (S.match.score[0] + S.match.score[1] > prevScore) {
          S.shake = 14;
          goalCam(S.cam, S.ball);
          S.cam.label = S.match.homeClub.short + ' ' + S.match.score[0] + ' : ' + S.match.score[1] + ' ' + S.match.awayClub.short;
        }
        updatePitchFx(S.fx, S, DT);
        updateCamera(S.cam, DT);
        // Weather change announcement.
        if (S.weather && S.prevRain && S.weather.state !== S.prevRain) {
          setMessage(S, WEATHER_LINES[S.weather.state], 4);
          S.prevRain = S.weather.state;
        }
        // Match ended: show the full-time screen.
        if (S.match.phase === 'fulltime' && S.screen === 'match') {
          if (S.mode === 'cup' && S.cup) {
            // Cup progress is advanced from the full-time screen.
          }
          S.screen = 'fulltime';
          S.match.loseCause = loseCauseText(S);
        }
      } else {
        updateRainDrops(S.weather, DT);
      }
    }
    S.input.endFrame();
  }

  // Render.
  if (S.screen === 'menu') { drawMenu(ctx, S); if (S.help) drawHelp(ctx, S); }
  else if (S.screen === 'select') drawSelect(ctx, S);
  else if (S.screen === 'cup') drawCup(ctx, S);
  else if (S.screen === 'pause') { drawGame(ctx, S); drawPause(ctx, S); }
  else if (S.screen === 'fulltime') drawFulltime(ctx, S);
  else if (S.screen === 'match' && S.match) {
    if (S.match.phase === 'penalties') drawPenalties(ctx, S);
    else drawGame(ctx, S);
  } else drawMenu(ctx, S);
}

// ---- Boot ------------------------------------------------------------------
loadSettings();
S.tip = randomTip(S.rng);
S.input.enableTouch();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(shot);
// Debug / test handle (read-only from the outside; the game never reads it).
window.__MUD = S;

// Text view of the game for automated play-tests (develop-web-game loop).
// Coordinates: canvas pixels, origin top-left, x right, y down.
window.render_game_to_text = () => {
  const m = S.match;
  const out = { screen: S.screen, coords: 'canvas px, origin top-left, +x right, +y down' };
  if (m) {
    out.phase = m.phase; out.half = m.half; out.clock = Math.round(m.clock);
    out.score = m.score.slice();
    out.rain = S.weather ? S.weather.state : null;
    out.camera = S.cam ? { mode: S.cam.mode, zoom: +S.cam.zoom.toFixed(2) } : null;
    out.ball = { x: Math.round(S.ball.x), y: Math.round(S.ball.y), z: Math.round(S.ball.z || 0),
      owner: S.ball.owner ? S.ball.owner.name : null };
    out.controlled = S.controlled ? { name: S.controlled.name, x: Math.round(S.controlled.x), y: Math.round(S.controlled.y),
      stamina: Math.round(S.controlled.stamina) } : null;
    out.players = [...m.teams[0], ...m.teams[1]].map((p) => ({ t: p.team, n: p.number, role: p.role,
      x: Math.round(p.x), y: Math.round(p.y), state: p.state }));
    out.fx = S.fx ? { prints: S.fx.prints.length, spray: S.fx.spray.length } : null;
    if (m.penalties) out.penalties = { state: m.penalties.state, score: m.penalties.score };
  }
  return JSON.stringify(out);
};

// Deterministic stepping for tests: advance N fixed 60 Hz steps and draw.
// The normal rAF loop keeps running; this simply feeds it time.
window.advanceTime = (ms) => {
  acc += Math.max(0, ms) / 1000;
  tick();
};
window.addEventListener('pointerdown', () => S.audio.unlock(), { once: true });
window.addEventListener('keydown', () => S.audio.unlock(), { once: true });
requestAnimationFrame(frame);
