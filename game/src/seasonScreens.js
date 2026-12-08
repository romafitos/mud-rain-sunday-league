// seasonScreens.js — the league table screen, the team sheet with
// suspensions, and the end-of-season champions screen.

import { CANVAS_W, CANVAS_H, COLORS } from './config.js';
import { CLUBS, clubById } from './data/teams.js';
import {
  SEASON_MATCHDAYS, seasonTable, seasonPosition, topScorers,
  roundFixtures, nextPlayerFixture, seasonBansList, seasonTopScorer,
} from './season.js';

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

function fixtureLine(f) {
  const h = clubById(f.homeId), a = clubById(f.awayId);
  const score = f.played ? `${f.homeGoals} : ${f.awayGoals}` : 'v';
  return `${h.name} ${score} ${a.name}`;
}

function drawTableRows(ctx, table, x, y0, rowH, playerClubId, showForm) {
  const cols = [
    { label: '#', x: x + 8, align: 'left', w: 30 },
    { label: 'CLUB', x: x + 44, align: 'left', w: 250 },
    { label: 'P', x: x + 330, align: 'center', w: 34 },
    { label: 'W', x: x + 366, align: 'center', w: 34 },
    { label: 'D', x: x + 402, align: 'center', w: 34 },
    { label: 'L', x: x + 438, align: 'center', w: 34 },
    { label: 'GF', x: x + 478, align: 'center', w: 40 },
    { label: 'GA', x: x + 520, align: 'center', w: 40 },
    { label: 'GD', x: x + 562, align: 'center', w: 44 },
    { label: 'PTS', x: x + 612, align: 'center', w: 48 },
  ];
  ctx.save();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  for (const c of cols) {
    ctx.textAlign = c.align;
    ctx.fillText(c.label, c.x, y0);
  }
  ctx.font = 'bold 21px system-ui, sans-serif';
  table.forEach((r, i) => {
    const y = y0 + 34 + i * rowH;
    const mine = r.club.id === playerClubId;
    if (mine) {
      ctx.fillStyle = 'rgba(255,210,63,0.16)';
      ctx.fillRect(x - 6, y - 17, 676, rowH);
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 6, y - 17, 676, rowH);
    }
    ctx.fillStyle = i === 0 ? COLORS.accent : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), cols[0].x, y);
    ctx.fillStyle = r.club.home;
    ctx.fillRect(cols[1].x - 4, y - 9, 18, 18);
    ctx.strokeStyle = r.club.trim;
    ctx.lineWidth = 1;
    ctx.strokeRect(cols[1].x - 4, y - 9, 18, 18);
    ctx.fillStyle = mine ? COLORS.accent : '#ffffff';
    ctx.fillText(r.club.name, cols[1].x + 26, y);
    const vals = [r.p, r.w, r.d, r.l, r.gf, r.ga, (r.gd > 0 ? '+' : '') + r.gd, r.pts];
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    vals.forEach((v, k) => {
      if (k === 7) { ctx.fillStyle = COLORS.accent; ctx.font = 'bold 23px system-ui, sans-serif'; }
      ctx.fillText(String(v), cols[2 + k].x + cols[2 + k].w / 2, y);
      if (k === 7) { ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui, sans-serif'; }
    });
  });
  ctx.restore();
}

