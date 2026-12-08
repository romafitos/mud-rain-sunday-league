// main.js — boot, fixed-timestep loop (60 Hz), screen state machine,

import { CANVAS_W, CANVAS_H, DT, PITCH, SAVE_KEYS, RAIN } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, updateMatch, doPass, doShoot, doTackle, setMessage, setBanner, resolvePenalty, advancePenalty, startPenalties, endMatch, onGoalScored, awardFoul } from './match.js';
import { drawGame } from './render.js';
import { screenToWorld } from './broadcast.js';
import { drawMenu, drawSelect, drawPause, drawFulltime, drawPenalties, drawCup, drawHelp, loseCauseText, randomTip } from './screens.js';
import { drawSeasonTable, drawChampions } from './seasonScreens.js';
import {
  createSeason, nextPlayerFixture, roundFixtures, simulateFixture,
  recordPlayerMatch, simulateRound, seasonTable, clearServedBans,
  bannedForMatchday, SEASON_MATCHDAYS,
} from './season.js';
import { CLUBS, clubById, pickRival, cupDraw } from './data/teams.js';
import { WEATHER_LINES } from './data/names.min.js';
import { createRng, hashSeed } from './rng.js';
import { choosePassTarget } from './teamAI.js';
import { moveByInput, chargeShot, placeAtSlot } from './player.js';
import { crowdGoal } from './crowd.js';
import { createCommentary, commentaryUpdate } from './commentary.js';
import { createWeather, makeForecast, updateRainDrops } from './weather.js';
import { dist } from './physics.js';
import { createPitchFx, updatePitchFx, seedShotFx } from './pitchfx.js';
import { createCamera, updateCamera, goalCam, lockGoalCam } from './camera.js';

function previewForecast() {
  const w = createWeather(99 + S.selectIndex, 'downpour');
  return makeForecast(w, w.rng);
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hintEl = document.getElementById('hint');

const S = {
  screen: 'menu',
  mode: 'friendly',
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
    { label: 'SUNDAY LEAGUE SEASON — 14 MATCHDAYS', mode: 'season' },
  ],
  selectIndex: 0,
  forecast: null,
  cup: null,
  cupLine: '',
  season: null,
  seasonLine: '',
  shake: 0,
  tip: '',
  frozen: false,
  view: 'broadcast',
  shot: null,
  help: false,
  charging: false,
  prevRain: null,
  fx: createPitchFx(),
  cam: createCamera(),
};

S.pass = (p, t, r) => doPass(S, p, t, r);
S.shoot = (p, power, r) => doShoot(S, p, power, r);
S.tackle = (p, x, y) => doTackle(S, p, x, y);
S.saveTournamentProgress = saveCup;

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

function startMatch(homeId, awayId, opts = {}) {
  const home = clubById(homeId);
  const away = clubById(awayId);
  const seed = typeof opts === 'number' ? opts : opts.seed;
  createMatch(S, home, away, {
    seed: seed || (20261207 + Math.floor(Math.random() * 1000)),
    squads: typeof opts === 'object' ? opts.squads : undefined,
  });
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

function saveSeason() {
  if (!S.season) return;
  try {
    localStorage.setItem(SAVE_KEYS.season, JSON.stringify(S.season));
  } catch (e) { /* ignore */ }
}

function loadSeason() {
  try {
    const raw = localStorage.getItem(SAVE_KEYS.season);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.fixtures) || s.fixtures.length !== 56 || s.done) return null;
    return s;
  } catch (e) { /* ignore */ }
  return null;
}

function clearSeasonSave() {
  try { localStorage.removeItem(SAVE_KEYS.season); } catch (e) { /* ignore */ }
}

function refreshSeasonMenuItem() {
  const item = S.menuItems[3];
  if (!item) return;
  item.label = S.season && !S.season.done
    ? `CONTINUE SEASON — MD ${S.season.matchday}/14`
    : 'SUNDAY LEAGUE SEASON — 14 MATCHDAYS';
}

function newSeason(club) {
  const seed = 20261208 + (hashSeed(club.id) % 997);
  S.season = createSeason(club.id, seed);
  saveSeason();
  refreshSeasonMenuItem();
  S.screen = 'season';
}

function startSeasonMatch() {
  const season = S.season;
  const fixture = nextPlayerFixture(season);
  if (!fixture) return;
  const oppId = fixture.homeId === season.playerClub ? fixture.awayId : fixture.homeId;
  season.currentFixture = fixture;
  S.mode = 'season';
  // You always play as the left-hand side (team 0); the result is
  // recorded against the fixture's true home/away in advanceSeason.
  startMatch(season.playerClub, oppId, {
    seed: season.seed + season.matchday * 131,
    squads: season.squads,
  });
  applySeasonBans(S);
  S.screen = 'match';
}

