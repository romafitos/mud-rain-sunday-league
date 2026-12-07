// pitch.js — pitch render: markings, boxes, arcs, centre circle, mud
// patches, line wear. Flat vector, high contrast, readable at 300 px.

import { PITCH, GOAL_H, GOAL_W, COLORS } from './config.js';

export function drawPitch(ctx, weather, rainState) {
  const { x, y, w, h } = PITCH;
  const wet = rainState === 'downpour' || rainState === 'storm';

  // Grass: alternating mowing stripes, darker when wet.
  ctx.save();
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0
      ? (wet ? COLORS.grassWet : COLORS.grassLight)
      : (wet ? '#256326' : COLORS.grassDark);
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }

  // Mud patches: brown ellipses with darker rims, worse where deep.
  for (const m of weather.mud) {
    ctx.fillStyle = 'rgba(84, 55, 31, 0.55)';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r + 6, m.r * 0.62 + 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(107, 74, 43, ${0.55 + m.depth * 0.35})`;
    ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    // churn marks inside the patch
    ctx.strokeStyle = 'rgba(60, 38, 20, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.x - m.r * 0.3, m.y, m.r * 0.35, 0.3, 2.4);
    ctx.arc(m.x + m.r * 0.25, m.y + 4, m.r * 0.3, 3.6, 5.6);
    ctx.stroke();
  }

  // Line wear: faint scuffs along the centre line in the wet.
  if (wet) {
    ctx.strokeStyle = 'rgba(238, 243, 228, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const sx = x + 60 + i * 100;
      ctx.beginPath(); ctx.moveTo(sx, y + h * 0.5 - 14); ctx.lineTo(sx + 30, y + h * 0.5 + 12); ctx.stroke();
    }
  }

  // Markings.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();

  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    const boxW = 130, boxH = 300;
    const sixW = 56, sixH = 170;
    const by = y + (h - boxH) / 2;
    const sy = y + (h - sixH) / 2;
    ctx.strokeRect(dir === 1 ? gx : gx - boxW, by, boxW, boxH);
    ctx.strokeRect(dir === 1 ? gx : gx - sixW, sy, sixW, sixH);
    // Penalty spot + arc.
    const px = gx + dir * 92;
    ctx.beginPath(); ctx.arc(px, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(px, y + h / 2, 62, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath(); ctx.arc(gx, cy, 18, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Goals: white frames standing off the pitch ends.
  drawGoal(ctx, x, y + h / 2, -1);
  drawGoal(ctx, x + w, y + h / 2, 1);
  ctx.restore();
}

function drawGoal(ctx, gx, cy, dir) {
  // dir -1: goal on the left end, mouth opens to the right.
  const top = cy - GOAL_H / 2;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  const gx0 = dir === -1 ? gx - GOAL_W : gx;
  ctx.fillRect(gx0, top, GOAL_W, GOAL_H);
  ctx.strokeRect(gx0, top, GOAL_W, GOAL_H);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(gx0, top + (GOAL_H / 4) * i); ctx.lineTo(gx0 + GOAL_W, top + (GOAL_H / 4) * i); ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(gx0 + (GOAL_W / 3) * i, top); ctx.lineTo(gx0 + (GOAL_W / 3) * i, top + GOAL_H); ctx.stroke();
  }
  ctx.restore();
}

// Rule strip under the pitch: the twist, in one readable line.
export function drawRuleStrip(ctx, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 26, 16, 0.85)';
  ctx.fillRect(PITCH.x, PITCH.y + PITCH.h + 92, PITCH.w, 34);
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y + PITCH.h + 92, PITCH.w, 34);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h + 110);
  ctx.restore();
}
