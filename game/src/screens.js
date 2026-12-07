// screens.js — menu / club select / pause / full-time / penalties /
// tournament bracket / game-over. Every screen is drawn on the same
// canvas, with big flat-vector panels readable at 300 px.

import { CANVAS_W, CANVAS_H, PITCH, COLORS } from './config.js';
import { CLUBS, clubRating } from './data/teams.js';
import { TIPS } from './data/names.js';
import { motmScore } from './player.js';
import { drawFigure, drawDive } from './figures.js';

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 20, 10, 0.92)';
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function title(ctx, text, x, y, size, color) {
  ctx.save();
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 8);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || COLORS.accent;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function button(ctx, x, y, w, h, label, active) {
  ctx.save();
  ctx.fillStyle = active ? COLORS.accent : 'rgba(255,255,255,0.14)';
  ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active ? '#101a10' : '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

// ---- Main menu -------------------------------------------------------
export function drawMenu(ctx, S) {
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // A strip of pitch at the bottom, rain streaks falling.
  ctx.fillStyle = '#2c6b2e';
  ctx.fillRect(0, 700, CANVAS_W, 324);
  ctx.strokeStyle = 'rgba(238,243,228,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 700); ctx.lineTo(CANVAS_W, 700); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = (i * 97) % CANVAS_W, y = (i * 61) % 700;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 22); ctx.stroke();
  }
  title(ctx, 'MUD & RAIN', CANVAS_W / 2, 150, 92);
  title(ctx, 'SUNDAY LEAGUE', CANVAS_W / 2, 250, 92, '#ffffff');
  ctx.save();
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('THE WEATHER IS THE OPPONENT', CANVAS_W / 2, 320);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5ea';
  ctx.fillText('7-a-side village football · rain changes the ball · mud eats your stamina', CANVAS_W / 2, 360);
  ctx.restore();

  const items = S.menuItems;
  items.forEach((item, i) => {
    button(ctx, CANVAS_W / 2 - 220, 430 + i * 72, 440, 56, item.label, S.menuIndex === i);
  });
  ctx.save();
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('WASD move · SPACE pass · X shoot · SHIFT sprint · C slide · P pause · R restart · H how to play', CANVAS_W / 2, 760);
  ctx.fillText(S.tip, CANVAS_W / 2, 792);
  ctx.fillText('8 village clubs · 4 rain states · 12 set plays · 3 stamina zones · penalties', CANVAS_W / 2, 824);
  ctx.restore();
}

// ---- Club select -----------------------------------------------------
export function drawSelect(ctx, S) {
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  title(ctx, 'PICK YOUR VILLAGE CLUB', CANVAS_W / 2, 90, 52);
  ctx.save();
  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('8 clubs · 2×3-minute halves · golden goal · then penalties', CANVAS_W / 2, 130);
  ctx.restore();

  const cols = 2, rows = 4;
  const cw = 440, ch = 150, gapX = 24, gapY = 18;
  const x0 = (CANVAS_W - (cols * cw + gapX)) / 2;
  const y0 = 170;
  CLUBS.forEach((club, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = x0 + col * (cw + gapX), y = y0 + row * (ch + gapY);
    const sel = S.selectIndex === i;
    panel(ctx, x, y, cw, ch);
    if (sel) {
      ctx.save();
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(x - 3, y - 3, cw + 6, ch + 6, 16); ctx.stroke();
      ctx.restore();
    }
    // Kit swatch.
    ctx.save();
    ctx.fillStyle = club.home;
    ctx.beginPath(); ctx.roundRect(x + 18, y + 18, 74, 74, 8); ctx.fill();
    ctx.strokeStyle = club.trim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(club.short, x + 55, y + 56);
    ctx.restore();
    // Name, village, rating bars (name sized to fit, motto truncated).
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(fitText(ctx, club.name, 264), x + 108, y + 34);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(fitText(ctx, club.village + ' · ' + club.motto, 316), x + 108, y + 62);
    drawRatingBar(ctx, 'ATK', club.attack, x + 108, y + 92);
    drawRatingBar(ctx, 'DEF', club.defence, x + 108, y + 114);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('R' + clubRating(club), x + cw - 56, y + 34);
    ctx.restore();
  });

  // Weather forecast for the match.
  const f = S.forecast;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  if (f) {
    ctx.fillText(`MATCH FORECAST: ${f.now.toUpperCase()} now → ${f.next.toUpperCase()} later → ${f.then.toUpperCase()}`, CANVAS_W / 2, 856);
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('↑↓ choose · ENTER kick off · ←→ change mode (Friendly / Village Cup)', CANVAS_W / 2, 894);
  ctx.fillStyle = S.mode === 'cup' ? COLORS.accent : '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(S.mode === 'cup' ? 'MODE: VILLAGE CUP (4 teams, 3 matches)' : 'MODE: FRIENDLY (one match)', CANVAS_W / 2, 930);
  ctx.restore();
}

// Truncate text with an ellipsis so it never overflows its panel.
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}

