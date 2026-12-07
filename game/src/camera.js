// camera.js — the match camera. Normally the whole pitch is on screen
// (the game is readable at a glance). When a goal goes in, GOAL CAM
// eases in on the goal mouth for a slow, close look at the net, the
// scorer and the beaten keeper, then eases back out for the restart.
// Visual only: the camera never feeds the simulation or input.

import { CANVAS_W, CANVAS_H, PITCH } from './config.js';

export const CAM = {
  goalZoom: 2.05,      // how close GOAL CAM gets
  easeIn: 0.45,        // seconds to zoom in
  hold: 1.55,          // seconds held close
  easeOut: 0.5,        // seconds back out
  bar: 74,             // letterbox bar height at full zoom
};

export function createCamera() {
  return { zoom: 1, cx: CANVAS_W / 2, cy: CANVAS_H / 2, mode: 'wide', t: 0, k: 0, fx: 0, fy: 0, locked: false };
}

function easeInOut(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// Start GOAL CAM on the goal mouth the ball went into.
export function goalCam(cam, ball) {
  cam.mode = 'goal';
  cam.t = 0;
  cam.fx = ball.x < PITCH.x + PITCH.w / 2 ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
  cam.fy = clamp(ball.y, PITCH.y + PITCH.h / 2 - 60, PITCH.y + PITCH.h / 2 + 60);
}

export function updateCamera(cam, dt) {
  if (cam.locked) return;
  if (cam.mode === 'goal') {
    cam.t += dt;
    const { easeIn, hold, easeOut } = CAM;
    let k;
    if (cam.t < easeIn) k = easeInOut(cam.t / easeIn);
    else if (cam.t < easeIn + hold) k = 1;
    else if (cam.t < easeIn + hold + easeOut) k = 1 - easeInOut((cam.t - easeIn - hold) / easeOut);
    else { k = 0; cam.mode = 'wide'; }
    cam.k = k;
  } else {
    cam.k = 0;
  }
  applyK(cam);
}

function applyK(cam) {
  const k = cam.k;
  cam.zoom = 1 + (CAM.goalZoom - 1) * k;
  cam.cx = CANVAS_W / 2 + (cam.fx - CANVAS_W / 2) * k;
  cam.cy = CANVAS_H / 2 + (cam.fy - CANVAS_H / 2) * k;
}

// Freeze the camera fully zoomed (deterministic screenshot state).
export function lockGoalCam(cam, fx, fy) {
  cam.mode = 'goal'; cam.k = 1; cam.fx = fx; cam.fy = fy; cam.locked = true;
  applyK(cam);
}

// Wrap world drawing in the camera transform.
export function beginCamera(ctx, cam) {
  ctx.save();
  if (cam.zoom === 1) return;
  // Keep the zoomed view inside the canvas.
  const half = CANVAS_W / 2 / cam.zoom;
  const cx = clamp(cam.cx, half, CANVAS_W - half);
  const halfH = CANVAS_H / 2 / cam.zoom;
  const cy = clamp(cam.cy, halfH, CANVAS_H - halfH);
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cx, -cy);
}

export function endCamera(ctx) { ctx.restore(); }

// Letterbox bars while zoomed: a red REC dot and GOAL CAM tag on the
// top bar, the scoreline and scorer large on the bottom bar.
export function drawCamOverlay(ctx, cam, label) {
  if (cam.k <= 0.02) return;
  const h = CAM.bar * cam.k;
  ctx.save();
  ctx.fillStyle = '#05080a';
  ctx.fillRect(0, 0, CANVAS_W, h);
  ctx.fillRect(0, CANVAS_H - h * 1.35, CANVAS_W, h * 1.35);
  ctx.globalAlpha = cam.k;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.arc(38, h / 2, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('GOAL CAM', 58, h / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('SLOW-MO REPLAY · RAIN', CANVAS_W - 30, h / 2 + 1);
  if (label) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(label, CANVAS_W / 2, CANVAS_H - h * 0.68);
  }
  ctx.restore();
}
