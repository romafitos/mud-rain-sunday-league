// figures.js — the footballers. Each player is drawn as a small

import { staminaZone } from './player.js';

export const FIGURE = {
  height: 46,
  shirtW: 22,
  shirtH: 17,
  headR: 7.5,
  legLen: 13,
  outline: 'rgba(12, 18, 10, 0.85)',
};

const SKINS = ['#f1c9a5', '#e0ac7e', '#c68a5a', '#9a6440', '#6e4428', '#f6d8bd'];
const HAIRS = ['#2a1d14', '#4a3020', '#6b4a2b', '#c9a15b', '#1b1b1b', '#8a3b1e', '#d9d2c5'];

export function looks(p) {
  if (p._looks) return p._looks;
  let h = 2166136261;
  const s = p.name + '#' + p.number;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  p._looks = {
    skin: SKINS[h % SKINS.length],
    hair: HAIRS[(h >>> 8) % HAIRS.length],
    bald: ((h >>> 16) % 9) === 0,
    beard: ((h >>> 20) % 5) === 0,
  };
  return p._looks;
}

export function keeperKit(club) {
  const g = parseInt(club.home.slice(3, 5), 16);
  const r = parseInt(club.home.slice(1, 3), 16);
  return g > r + 20 ? '#ff8a3d' : '#d9f24a';
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawFigure(ctx, p, opts) {
  const club = opts.club;
  const sc = opts.scale || 1;
  const L = looks(p);
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  const running = speed > 20;
  const phase = p.legPhase || 0;
  const swing = running ? Math.sin(phase) : 0;
  const bob = running ? Math.abs(Math.cos(phase)) * 2.2 : 0;
  const faceRight = Math.cos(p.facing) >= -0.05;
  const kit = opts.kit;
  const shirt = kit ? kit[0] : opts.gk ? keeperKit(club) : club.home;
  const shorts = kit ? kit[1] : opts.gk ? '#1f1f1f' : club.away;
  const sock = opts.muddy ? '#6b4a2b' : kit ? kit[2] : club.trim;
  const pose = opts.pose || '';
  ctx.save();
  ctx.translate(p.x, p.y + 10);
  if (pose === 'sit') ctx.translate(0, 7);
  ctx.scale(sc * (faceRight ? 1 : -1), sc);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 1, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -bob);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const hipY = -FIGURE.legLen - 2;
  for (const side of [-1, 1]) {
    if (pose === 'sit') { ctx.strokeStyle = shorts; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(side * 3.5, hipY); ctx.lineTo(side * 3.5 + 9, hipY + 2); ctx.stroke(); continue; }
    const a = swing * 0.75 * side;
    const fx = Math.sin(a) * FIGURE.legLen + side * 3;
    const fy = hipY + Math.cos(a) * FIGURE.legLen;
    ctx.strokeStyle = FIGURE.outline;
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(side * 3.5, hipY); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = L.skin;
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(side * 3.5, hipY); ctx.lineTo(side * 3.5 + (fx - side * 3.5) * 0.5, hipY + (fy - hipY) * 0.5); ctx.stroke();
    ctx.strokeStyle = sock;
    ctx.beginPath(); ctx.moveTo(side * 3.5 + (fx - side * 3.5) * 0.5, hipY + (fy - hipY) * 0.5); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(fx + 2.5, fy + 0.5, 4.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = shorts;
  ctx.strokeStyle = FIGURE.outline;
  ctx.lineWidth = 1.6;
  rr(ctx, -8, hipY - 6, 16, 8, 2.5); ctx.fill(); ctx.stroke();
  const sy = hipY - 6 - FIGURE.shirtH;
  const celebrate = p.state === 'celebrate' || pose === 'cheer';
  let hand = null;
  for (const side of [-1, 1]) {
    const ax = side * (FIGURE.shirtW / 2 - 1);
    const ay = sy + 4;
    let hx, hy;
    if (celebrate) { hx = ax + side * 6; hy = ay - 15; }
    else if (pose === 'despair') { hx = side * 4; hy = sy - 9; }
    else if (pose === 'whistle' && side === 1) { hx = 4; hy = sy - 5; }
    else if ((pose === 'point' || pose === 'whistle' || pose === 'flag' || pose === 'card') && side === -1) { hx = ax - 6; hy = ay - 16; hand = [hx, hy]; }
    else if (pose === 'point' && side === 1) { hx = ax + 15; hy = ay - 4; }
    else { const a = -swing * 0.8 * side; hx = ax + Math.sin(a) * 11 + side * 2; hy = ay + Math.cos(a) * 11; }
    ctx.strokeStyle = FIGURE.outline; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = L.skin; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = shirt; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (hx - ax) * 0.4, ay + (hy - ay) * 0.4); ctx.stroke();
  }
  ctx.fillStyle = shirt;
  ctx.strokeStyle = FIGURE.outline;
  ctx.lineWidth = 1.8;
  rr(ctx, -FIGURE.shirtW / 2, sy, FIGURE.shirtW, FIGURE.shirtH + 1, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kit ? kit[2] : club.trim;
  ctx.fillRect(-FIGURE.shirtW / 2 + 1, sy + FIGURE.shirtH - 3, FIGURE.shirtW - 2, 2.5);
  ctx.beginPath(); ctx.arc(0, sy + 0.5, 4, 0, Math.PI); ctx.fill();
  if (opts.muddy) {
    ctx.fillStyle = 'rgba(92, 60, 32, 0.75)';
    ctx.beginPath(); ctx.ellipse(-4, sy + 12, 4, 2.6, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, sy + 6, 2.5, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  if (!kit) {
  ctx.save();
  ctx.scale(faceRight ? 1 : -1, 1);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(String(p.number), 0, sy + FIGURE.shirtH / 2 + 0.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), 0, sy + FIGURE.shirtH / 2 + 0.5);
  ctx.restore();
  }
  if (hand && pose !== 'whistle') {
    ctx.fillStyle = pose === 'card' ? '#ffd400' : pose === 'flag' ? '#ff3b30' : 'rgba(0,0,0,0)';
    if (pose === 'card') ctx.fillRect(hand[0] - 4, hand[1] - 10, 8, 11);
    if (pose === 'flag') { ctx.fillRect(hand[0] - 1, hand[1] - 16, 12, 9); ctx.fillStyle = '#ffd400'; ctx.fillRect(hand[0] + 5, hand[1] - 16, 6, 9); }
  }
  const hy = sy - FIGURE.headR + 1;
  ctx.fillStyle = L.skin;
  ctx.strokeStyle = FIGURE.outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, hy, FIGURE.headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (!L.bald) {
    ctx.fillStyle = L.hair;
    ctx.beginPath(); ctx.arc(-0.8, hy - 1, FIGURE.headR, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  }
  if (L.beard) {
    ctx.fillStyle = L.hair;
    ctx.beginPath(); ctx.arc(0.5, hy + 2, FIGURE.headR - 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  }
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(3.6, hy + 0.2, 1.1, 0, Math.PI * 2); ctx.fill();
  if (opts.gk) {
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath(); ctx.arc(FIGURE.shirtW / 2 + 2, sy + 15, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (!kit) drawStaminaPip(ctx, p, sc);
  if (opts.controlled) drawControlMarker(ctx, p, sc);
}

export function drawSlide(ctx, p, club, sc = 1) {
  const L = looks(p);
  ctx.save();
  ctx.translate(p.x, p.y + 4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 6, 24 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.cos(p.facing) >= 0 ? 0 : Math.PI);
  ctx.scale(sc, sc);
  ctx.lineCap = 'round';
  ctx.strokeStyle = FIGURE.outline; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 3); ctx.stroke();
  ctx.strokeStyle = club.trim; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(22, 3); ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.ellipse(24, 3, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = club.home;
  ctx.strokeStyle = FIGURE.outline; ctx.lineWidth = 1.8;
  rr(ctx, -16, -8, 20, 12, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(92, 60, 32, 0.8)';
  ctx.beginPath(); ctx.ellipse(-6, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = L.skin;
  ctx.beginPath(); ctx.arc(-20, -4, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = L.hair;
  ctx.beginPath(); ctx.arc(-21, -5, 6.5, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
  ctx.restore();
}

export function drawDive(ctx, p, club, sc = 1) {
  const L = looks(p);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 10, 26 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.atan2(p.vy || 0, p.vx || 1));
  ctx.scale(sc, sc);
  ctx.fillStyle = keeperKit(club);
  ctx.strokeStyle = FIGURE.outline; ctx.lineWidth = 1.8;
  rr(ctx, -14, -7, 26, 14, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = L.skin;
  ctx.beginPath(); ctx.arc(17, 0, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f5f5f5';
  ctx.beginPath(); ctx.arc(26, -6, 3.2, 0, Math.PI * 2); ctx.arc(26, 6, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1f1f1f'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-14, -3); ctx.lineTo(-26, -6); ctx.moveTo(-14, 3); ctx.lineTo(-26, 6); ctx.stroke();
  ctx.restore();
}

function drawStaminaPip(ctx, p, sc) {
  const zone = staminaZone(p);
  if (zone.name === 'FRESH') return;
  const top = p.y + 10 - FIGURE.height * sc - 8;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(p.x - 13, top - 2, 26, 6);
  ctx.fillStyle = zone.color;
  ctx.fillRect(p.x - 12, top - 1, 24 * Math.max(0, Math.min(1, p.stamina / 100)), 4);
  ctx.restore();
}

function drawControlMarker(ctx, p, sc) {
  ctx.save();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 11, 19 * sc, 7.5 * sc, 0, 0, Math.PI * 2); ctx.stroke();
  const top = p.y + 10 - FIGURE.height * sc - 14;
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, top + 8);
  ctx.lineTo(p.x - 8, top - 3);
  ctx.lineTo(p.x + 8, top - 3);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