function drawRatingBar(ctx, label, value, x, y) {  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 44, y - 6, 110, 12);
  ctx.fillStyle = value >= 80 ? '#7ee787' : value >= 74 ? '#ffd23f' : '#ff9f1c';
  ctx.fillRect(x + 44, y - 6, (110 * value) / 100, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(value), x + 162, y);
  ctx.restore();
}

// ---- How to play -------------------------------------------------------
export function drawHelp(ctx, S) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, CANVAS_W / 2 - 340, 130, 680, 700);
  title(ctx, 'HOW TO PLAY', CANVAS_W / 2, 190, 48);
  const lines = [
    ['MOVE', 'WASD or arrow keys. The highlighted player is yours.'],
    ['PASS', 'SPACE passes to the best teammate — or click a teammate.'],
    ['SHOOT', 'Hold X to charge, release to shoot. It curls.'],
    ['SPRINT', 'SHIFT runs faster — but drains stamina, faster in mud.'],
    ['TACKLE', 'C slides in. Miss, and you are out of the play.'],
    ['PAUSE', 'P pauses. R restarts instantly. M mutes.'],
    ['THE RAIN', 'Dry, drizzle, downpour, storm — each changes the ball.'],
    ['THE MUD', 'Brown patches slow you and ruin first touches.'],
    ['STAMINA', 'Fresh, blowing, spent. A spent team concedes late.'],
    ['SET PLAYS', '12 named routines: corners, free kicks, throw-ins.'],
    ['THE MATCH', '2×3-minute halves, golden goal, then penalties.'],
    ['THE CUP', 'Win the 4-team Village Cup across 3 matches.'],
  ];
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach(([head, body], i) => {
    const y = 240 + i * 44;
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(head, CANVAS_W / 2 - 300, y);
    ctx.fillStyle = '#f2f5ea';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(body, CANVAS_W / 2 - 170, y);
  });
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('H or ESC — back to the menu', CANVAS_W / 2, 780);
  ctx.restore();
}

// ---- Pause -----------------------------------------------------------
export function drawPause(ctx, S) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, CANVAS_W / 2 - 260, 300, 520, 380);
  title(ctx, 'PAUSED', CANVAS_W / 2, 360, 56);
  const m = S.match;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(`${m.homeClub.name} ${m.score[0]} : ${m.score[1]} ${m.awayClub.name}`, CANVAS_W / 2, 420);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Rain: ' + S.weather.state.toUpperCase() + '  ·  ' + S.tip, CANVAS_W / 2, 460);
  ctx.fillText('P resume · R restart match · M mute · Q quit to menu', CANVAS_W / 2, 500);
  ctx.fillText('Controls: WASD move · SPACE pass · X shoot (hold to charge)', CANVAS_W / 2, 540);
  ctx.fillText('SHIFT sprint · C slide tackle · click to pass / aim', CANVAS_W / 2, 572);
  ctx.fillText('Settings saved: ' + (S.settings.muted ? 'muted' : 'sound on'), CANVAS_W / 2, 612);
  ctx.restore();
}