// A player on 3 yellows sits out this matchday: swap in a sub from
// the bench so the ban is visible in the starting XI, not just a list.
function applySeasonBans(S) {
  const season = S.season, m = S.match;
  const applied = [];
  for (let ti = 0; ti < 2; ti++) {
    const club = ti === 0 ? m.homeClub : m.awayClub;
    const team = m.teams[ti];
    for (let i = 0; i < team.length; i++) {
      const p = team[i];
      if (!bannedForMatchday(season, club.id, p.number, season.matchday)) continue;
      const sub = m.subs[ti].shift();
      if (!sub) continue;
      sub.homeX = p.homeX; sub.homeY = p.homeY; sub.index = p.index;
      sub.stamina = 100; sub.state = 'idle'; sub.stateT = 0;
      placeAtSlot(sub, ti);
      team[i] = sub;
      if (S.controlled === p) S.controlled = sub;
      applied.push(`${p.name} (${club.short} #${p.number})`);
    }
  }
  if (applied.length) {
    setMessage(S, `SUSPENDED — ${applied.join('; ')} miss MD ${season.matchday} (3 yellows)`, 6);
    S.seasonLine = applied.join('; ');
  }
}

function advanceSeason(S) {
  const season = S.season, m = S.match;
  const fixture = season.currentFixture || nextPlayerFixture(season);
  if (!fixture) { S.screen = 'season'; return; }
  const homeGoals = fixture.homeId === season.playerClub ? m.score[0] : m.score[1];
  const awayGoals = fixture.homeId === season.playerClub ? m.score[1] : m.score[0];
  recordPlayerMatch(season, fixture, homeGoals, awayGoals);
  simulateRound(season, season.matchday);
  clearServedBans(season);
  season.currentFixture = null;
  if (season.matchday >= SEASON_MATCHDAYS) {
    season.done = true;
    season.champion = seasonTable(season)[0].club.id;
    clearSeasonSave();
    S.screen = 'champions';
  } else {
    season.matchday += 1;
    saveSeason();
    refreshSeasonMenuItem();
    S.screen = 'season';
  }
}

// A mid-season state for screenshots: rounds before `matchday`
// fully played (all four fixtures each round, scorers counted).
function demoSeason(matchday) {
  const season = createSeason('mudlarks', 20261208);
  const last = Math.min(matchday, SEASON_MATCHDAYS);
  for (let md = 1; md < last; md++) {
    season.matchday = md;
    for (const f of roundFixtures(season, md)) simulateFixture(season, f);
  }
  season.matchday = last;
  if (matchday > SEASON_MATCHDAYS) {
    for (const f of roundFixtures(season, SEASON_MATCHDAYS)) {
      if (!f.played) simulateFixture(season, f);
    }
    season.done = true;
    season.champion = seasonTable(season)[0].club.id;
  }
  return season;
}

