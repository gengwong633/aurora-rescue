// The rescue ski-plane, drawn large in chase view: red-and-white high
// wing, struts, skis, spinning prop, nav lights and a belly crate.
// Banking rolls the whole airframe; pitch slides it against the horizon.
// Cockpit view swaps the airframe for nose, prop arc and canopy frame —
// the instruments stay lit and big in both.

import { VIEW, PALETTE, clamp } from './config.js';

export function drawPlane(ctx, state) {
  if (state.camera === 'cockpit') drawCockpit(ctx, state);
  else drawChasePlane(ctx, state);
}

function drawChasePlane(ctx, state) {
  const p = state.plane;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 13 : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 10 : 0;
  const cx = VIEW.w / 2 + shakeX;
  const cy = 452 - p.pitch * 88 + shakeY;
  const scale = state.screen === 'title' ? 0.92 : 1.0;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.92);
  ctx.scale(scale, scale);

  drawSkisAndStruts(ctx, state);
  drawWing(ctx, state);
  drawFuselage(ctx, state);
  drawTail(ctx, state);
  drawProp(ctx, state);
  drawLights(ctx, state);
  ctx.restore();
}

function drawWing(ctx, state) {
  // Main wing: white top surface, red tips, panel lines, rescue roundels.
  const wing = [
    [-268, -34], [-52, -58], [52, -58], [268, -34],
    [254, 4], [52, 16], [-52, 16], [-254, 4],
  ];
  path(ctx, wing);
  const grad = ctx.createLinearGradient(0, -60, 0, 18);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.65, PALETTE.planeWhite);
  grad.addColorStop(1, PALETTE.planeShade);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,75,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (const side of [-1, 1]) {
    // Red tip cap.
    path(ctx, [
      [side * 268, -34], [side * 206, -42], [side * 200, 8], [side * 254, 4],
    ]);
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.fill();
    // Aileron hinge line and flap split.
    ctx.strokeStyle = 'rgba(30,45,75,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 66, 8); ctx.lineTo(side * 198, 0);
    ctx.moveTo(side * 128, -50); ctx.lineTo(side * 126, 4);
    ctx.stroke();
    // Roundel: red ring, white field, red cross of the rescue service.
    const rx = side * 158; const ry = -20;
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.beginPath(); ctx.ellipse(rx, ry, 21, 12.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(rx, ry, 14.5, 8.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.fillRect(rx - 2.6, ry - 6.4, 5.2, 12.8);
    ctx.fillRect(rx - 8.6, ry - 2.6, 17.2, 5.2);
  }
  // Wing centre-section fairing.
  path(ctx, [[-56, -60], [56, -60], [48, 18], [-48, 18]]);
  ctx.fillStyle = '#e8edf5';
  ctx.fill();
}

function drawFuselage(ctx, state) {
  const p = state.plane;
  // Tapered body from prop (far, up-frame) to tail (near, down-frame).
  ctx.beginPath();
  ctx.moveTo(0, -126);
  ctx.bezierCurveTo(30, -122, 40, -84, 41, -38);
  ctx.bezierCurveTo(42, 18, 34, 66, 17, 96);
  ctx.lineTo(-17, 96);
  ctx.bezierCurveTo(-34, 66, -42, 18, -41, -38);
  ctx.bezierCurveTo(-40, -84, -30, -122, 0, -126);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-42, 0, 42, 0);
  grad.addColorStop(0, PALETTE.planeShade);
  grad.addColorStop(0.32, '#ffffff');
  grad.addColorStop(0.72, PALETTE.planeWhite);
  grad.addColorStop(1, '#9fb0c8');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,75,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Red cheatline sweeping to the tail.
  ctx.beginPath();
  ctx.moveTo(-40, -6);
  ctx.bezierCurveTo(-20, 4, 20, 4, 40, -6);
  ctx.bezierCurveTo(38, 34, 30, 66, 17, 94);
  ctx.lineTo(-17, 94);
  ctx.bezierCurveTo(-30, 66, -38, 34, -40, -6);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rescueRed;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-40, -6);
  ctx.bezierCurveTo(-20, 4, 20, 4, 40, -6);
  ctx.lineTo(40, 6);
  ctx.bezierCurveTo(20, 16, -20, 16, -40, 6);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rescueRedDark;
  ctx.fill();

  // Canopy: dark glass teardrop with an aurora sheen and frame bars.
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(24, -100, 29, -70, 24, -44);
  ctx.bezierCurveTo(14, -30, -14, -30, -24, -44);
  ctx.bezierCurveTo(-29, -70, -24, -100, 0, -104);
  ctx.closePath();
  const glass = ctx.createLinearGradient(-24, -104, 24, -34);
  glass.addColorStop(0, '#1b3a5e');
  glass.addColorStop(0.45, '#0d2038');
  glass.addColorStop(1, '#12304d');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = PALETTE.auroraGreen;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-16, -96);
  ctx.bezierCurveTo(-6, -76, 4, -58, 14, -44);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,225,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -104); ctx.lineTo(0, -36);
  ctx.moveTo(-25, -72); ctx.lineTo(25, -72);
  ctx.stroke();

  // Engine cowling and exhausts at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -118, 27, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.rescueRed;
  ctx.fill();
  ctx.strokeStyle = PALETTE.rescueRedDark;
  ctx.stroke();
  ctx.fillStyle = '#333c4d';
  ctx.beginPath(); ctx.ellipse(-17, -108, 6, 4, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(17, -108, 6, 4, -0.5, 0, Math.PI * 2); ctx.fill();

  // Belly supply crate, visible until the drop.
  if (state.cratesLeft > 0 && state.phase !== 'landing' && state.phase !== 'debrief') {
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(-21, 34, 42, 30);
    ctx.strokeStyle = '#5d3f20';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-21, 34, 42, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, 39, 8, 20);
    ctx.fillRect(-11, 45, 22, 8);
  }
  void p;
}