// ---- Full-time stats --------------------------------------------------
export function drawFulltime(ctx, S) {
  const m = S.match;
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const won = m.winner === 0;
  title(ctx, won ? 'YOU WON THE MUD!' : (m.winner === 1 ? 'BEATEN IN THE RAIN' : 'A MUDDY DRAW'), CANVAS_W / 2, 100, 56, won ? '#7ee787' : '#ff9f1c');
  ctx.save();
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${m.homeClub.name}  ${m.score[0]} : ${m.score[1]}  ${m.awayClub.name}`, CANVAS_W / 2, 170);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(m.loseCause || '', CANVAS_W / 2, 205);
  ctx.restore();

  // Stats table.
  panel(ctx, 112, 240, 800, 420);
  const rows = statRows(S);
  ctx.save();
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(m.homeClub.short, 220, 280);
  ctx.textAlign = 'right';
  ctx.fillText(m.awayClub.short, 804, 280);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('MATCH STATS', CANVAS_W / 2, 280);
  rows.forEach((r, i) => {
    const y = 330 + i * 52;
    drawStatRow(ctx, r, y);
  });
  ctx.restore();

  // MOTM.
  if (m.motm) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(`★ MAN OF THE MATCH: ${m.motm.name} (#${m.motm.number}) — ${m.motm.goals} goal${m.motm.goals === 1 ? '' : 's'}, ${m.motm.tackles} tackles`, CANVAS_W / 2, 700);
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5ea';
  ctx.fillText('R — instant restart   ·   ENTER — back to menu   ·   ' + (S.mode === 'cup' ? 'Cup progress saved.' : 'Friendly over.'), CANVAS_W / 2, 760);
  if (S.mode === 'cup' && S.cup) {
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(S.cupLine || '', CANVAS_W / 2, 800);
  }
  ctx.restore();
  drawFulltimeScene(ctx, m);
}

// Full-time tableau: a strip of soaked pitch under the stats, the
// winners with arms up and caked in mud, the losers trudging off.
function drawFulltimeScene(ctx, m) {
  const top = 830, h = 170;
  ctx.save();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#2f6b30' : '#367a37';
    ctx.fillRect((CANVAS_W / 8) * i, top, CANVAS_W / 8 + 1, h);
  }
  ctx.fillStyle = 'rgba(107,74,43,0.85)';
  ctx.beginPath(); ctx.ellipse(300, top + 95, 150, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(760, top + 110, 120, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(185,200,210,0.8)';
  ctx.beginPath(); ctx.ellipse(320, top + 98, 60, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, top + 8); ctx.lineTo(CANVAS_W, top + 8); ctx.stroke();
  // Rain over the strip (fixed streaks: the still frame stays identical).
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 149) % CANVAS_W, y = top + ((i * 61) % (h - 20));
    ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 16);
  }
  ctx.stroke();
  const winT = m.winner === 1 ? 1 : 0;
  const winners = m.teams[winT].slice(0, 7);
  const losers = m.teams[1 - winT].slice(1, 5);
  const wClub = winT === 0 ? m.homeClub : m.awayClub;
  const lClub = winT === 0 ? m.awayClub : m.homeClub;
  const draw = m.winner !== 0 && m.winner !== 1;
  winners.forEach((p, i) => {
    const fake = Object.assign({}, p, {
      x: 120 + i * 62, y: top + 108 + (i % 2) * 14,
      vx: 0, vy: 0, facing: 0, legPhase: 0,
      state: draw ? 'idle' : 'celebrate', stamina: 100,
    });
    drawFigure(ctx, fake, { club: wClub, gk: p.role === 'GK', muddy: true, scale: 1.25 });
  });
  losers.forEach((p, i) => {
    const fake = Object.assign({}, p, {
      x: 690 + i * 70, y: top + 112 + (i % 2) * 12,
      vx: 40, vy: 0, facing: 0, legPhase: 0.8 + i * 0.9,
      state: 'idle', stamina: 100,
    });
    drawFigure(ctx, fake, { club: lClub, muddy: true, scale: 1.2 });
  });
  ctx.restore();
}

