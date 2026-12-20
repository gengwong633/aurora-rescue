// Polar-night sky: indigo gradient, two aurora curtains breathing over
// the valley, a low moon, heading-parallaxed stars and the far peak
// silhouettes. Drawn first every frame; terrain paints over its base.

import { VIEW, PALETTE, clamp, wrapAngle } from './config.js';
import { project } from './camera.js';

export function drawSky(ctx, state, cam) {
  const horizon = clamp(cam.horizon, 120, 560);
  const grad = ctx.createLinearGradient(0, 0, 0, horizon + 90);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  drawStars(ctx, state, cam, horizon);
  drawMoon(ctx, cam, horizon);
  drawAurora(ctx, state, cam, horizon, 0);
  drawAurora(ctx, state, cam, horizon, 1);
  drawFarPeaks(ctx, state, cam);
}

// Aurora curtains: layered sine ribbons with a green-to-violet fall,
// brightest where the fold catches the eye. Heading shifts them slowly
// so turning feels like moving under a real sky.
function drawAurora(ctx, state, cam, horizon, layer) {
  const t = state.animTime;
  const baseY = 46 + layer * 74;
  const amp = 34 + layer * 16;
  const shift = -cam.heading * 130 + layer * 260;
  const steps = 46;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * (VIEW.w + 240) - 120;
    const u = (x + shift) * 0.0042 + t * (0.11 + layer * 0.05);
    const fold = Math.sin(u * 2.1 + layer * 2.0) * amp
      + Math.sin(u * 5.3 - t * 0.23) * amp * 0.32;
    const y = baseY + fold + Math.sin((x / VIEW.w) * Math.PI) * -18;
    const depth = 118 + layer * 64 + Math.sin(u * 3.1 + 1.2) * 34;
    top.push({ x, y });
    bottom.push({ x, y: Math.min(y + depth, horizon - 26) });
  }
  const ribbon = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 220);
  if (layer === 0) {
    ribbon.addColorStop(0, 'rgba(155,92,255,0.10)');
    ribbon.addColorStop(0.28, 'rgba(61,255,176,0.52)');
    ribbon.addColorStop(0.62, 'rgba(34,211,197,0.30)');
    ribbon.addColorStop(1, 'rgba(61,255,176,0.00)');
  } else {
    ribbon.addColorStop(0, 'rgba(155,92,255,0.16)');
    ribbon.addColorStop(0.45, 'rgba(61,255,176,0.15)');
    ribbon.addColorStop(1, 'rgba(34,211,197,0.00)');
  }
  ctx.beginPath();
  top.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  for (let i = steps; i >= 0; i--) ctx.lineTo(bottom[i].x, bottom[i].y);
  ctx.closePath();
  ctx.fillStyle = ribbon;
  ctx.fill();

  // Bright lower edge — the fold line pilots steer by.
  ctx.beginPath();
  bottom.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = layer === 0 ? 'rgba(120,255,205,0.5)' : 'rgba(155,92,255,0.30)';
  ctx.lineWidth = layer === 0 ? 2.4 : 1.6;
  ctx.stroke();

  // Vertical rays shimmering inside the main curtain.
  if (layer === 0) {
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.strokeStyle = PALETTE.auroraGreen;
    ctx.lineWidth = 9;
    for (let i = 2; i < steps; i += 2) {
      const a = top[i]; const b = bottom[i];
      const sway = Math.sin(t * 0.9 + i * 1.7) * 7;
      ctx.beginPath();
      ctx.moveTo(a.x + sway, a.y + 8);
      ctx.lineTo(b.x - sway, b.y - 4);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStars(ctx, state, cam, horizon) {
  ctx.save();
  for (const star of state.world.stars) {
    const rel = wrapAngle(star.az - cam.heading);
    if (Math.abs(rel) > 1.25) continue;
    const x = VIEW.w / 2 + rel * 560;
    const y = 14 + star.el * (horizon - 60);
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.animTime * 1.3 + star.tw));
    ctx.globalAlpha = tw * (1 - star.el * 0.55);
    ctx.fillStyle = '#e8efff';
    ctx.beginPath();
    ctx.arc(x, y, star.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMoon(ctx, cam, horizon) {
  const rel = wrapAngle(0.85 - cam.heading);
  if (Math.abs(rel) > 1.35) return;
  const x = VIEW.w / 2 + rel * 560;
  const y = Math.min(108, horizon - 150);
  const glow = ctx.createRadialGradient(x, y, 8, x, y, 96);
  glow.addColorStop(0, 'rgba(244,241,222,0.55)');
  glow.addColorStop(0.35, 'rgba(210,220,255,0.18)');
  glow.addColorStop(1, 'rgba(210,220,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 96, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,196,214,0.65)';
  for (const [dx, dy, r] of [[-9, -6, 6], [8, 4, 4.5], [-2, 12, 3.6], [13, -11, 3]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
  }
}

// Peaks as projected cones with a lit face, a shadow face and a snow
// cap. Sorted far to near so nearer ridges overlap correctly.
function drawFarPeaks(ctx, state, cam) {
  const peaks = state.world.peaks
    .map((peak) => ({ peak, q: project(cam, peak.x, 0, peak.z) }))
    .filter((e) => e.q && e.q.x > -700 && e.q.x < VIEW.w + 700)
    .sort((a, b) => b.q.depth - a.q.depth);
  for (const { peak, q } of peaks) {
    const w = peak.w * q.s;
    const h = peak.h * q.s;
    if (w < 8 || h < 6) continue;
    const baseY = q.y + 4;
    const apexX = q.x + (peak.jag[0] - 0.5) * w * 0.24;
    const apexY = baseY - h;
    const shoulderL = { x: q.x - w * 0.30, y: baseY - h * (0.42 + peak.jag[1] * 0.2) };
    const shoulderR = { x: q.x + w * 0.32, y: baseY - h * (0.38 + peak.jag[2] * 0.22) };

    // Shadow face (left) and moonlit face (right).
    ctx.beginPath();
    ctx.moveTo(q.x - w / 2, baseY);
    ctx.lineTo(shoulderL.x, shoulderL.y);
    ctx.lineTo(apexX, apexY);
    ctx.lineTo(q.x + w * 0.06, baseY);
    ctx.closePath();
    ctx.fillStyle = '#2c4470';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(shoulderR.x, shoulderR.y);
    ctx.lineTo(q.x + w / 2, baseY);
    ctx.lineTo(q.x + w * 0.06, baseY);
    ctx.closePath();
    ctx.fillStyle = '#49679c';
    ctx.fill();
    // Snow cap.
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(apexX + w * 0.13, apexY + h * 0.24);
    ctx.lineTo(apexX + w * 0.03, apexY + h * 0.17);
    ctx.lineTo(apexX - w * 0.05, apexY + h * 0.26);
    ctx.lineTo(apexX - w * 0.14, apexY + h * 0.20);
    ctx.closePath();
    ctx.fillStyle = '#e6eefb';
    ctx.fill();
  }
}