function drawTail(ctx, state) {
  // Tailplane near the camera, red tips, elevator hinge.
  path(ctx, [[-118, 74], [-24, 62], [24, 62], [118, 74], [108, 96], [-108, 96]]);
  const grad = ctx.createLinearGradient(0, 60, 0, 98);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, PALETTE.planeShade);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,75,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const side of [-1, 1]) {
    path(ctx, [[side * 118, 74], [side * 84, 69], [side * 82, 95], [side * 108, 96]]);
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.fill();
  }
  // Fin rising toward the camera, rescue cross on white.
  path(ctx, [[-8, 98], [-3, 22], [5, 14], [10, 98]]);
  ctx.fillStyle = PALETTE.planeWhite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,75,0.5)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.rescueRed;
  ctx.fillRect(-2.4, 34, 6.4, 26);
  ctx.fillRect(-7, 43, 15, 6.4);
  void state;
}

function drawSkisAndStruts(ctx, state) {
  ctx.strokeStyle = '#46536b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    // Wing struts down to the ski pedestals.
    ctx.beginPath();
    ctx.moveTo(side * 132, -2); ctx.lineTo(side * 76, 92);
    ctx.moveTo(side * 34, 26); ctx.lineTo(side * 76, 92);
    ctx.stroke();
    // Ski: long board with an upturned tip, red top stripe.
    ctx.beginPath();
    ctx.moveTo(side * 76 - 13, 128);
    ctx.lineTo(side * 76 + 13, 128);
    ctx.lineTo(side * 76 + 11, 92);
    ctx.quadraticCurveTo(side * 76, 82, side * 76 - 11, 92);
    ctx.closePath();
    ctx.fillStyle = '#d7e1ef';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,45,75,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.fillRect(side * 76 - 4, 92, 8, 34);
    ctx.strokeStyle = '#46536b';
    ctx.lineWidth = 5;
  }
  void state;
}