function statRows(S) {
  const m = S.match;
  const st = m.stats;
  const total = st.possession[0] + st.possession[1];
  const poss0 = total > 0 ? Math.round((st.possession[0] / total) * 100) : 50;
  const acc = (team) => st.passes[team] > 0 ? Math.round((st.passesOk[team] / st.passes[team]) * 100) + '%' : '—';
  return [
    { label: 'POSSESSION', left: poss0 + '%', right: (100 - poss0) + '%', bar: true, frac: poss0 / 100 },
    { label: 'SHOTS', left: st.shots[0], right: st.shots[1] },
    { label: 'PASSES', left: st.passes[0], right: st.passes[1] },
    { label: 'PASS ACCURACY', left: acc(0), right: acc(1) },
    { label: 'TACKLES', left: st.tackles[0], right: st.tackles[1] },
    { label: 'SAVES', left: st.saves[0], right: st.saves[1] },
  ];
}

function drawStatRow(ctx, r, y) {
  ctx.save();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(r.left), 220, y);
  ctx.textAlign = 'right';
  ctx.fillText(String(r.right), 804, y);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(r.label, CANVAS_W / 2, y);
  if (r.bar) {
    ctx.fillStyle = '#3c5a3a';
    ctx.fillRect(360, y + 12, 304, 12);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(360, y + 12, 304 * r.frac, 12);
  }
  ctx.restore();
}