function setupShot(shot) {
  S.shot = shot;
  S.frozen = true;
  if (shot === 'select') {
    S.screen = 'select';
    S.selectIndex = 0;
    S.forecast = { now: 'downpour', next: 'storm', then: 'drizzle' };
    return;
  }
  if (shot === 'season') {
    S.season = demoSeason(7);
    S.mode = 'season';
    S.screen = 'season';
    return;
  }
  if (shot === 'champions') {
    S.season = demoSeason(15);
    S.mode = 'season';
    S.screen = 'champions';
    return;
  }
  const home = CLUBS[0], away = CLUBS[3];
  createMatch(S, home, away, { seed: 777, rain: 'downpour' });
  S.screen = 'match';
  S.match.phase = 'play';
  S.match.clock = 754;
  S.audio.startRain();
  S.fx = createPitchFx();
  S.cam = createCamera();
  if (shot === 'kickoff' || shot === 'foul') {
    const m = S.match;
    m.clock = 84;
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
    const o = m.officials;
    o.ref.x = S.ball.x - 80; o.ref.y = S.ball.y + 92; o.ref.vx = 60; o.ref.legPhase = 1.7; o.ref.facing = 0;
    o.ar[0].x = S.ball.x + 40;
    m.chain = 3;
    fwd.x = S.ball.x + 26; fwd.y = S.ball.y - 64;
    if (shot === 'foul') {
      S.view = 'wide';
      o.ref.vx = 0; o.ref.x = fwd.x - 40; o.ref.y = fwd.y + 30;
      o.card = { name: chaser.name, t: 999 };
      chaser.x = fwd.x - 30; chaser.y = fwd.y + 6;
      S.crowd.waveT = 999; S.crowd.waveTeam = 0;
      setBanner(S, 'FOUL!', `Late slide from behind — ${chaser.name}`, 999);
    }
    if (shot === 'kickoff') {
      // The cover: a league match, so the season chip (MD + league
      // position) is visible on the TV scoreboard card.
      S.mode = 'season';
      S.season = demoSeason(3);
    }
    return;
  }
  if (shot === 'goalcam') {
    S.view = 'wide';
    const m = S.match;
    m.score = [2, 1];
    m.stats.shots = [6, 4]; m.stats.onTarget = [4, 2];
    m.clock = 151;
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
    m.stats.shots = [1, 0];
    m.stats.onTarget = [1, 0];
    m.stats.tackles = [1, 0];
    m.stats.possession = [55, 35];
    m.clock = 1530 % 180;
    const scorer = m.teams[0][5];
    scorer.goals = 1;
    scorer.x = PITCH.x + PITCH.w * 0.86; scorer.y = PITCH.y + PITCH.h * 0.4;
    scorer.state = 'celebrate'; scorer.stateT = 0.5;
    S.ball.x = PITCH.x + PITCH.w + 4; S.ball.y = PITCH.y + PITCH.h / 2 - 10;
    S.ball.owner = null; S.ball.vx = 0; S.ball.vy = 0;
    crowdGoal(S.crowd, 0);
    S.crowd.waveT = 999;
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

function humanPassTarget() {
  const m = S.match;
  const carrier = S.controlled;
  if (!carrier || S.ball.owner !== carrier) return null;
  if (S.input.mouse.down) {
    let best = null, bestD = Infinity;
    for (const t of m.teams[0]) {
      if (t === carrier || t.role === 'GK') continue;
      const w = S.view === 'broadcast' ? screenToWorld(S, S.input.mouse.x, S.input.mouse.y) : S.input.mouse;
      const d = dist(t.x, t.y, w.x, w.y);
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
  const mv = input.moveVector();
  const sprinting = input.keys.has('sprint') && (mv.x !== 0 || mv.y !== 0);
  moveByInput(p, mv.x, mv.y, sprinting, dt, 1);
  if (input.wasPressed('pass') || input.wasClicked()) {
    if (m.phase === 'setplay') {
      m.setPlayT = 99;
    } else {
      const target = humanPassTarget();
      if (target) S.pass(p, target, S.rng);
    }
  }
  if (input.keys.has('shoot') && S.ball.owner === p) {
    S.charging = true;
    chargeShot(p, dt, true);
  } else if (S.charging) {
    S.charging = false;
    if (S.ball.owner === p) S.shoot(p, Math.max(0.3, p.shootCharge), S.rng);
  }
  if (input.wasPressed('tackle')) {
    S.tackle(p, S.ball.x, S.ball.y);
  }
  if (input.wasPressed('pause')) { S.screen = 'pause'; S.audio.click(); }
  if (input.wasPressed('view')) { S.view = S.view === 'broadcast' ? 'wide' : 'broadcast'; S.audio.click(); }
  if (input.wasPressed('restart')) { startMatch(m.homeClub.id, m.awayClub.id); }
  if (input.wasPressed('mute')) {
    S.settings.muted = S.audio.toggleMute();
    saveSettings();
  }
}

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
      if (item.mode === 'season') {
        S.audio.unlock();
        S.audio.click();
        if (S.season && !S.season.done) { S.mode = 'season'; S.screen = 'season'; }
        else { S.mode = 'season'; S.screen = 'select'; S.forecast = previewForecast(); }
      } else if (item.mode === 'cup') { S.mode = 'cup'; S.screen = 'select'; S.forecast = previewForecast(); }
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
    const modes = ['friendly', 'cup', 'season'];
    if (input.wasPressed('left')) S.mode = modes[(modes.indexOf(S.mode) + modes.length - 1) % modes.length];
    if (input.wasPressed('right')) S.mode = modes[(modes.indexOf(S.mode) + 1) % modes.length];
    if (input.wasPressed('confirm') || input.wasPressed('pass')) {
      S.audio.unlock();
      S.audio.click();
      S.settings.mode = S.mode;
      saveSettings();
      if (S.mode === 'cup') newCup();
      else if (S.mode === 'season') newSeason(CLUBS[S.selectIndex]);
      else startFriendly();
    }
    return;
  }
  if (S.screen === 'cup') {
    if (input.wasPressed('confirm') || input.wasPressed('pass')) startCupMatch();
    return;
  }
  if (S.screen === 'season') {
    if (input.wasPressed('confirm') || input.wasPressed('pass')) startSeasonMatch();
    if (input.wasPressed('help')) { S.screen = 'menu'; S.audio.click(); }
    return;
  }
  if (S.screen === 'champions') {
    if (input.wasPressed('confirm') || input.wasPressed('pass')) {
      const club = clubById(S.season.playerClub);
      newSeason(club);
    }
    if (input.wasPressed('help')) { S.screen = 'menu'; S.audio.click(); }
    return;
  }
  if (S.screen === 'pause') {
    if (input.wasPressed('pause') || input.wasPressed('confirm')) S.screen = 'match';
    if (input.wasPressed('restart')) startMatch(S.match.homeClub.id, S.match.awayClub.id);
    return;
  }
  if (S.screen === 'fulltime') {
    if (input.wasPressed('restart')) {
      if (S.mode === 'season' && S.season) { advanceSeason(S); return; }
      if (S.mode === 'cup' && S.cup) { advanceCup(); S.screen = 'cup'; }
      else startMatch(S.match.homeClub.id, S.match.awayClub.id);
    }
    if (input.wasPressed('confirm')) {
      if (S.mode === 'season' && S.season) { advanceSeason(S); return; }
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

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  acc += elapsed;
  tick();
}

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
        if (S.weather && S.prevRain && S.weather.state !== S.prevRain) {
          setMessage(S, WEATHER_LINES[S.weather.state], 4);
          S.prevRain = S.weather.state;
        }
        if (S.match.phase === 'fulltime' && S.screen === 'match') {
          if (S.mode === 'cup' && S.cup) {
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
  const tvOn = S.view === 'broadcast' && S.screen === 'match' && S.match && S.match.phase !== 'penalties';
  if (!tvOn && canvas.width !== CANVAS_W) { canvas.width = CANVAS_W; canvas.height = CANVAS_H; }
  hintEl.style.display = tvOn ? 'none' : '';
  if (S.screen === 'menu') { drawMenu(ctx, S); if (S.help) drawHelp(ctx, S); }
  else if (S.screen === 'select') drawSelect(ctx, S);
  else if (S.screen === 'cup') drawCup(ctx, S);
  else if (S.screen === 'season') drawSeasonTable(ctx, S);
  else if (S.screen === 'champions') drawChampions(ctx, S);
  else if (S.screen === 'pause') { drawGame(ctx, S); drawPause(ctx, S); }
  else if (S.screen === 'fulltime') drawFulltime(ctx, S);
  else if (S.screen === 'match' && S.match) {
    if (S.match.phase === 'penalties') drawPenalties(ctx, S);
    else drawGame(ctx, S);
  } else drawMenu(ctx, S);
}

loadSettings();
const savedSeason = loadSeason();
if (savedSeason) { S.season = savedSeason; refreshSeasonMenuItem(); }
S.tip = randomTip(S.rng);
S.input.enableTouch();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) setupShot(shot);
window.__MUD = S;

// Test hook for the season probe: force the referee to award a foul
// (a yellow) for a chosen player, exactly as a late slide would.
window.__MUD_TEST__ = {
  awardFoul: (team, idx) => {
    const m = S.match;
    if (!m) return false;
    awardFoul(S, m.teams[team][idx], m.teams[1 - team][5]);
    return true;
  },
};

window.render_game_to_text = () => {
  const m = S.match;
  const out = { screen: S.screen, coords: 'canvas px, origin top-left, +x right, +y down' };
  if (S.season) {
    out.season = {
      mode: S.mode, matchday: S.season.matchday, playerClub: S.season.playerClub,
      done: S.season.done, champion: S.season.champion,
      fixturesPlayed: S.season.fixtures.filter((f) => f.played).length,
      bans: S.season.bans, cards: S.season.cards,
      scorers: Object.values(S.season.scorers).sort((a, b) => b.goals - a.goals).slice(0, 5),
    };
  }
  if (m) {
    out.phase = m.phase; out.half = m.half; out.clock = Math.round(m.clock);
    out.score = m.score.slice();
    out.rain = S.weather ? S.weather.state : null;
    out.view = S.view;
    out.officials = m.officials ? { ref: { x: Math.round(m.officials.ref.x), y: Math.round(m.officials.ref.y) }, fouls: m.stats.fouls.slice() } : null;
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

window.advanceTime = (ms) => {
  acc += Math.max(0, ms) / 1000;
  tick();
};
window.addEventListener('pointerdown', () => S.audio.unlock(), { once: true });
window.addEventListener('keydown', () => S.audio.unlock(), { once: true });
requestAnimationFrame(frame);