function drawProp(ctx, state) {
  const p = state.plane;
  const spinning = p.throttle > 0.02 || p.speed > 8;
  ctx.save();
  ctx.translate(0, -126);
  if (spinning) {
    // Translucent disc with two blade ghosts sweeping through it.
    ctx.fillStyle = 'rgba(220,232,250,0.13)';
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230,240,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 21, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const a = p.propAngle + i * Math.PI;
      const bx = Math.cos(a) * 80;
      const by = Math.sin(a) * 19;
      ctx.strokeStyle = 'rgba(35,42,58,0.78)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-bx, -by); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,209,102,0.9)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(bx * 0.88, by * 0.88); ctx.lineTo(bx, by);
      ctx.moveTo(-bx * 0.88, -by * 0.88); ctx.lineTo(-bx, -by);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#232a3a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-58, 12); ctx.lineTo(58, -12); ctx.stroke();
  }
  ctx.fillStyle = '#1c2436';
  ctx.beginPath(); ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.needle;
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLights(ctx, state) {
  const p = state.plane;
  // Wingtip nav lights: port red, starboard green.
  glowDot(ctx, -266, -16, '#ff4444', 15);
  glowDot(ctx, 266, -16, '#37ff8b', 15);
  // Tail beacon strobing against the aurora.
  if (p.beacon) glowDot(ctx, 0, 16, '#ff3333', 30);
  // Landing light cone spilling ahead-down on approach.
  if (state.phase === 'landing' && p.airborne) {
    const grad = ctx.createLinearGradient(0, -90, 0, -330);
    grad.addColorStop(0, 'rgba(255,240,200,0.20)');
    grad.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = grad;
    path(ctx, [[-16, -96], [16, -96], [150, -340], [-150, -340]]);
    ctx.fill();
  }
}

function glowDot(ctx, x, y, colour, r) {
  const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawCockpit(ctx, state) {
  const p = state.plane;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 16 : 0;
  ctx.save();
  ctx.translate(VIEW.w / 2 + shakeX, 0);
  ctx.rotate(p.bank * 0.16);

  // Prop arc sweeping the top of the frame.
  ctx.save();
  ctx.translate(0, 470);
  ctx.fillStyle = 'rgba(220,232,250,0.07)';
  ctx.beginPath(); ctx.arc(0, 0, 330, Math.PI * 1.08, Math.PI * 1.92); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 2; i++) {
    const a = p.propAngle + i * Math.PI;
    ctx.strokeStyle = 'rgba(35,42,58,0.55)';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
    ctx.lineTo(Math.cos(a) * 322, Math.sin(a) * 322);
    ctx.stroke();
  }
  ctx.restore();

  // Nose cowling low in frame, red with white spine stripe.
  ctx.beginPath();
  ctx.moveTo(-118, 620);
  ctx.bezierCurveTo(-96, 470, -44, 420, 0, 414);
  ctx.bezierCurveTo(44, 420, 96, 470, 118, 620);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-118, 0, 118, 0);
  grad.addColorStop(0, PALETTE.rescueRedDark);
  grad.addColorStop(0.5, PALETTE.rescueRed);
  grad.addColorStop(1, '#7c1414');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-13, 620); ctx.lineTo(-7, 430); ctx.lineTo(7, 430); ctx.lineTo(13, 620);
  ctx.closePath(); ctx.fill();

  // Wing roots either side.
  for (const side of [-1, 1]) {
    path(ctx, [
      [side * 110, 560], [side * 640, 500], [side * 640, 560], [side * 130, 620],
    ]);
    ctx.fillStyle = PALETTE.planeWhite;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,45,75,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    glowDot(ctx, side * 612, 522, side < 0 ? '#ff4444' : '#37ff8b', 17);
  }

  // Canopy frame arcs.
  ctx.strokeStyle = 'rgba(16,24,46,0.92)';
  ctx.lineWidth = 17;
  ctx.beginPath(); ctx.arc(0, 640, 560, Math.PI * 1.13, Math.PI * 1.87); ctx.stroke();
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(0, 96); ctx.lineTo(0, 300); ctx.stroke();
  ctx.restore();
}

function path(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

export function planeScreenY(state) {
  return clamp(452 - state.plane.pitch * 88, 300, 560);
}