// ---- Penalties --------------------------------------------------------
export function drawPenalties(ctx, S) {
  const m = S.match;
  const pen = m.penalties;
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  title(ctx, 'PENALTY SHOOTOUT', CANVAS_W / 2, 90, 52);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${m.homeClub.short}  ${pen.scored[0]} : ${pen.scored[1]}  ${m.awayClub.short}`, CANVAS_W / 2, 150);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`Round ${Math.min(pen.round, 5)} of 5 · ${pen.turn === 0 ? m.homeClub.name : m.awayClub.name} to kick`, CANVAS_W / 2, 186);
  ctx.restore();

  // The goal, drawn big: aim with ← →, power with hold, ENTER to shoot.
  const gx = CANVAS_W / 2 - 260, gy = 260, gw = 520, gh = 300;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.fillStyle = '#2c6b2e';
  ctx.fillRect(gx, gy, gw, gh);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(gx + (gw / 8) * i, gy); ctx.lineTo(gx + (gw / 8) * i, gy + gh); ctx.stroke(); }
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + (gh / 5) * i); ctx.lineTo(gx + gw, gy + (gh / 5) * i); ctx.stroke(); }
  // Keeper: stands centre, dives to the chosen side on the kick.
  const kx = CANVAS_W / 2 + (pen.state === 'result' ? pen.keeperSide * 170 : 0);
  const ky = gy + gh - 60;
  // Keeper: a big figure in the goalmouth; on the kick he dives full length.
  const kTeam = pen.turn === 0 ? 1 : 0;
  const kClub = kTeam === 0 ? m.homeClub : m.awayClub;
  const keeper = m.teams[kTeam][0];
  if (pen.state === 'result' && pen.keeperSide !== 0) {
    drawDive(ctx, Object.assign({}, keeper, { x: kx, y: ky + 10, vx: pen.keeperSide * 100, vy: -40 }), kClub, 3.2);
  } else {
    drawFigure(ctx, Object.assign({}, keeper, { x: kx, y: ky + 40, vx: 0, vy: 0, facing: 0, state: 'idle', stamina: 100 }),
      { club: kClub, gk: true, scale: 3.2 });
  }
  // Aim marker.
  if (pen.state === 'aim') {
    const ax = CANVAS_W / 2 + pen.aim * 190;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(ax, gy + gh - 40, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#101a10';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ax, gy + gh - 40, 16, 0, Math.PI * 2); ctx.stroke();
  }
  // Result text.
  if (pen.state === 'result' && pen.result) {
    title(ctx, pen.result, CANVAS_W / 2, gy + 120, 64, pen.result === 'SCORED' ? '#7ee787' : '#e5484d');
  }
  ctx.restore();

  // The taker, back to camera, standing over the ball on the spot.
  const tClub = pen.turn === 0 ? m.homeClub : m.awayClub;
  const taker = m.teams[pen.turn][5 + (pen.round % 2)] || m.teams[pen.turn][5];
  if (pen.state === 'aim') {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(CANVAS_W / 2 - 92, 600, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    drawFigure(ctx, Object.assign({}, taker, { x: CANVAS_W / 2 - 150, y: 596, vx: 0, vy: 0, facing: 0, state: 'idle', stamina: 100 }),
      { club: tClub, muddy: true, scale: 2.0 });
  }

  // Power bar.
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(CANVAS_W / 2 - 200, 620, 400, 18);
  ctx.fillStyle = pen.power > 0.8 ? '#e5484d' : '#ffd23f';
  ctx.fillRect(CANVAS_W / 2 - 200, 620, 400 * pen.power, 18);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f5ea';
  ctx.fillText('POWER — hold X to charge, release to shoot', CANVAS_W / 2, 660);
  ctx.fillText('← → aim   ·   ENTER shoot   ·   rain makes the ball skid: aim wide in a storm', CANVAS_W / 2, 692);
  ctx.restore();

  // Kick log.
  ctx.save();
  ctx.font = '17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  pen.log.slice(-4).forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2, 740 + i * 26);
  });
  ctx.restore();
}

// ---- Tournament bracket ------------------------------------------------
export function drawCup(ctx, S) {
  const cup = S.cup;
  if (!cup) return;
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  title(ctx, 'VILLAGE CUP', CANVAS_W / 2, 90, 56);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('4 village clubs · semi-finals, then the final · progress saved', CANVAS_W / 2, 130);
  ctx.restore();
  const rounds = ['SEMI-FINAL 1', 'SEMI-FINAL 2', 'THE FINAL'];
  rounds.forEach((label, i) => {
    const y = 210 + i * 190;
    panel(ctx, 162, y, 700, 150);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(label, 190, y + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    const game = cup.games[i];
    ctx.fillText(game ? `${game.home} ${game.score ? game.score[0] + ' : ' + game.score[1] : 'v'} ${game.away}` : '—', 190, y + 82);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(game && game.done ? `Winner: ${game.winner}` : (i === cup.next ? '▶ NEXT — press ENTER to play' : 'waiting…'), 190, y + 118);
    ctx.restore();
  });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5ea';
  ctx.fillText('ENTER play next match · Q back to menu', CANVAS_W / 2, 800);
  ctx.restore();
}

// ---- Game over (why you lost) ------------------------------------------
export function loseCauseText(S) {
  const m = S.match;
  if (m.winner === 0) return 'You won the mud. The village sings tonight.';
  const st = m.stats;
  const reasons = [];
  if (st.shots[0] < st.shots[1]) reasons.push(`out-shot ${st.shots[0]}–${st.shots[1]}`);
  const acc = st.passes[0] > 0 ? st.passesOk[0] / st.passes[0] : 1;
  if (acc < 0.6) reasons.push(`passing went astray in the rain (${Math.round(acc * 100)}% accurate)`);
  const total = st.possession[0] + st.possession[1];
  if (total > 0 && st.possession[0] / total < 0.4) reasons.push('the mud owned the midfield');
  const spent = m.teams[0].filter((p) => p.stamina < 30).length;
  if (spent >= 3) reasons.push(`${spent} of your players finished SPENT`);
  if (!reasons.length) reasons.push('one moment of rain decided it');
  return 'You lost because you were ' + reasons.join(', ') + '.';
}

export function randomTip(rng) {
  return rng.pick(TIPS);
}