export function drawSeasonTable(ctx, S) {
  const season = S.season;
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#2c6b2e';
  ctx.fillRect(0, 700, CANVAS_W, 324);
  ctx.strokeStyle = 'rgba(238,243,228,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 700); ctx.lineTo(CANVAS_W, 700); ctx.stroke();
  title(ctx, 'SUNDAY LEAGUE', CANVAS_W / 2, 64, 56);
  const pos = seasonPosition(season);
  ctx.save();
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`SEASON TABLE · MATCHDAY ${season.matchday} OF ${SEASON_MATCHDAYS} · YOU ARE ${pos.position}${ordinal(pos.position)} OF 8 · ${pos.points} PTS`, CANVAS_W / 2, 108);
  ctx.restore();
  panel(ctx, 172, 140, 680, 380);
  drawTableRows(ctx, pos.table, 172, 172, 40, season.playerClub, true);
  // This matchday's fixtures.
  const fixtures = roundFixtures(season, season.matchday);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`MATCHDAY ${season.matchday} FIXTURES`, 172, 556);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  fixtures.forEach((f, i) => {
    const mine = f.isPlayer;
    ctx.fillStyle = mine ? COLORS.accent : '#ffffff';
    ctx.font = mine ? 'bold 20px system-ui, sans-serif' : '20px system-ui, sans-serif';
    ctx.fillText((mine ? '▶ ' : '    ') + fixtureLine(f), 172, 590 + i * 30);
  });
  ctx.restore();
  // Top scorers + suspensions.
  const scorers = topScorers(season, 3);
  const bans = seasonBansList(season).filter((b) => b.matchday >= season.matchday);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText('⚽ TOP SCORERS', 172, 740);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  scorers.forEach((sc, i) => {
    ctx.fillText(`${i + 1}. ${sc.name} (${clubById(sc.clubId).short} #${sc.number}) — ${sc.goals} goal${sc.goals === 1 ? '' : 's'}`, 172, 774 + i * 30);
  });
  if (!scorers.length) ctx.fillText('No goals yet — the mud is still dry.', 172, 774);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ff9f1c';
  ctx.fillText('🟨 SUSPENDED — 3 YELLOWS = BAN', 560, 740);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  if (!bans.length) ctx.fillText('Nobody banned — play it clean.', 560, 774);
  bans.slice(0, 3).forEach((b, i) => {
    ctx.fillText(`${b.name} (${clubById(b.clubId).short} #${b.number}) — misses MD ${b.matchday}`, 560, 774 + i * 30);
  });
  ctx.restore();
  const next = nextPlayerFixture(season);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5ea';
  if (next) {
    const opp = clubById(next.homeId === season.playerClub ? next.awayId : next.homeId);
    const where = next.homeId === season.playerClub ? 'HOME' : 'AWAY';
    ctx.fillText(`ENTER — play MD ${season.matchday}: ${where} v ${opp.name}`, CANVAS_W / 2, 920);
  } else {
    ctx.fillText('Season complete — see the champions screen.', CANVAS_W / 2, 920);
  }
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('Q — back to menu · the table moves every matchday, even when you are not playing', CANVAS_W / 2, 956);
  ctx.restore();
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

export function drawChampions(ctx, S) {
  const season = S.season;
  const table = seasonTable(season);
  const champ = clubById(season.champion);
  const boot = seasonTopScorer(season);
  ctx.save();
  ctx.fillStyle = '#1c2b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Confetti rain.
  ctx.strokeStyle = 'rgba(255,210,63,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const x = (i * 173) % CANVAS_W, y = (i * 97) % 420;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 18); ctx.stroke();
  }
  drawTrophy(ctx, CANVAS_W / 2, 150);
  title(ctx, '🏆 CHAMPIONS 🏆', CANVAS_W / 2, 290, 64, '#ffd23f');
  title(ctx, champ.name.toUpperCase(), CANVAS_W / 2, 360, 48, '#ffffff');
  ctx.save();
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${champ.village} · ${champ.motto}`, CANVAS_W / 2, 400);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Winners of the 14-matchday Sunday League — ${table[0].pts} points from 14 games`, CANVAS_W / 2, 436);
  if (boot) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`⚽ GOLDEN BOOT: ${boot.name} (${clubById(boot.clubId).short} #${boot.number}) — ${boot.goals} goals`, CANVAS_W / 2, 470);
  }
  ctx.restore();
  panel(ctx, 212, 510, 600, 330);
  drawTableRows(ctx, table, 212, 542, 36, season.playerClub, false);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5ea';
  ctx.fillText('ENTER — play the season again   ·   Q — back to menu', CANVAS_W / 2, 900);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('Same 8 clubs, new weather, new mud — the league never dries out.', CANVAS_W / 2, 934);
  ctx.restore();
}

function drawTrophy(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 4;
  // Cup bowl.
  ctx.beginPath();
  ctx.moveTo(-52, -58); ctx.lineTo(52, -58);
  ctx.quadraticCurveTo(48, 6, 0, 10);
  ctx.quadraticCurveTo(-48, 6, -52, -58);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Handles.
  ctx.beginPath(); ctx.arc(-56, -30, 20, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(56, -30, 20, Math.PI * 1.5, Math.PI * 0.6); ctx.stroke();
  // Stem + base.
  ctx.fillRect(-7, 10, 14, 34);
  ctx.beginPath(); ctx.ellipse(0, 52, 44, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1c2b1a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -30);
  ctx.restore();
}
