// Terrain rendering: snowfield, frozen lake, pine belts, cabins with lit
// windows, the torch-lit ice strip and the flare circle over the camp.
// Flat features are projected polygons; trees, cabins and torches are
// billboards sorted far-to-near so the valley has real depth.

import { VIEW, PALETTE, RUNWAY, LAKE, CAMP, clamp } from './config.js';
import { project, projectPolygon, hazeAlpha } from './camera.js';

export function drawGround(ctx, state, cam) {
  const horizon = clamp(cam.horizon, 90, 600);
  const grad = ctx.createLinearGradient(0, horizon, 0, VIEW.h);
  grad.addColorStop(0, '#6d8cb8');
  grad.addColorStop(0.24, '#93aed2');
  grad.addColorStop(0.62, '#b7cbe6');
  grad.addColorStop(1, '#a9c0de');
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, VIEW.w, VIEW.h - horizon);

  drawForestBelts(ctx, state, cam);
  drawLake(ctx, state, cam);
  drawDrifts(ctx, state, cam);
  drawRunway(ctx, state, cam);
  drawDropTarget(ctx, state, cam);
  drawBillboards(ctx, state, cam);
  drawSparkles(ctx, state, cam);
}

function ellipsePolygon(cx, cz, rx, rz, rot = 0, steps = 36) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const ex = Math.cos(a) * rx; const ez = Math.sin(a) * rz;
    pts.push({
      x: cx + ex * Math.cos(rot) - ez * Math.sin(rot),
      z: cz + ex * Math.sin(rot) + ez * Math.cos(rot),
    });
  }
  return pts;
}

function drawForestBelts(ctx, state, cam) {
  for (const belt of state.world.forestBelts) {
    if (!projectPolygon(ctx, cam, ellipsePolygon(belt.x, belt.z, belt.rx, belt.rz, belt.rot))) continue;
    ctx.fillStyle = 'rgba(14,44,34,0.52)';
    ctx.fill();
  }
}

function drawLake(ctx, state, cam) {
  const centre = project(cam, LAKE.x, 0, LAKE.z);
  if (!centre || centre.depth > 4200) return;
  if (!projectPolygon(ctx, cam, ellipsePolygon(LAKE.x, LAKE.z, LAKE.rx, LAKE.rz, 0.25, 44))) return;
  const grad = ctx.createLinearGradient(0, centre.y - 120, 0, centre.y + 160);
  grad.addColorStop(0, PALETTE.iceDeep);
  grad.addColorStop(0.5, PALETTE.ice);
  grad.addColorStop(1, '#a8d2ea');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,244,255,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Frozen cracks and pressure ridges across the ice.
  ctx.strokeStyle = 'rgba(235,248,255,0.8)';
  for (const crack of state.world.cracks) {
    ctx.beginPath();
    let pen = false;
    for (const pt of crack) {
      const q = project(cam, pt.x, 0, pt.z);
      if (!q) { pen = false; continue; }
      if (!pen) { ctx.moveTo(q.x, q.y); pen = true; } else ctx.lineTo(q.x, q.y);
    }
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // Moon-glitter lane on the ice.
  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(centre.x + LAKE.rx * centre.s * 0.24, centre.y, Math.max(8, 90 * centre.s), Math.max(3, 16 * centre.s), -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDrifts(ctx, state, cam) {
  const items = [];
  for (const d of state.world.drifts) {
    const q = project(cam, d.x, 0, d.z);
    if (q && q.depth < 2400 && q.x > -260 && q.x < VIEW.w + 260) items.push({ d, q });
  }
  items.sort((a, b) => b.q.depth - a.q.depth);
  for (const { d, q } of items) {
    const rx = d.rx * q.s;
    if (rx < 3) continue;
    ctx.save();
    ctx.globalAlpha = 0.52 * hazeAlpha(q.depth, 300, 2400);
    ctx.fillStyle = d.tone > 0.5 ? PALETTE.snowShadow : '#8fb0d8';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, rx, Math.max(1.5, d.rz * q.s * 0.42), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha *= 0.8;
    ctx.fillStyle = '#eef4fd';
    ctx.beginPath();
    ctx.ellipse(q.x - rx * 0.14, q.y - Math.max(1, d.rz * q.s * 0.16), rx * 0.72, Math.max(1, d.rz * q.s * 0.24), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRunway(ctx, state, cam) {
  const hw = RUNWAY.halfWidth; const hl = RUNWAY.halfLength;
  const corners = [
    { x: -hw, z: -hl }, { x: hw, z: -hl }, { x: hw, z: hl }, { x: -hw, z: hl },
  ];
  const centre = project(cam, 0, 0, 0);
  if (!centre || centre.depth > 4600) return;
  if (!projectPolygon(ctx, cam, corners)) return;
  const grad = ctx.createLinearGradient(0, centre.y - 160, 0, centre.y + 220);
  grad.addColorStop(0, '#3f6592');
  grad.addColorStop(1, '#6f9cc4');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.2, 0.5 * centre.s);
  ctx.stroke();

  // Centreline dashes and threshold bars, projected segment by segment
  // so they converge with the strip.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let z = -hl + 24; z < hl - 10; z += 44) {
    const dash = [
      { x: -1.1, z }, { x: 1.1, z }, { x: 1.1, z: z + 22 }, { x: -1.1, z: z + 22 },
    ];
    if (projectPolygon(ctx, cam, dash)) ctx.fill();
  }
  for (const endZ of [-hl + 12, hl - 12]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const bar = [
        { x: i * 4.6 - 1.4, z: endZ - 7 }, { x: i * 4.6 + 1.4, z: endZ - 7 },
        { x: i * 4.6 + 1.4, z: endZ + 7 }, { x: i * 4.6 - 1.4, z: endZ + 7 },
      ];
      if (projectPolygon(ctx, cam, bar)) ctx.fill();
    }
  }
  // Approach light row reaching south from the threshold: the line a
  // pilot follows home through blowing snow.
  for (let z = -hl - 44; z >= -hl - 308; z -= 44) {
    const q = project(cam, 0, 0, z);
    if (!q || q.depth > 3000) continue;
    const r = Math.min(10, Math.max(2, 2.6 * q.s));
    const glow = ctx.createRadialGradient(q.x, q.y, 1, q.x, q.y, r * 4.4);
    glow.addColorStop(0, 'rgba(255,225,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,190,100,0.35)');
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(q.x, q.y, r * 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  // Scraped-ice sheen down the middle.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  const sheen = [{ x: -6, z: -hl }, { x: 6, z: -hl }, { x: 6, z: hl }, { x: -6, z: hl }];
  if (projectPolygon(ctx, cam, sheen)) ctx.fill();
  ctx.restore();
}

function drawDropTarget(ctx, state, cam) {
  const centre = project(cam, CAMP.x, 0, CAMP.z);
  if (!centre || centre.depth > 4200) return;
  const pulse = 0.72 + 0.28 * Math.sin(state.animTime * 3.2);
  // Flare-lit circle: outer glow ring, scored ring, inner cross.
  for (const [r, alpha, width] of [[CAMP.targetRadius, 0.30 * pulse, 7], [CAMP.targetRadius, 0.95, 2.6], [CAMP.targetRadius * 0.45, 0.8, 2]]) {
    const pts = ellipsePolygon(CAMP.x, CAMP.z, r, r, 0, 40);
    ctx.beginPath();
    let pen = false;
    for (const pt of pts) {
      const q = project(cam, pt.x, 0, pt.z);
      if (!q) { pen = false; continue; }
      if (!pen) { ctx.moveTo(q.x, q.y); pen = true; } else ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(255,120,71,${alpha})`;
    ctx.lineWidth = Math.max(1.2, width * centre.s * 2.2);
    ctx.stroke();
  }
  // Rising flare plume so the camp reads from kilometres out.
  const top = project(cam, CAMP.x, 95 + Math.sin(state.animTime * 1.4) * 8, CAMP.z);
  if (top) {
    const grad = ctx.createLinearGradient(centre.x, centre.y, top.x, top.y);
    grad.addColorStop(0, 'rgba(255,120,71,0.55)');
    grad.addColorStop(1, 'rgba(255,120,71,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2, 5 * centre.s);
    ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = PALETTE.flare;
    ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2.4, 3.4 * centre.s), 0, Math.PI * 2); ctx.fill();
  }
}

// Trees, cabins, rocks and torches in one depth-sorted billboard pass.
function drawBillboards(ctx, state, cam) {
  const items = [];
  const push = (kind, obj, maxDepth) => {
    const q = project(cam, obj.x, 0, obj.z);
    if (q && q.depth < maxDepth && q.x > -220 && q.x < VIEW.w + 220 && q.y < VIEW.h + 160) {
      items.push({ kind, obj, q });
    }
  };
  for (const pine of state.world.pines) push('pine', pine, 2300);
  for (const cabin of state.world.cabins) push('cabin', cabin, 3400);
  for (const rock of state.world.rocks) push('rock', rock, 1500);
  for (const torch of state.world.torches) push('torch', torch, 3400);
  items.sort((a, b) => b.q.depth - a.q.depth);
  for (const item of items) {
    if (item.kind === 'pine') drawPine(ctx, item.obj, item.q);
    else if (item.kind === 'cabin') drawCabin(ctx, state, item.obj, item.q);
    else if (item.kind === 'rock') drawRock(ctx, item.obj, item.q);
    else drawTorch(ctx, state, item.obj, item.q);
  }
}

function drawPine(ctx, pine, q) {
  const h = pine.h * q.s;
  if (h < 3) return;
  const w = h * 0.42;
  ctx.save();
  ctx.globalAlpha = hazeAlpha(q.depth, 400, 2300);
  ctx.translate(q.x, q.y);
  ctx.rotate(pine.lean);
  ctx.fillStyle = 'rgba(40,60,95,0.35)';
  ctx.beginPath(); ctx.ellipse(w * 0.5, 0, w * 0.85, Math.max(1, h * 0.045), 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(-Math.max(0.7, w * 0.045), -h * 0.16, Math.max(1.4, w * 0.09), h * 0.16);
  const tiers = [[0.10, 1.0], [0.42, 0.78], [0.70, 0.52]];
  for (const [base, scale] of tiers) {
    const tw = w * scale;
    const ty = -h * base;
    const apex = -h * (base + 0.42);
    ctx.beginPath();
    ctx.moveTo(-tw / 2, ty); ctx.lineTo(0, apex); ctx.lineTo(tw / 2, ty); ctx.closePath();
    ctx.fillStyle = pine.tone > 0.5 ? PALETTE.pine : '#0d2a1f';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-tw * 0.30, ty - h * 0.13); ctx.lineTo(0, apex); ctx.lineTo(tw * 0.30, ty - h * 0.13);
    ctx.lineTo(tw * 0.10, ty - h * 0.17); ctx.lineTo(-tw * 0.10, ty - h * 0.17);
    ctx.closePath();
    ctx.fillStyle = 'rgba(219,231,247,0.85)';
    ctx.fill();
  }
  ctx.restore();
}

function drawCabin(ctx, state, cabin, q) {
  const w = cabin.w * q.s;
  const h = cabin.h * q.s;
  if (w < 3) return;
  ctx.save();
  ctx.globalAlpha = hazeAlpha(q.depth, 600, 3400);
  ctx.translate(q.x, q.y);
  // Warm light pool on the snow.
  if (cabin.lit) {
    const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 1.15);
    pool.addColorStop(0, 'rgba(255,179,71,0.34)');
    pool.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.ellipse(0, 0, w * 1.15, w * 0.30, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Log walls with horizontal courses.
  ctx.fillStyle = PALETTE.cabinWood;
  ctx.fillRect(-w / 2, -h, w, h);
  ctx.strokeStyle = 'rgba(30,18,10,0.55)';
  ctx.lineWidth = Math.max(0.6, h * 0.035);
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(-w / 2, -h + (h / 4) * i); ctx.lineTo(w / 2, -h + (h / 4) * i); ctx.stroke();
  }
  // Snow-loaded gable roof.
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h);
  ctx.lineTo(0, -h - w * 0.34);
  ctx.lineTo(w * 0.62, -h);
  ctx.closePath();
  ctx.fillStyle = '#43301f';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h);
  ctx.lineTo(0, -h - w * 0.34);
  ctx.lineTo(w * 0.62, -h);
  ctx.lineTo(w * 0.40, -h);
  ctx.lineTo(0, -h - w * 0.22);
  ctx.lineTo(-w * 0.40, -h);
  ctx.closePath();
  ctx.fillStyle = PALETTE.cabinRoof;
  ctx.fill();
  // Lit windows and door — the warm heart of every shot.
  if (cabin.lit) {
    ctx.fillStyle = PALETTE.windowGlow;
    const ww = Math.max(1.6, w * 0.15); const wh = Math.max(1.6, h * 0.30);
    ctx.fillRect(-w * 0.36, -h * 0.72, ww, wh);
    ctx.fillRect(w * 0.20, -h * 0.72, ww, wh);
    ctx.strokeStyle = 'rgba(60,35,15,0.9)';
    ctx.lineWidth = Math.max(0.6, w * 0.02);
    ctx.strokeRect(-w * 0.36, -h * 0.72, ww, wh);
    ctx.strokeRect(w * 0.20, -h * 0.72, ww, wh);
  }
  ctx.fillStyle = '#2e1f14';
  ctx.fillRect(-w * 0.07, -h * 0.62, w * 0.14, h * 0.62);
  // Chimney smoke curling into the aurora light.
  if (cabin.lit && w > 12) {
    ctx.fillStyle = 'rgba(220,230,245,0.5)';
    for (let i = 0; i < 4; i++) {
      const ph = (state.animTime * 0.24 + cabin.smokePhase + i * 0.25) % 1;
      const sx = w * 0.30 + ph * w * 0.55;
      const sy = -h - w * 0.30 - ph * h * 1.15;
      ctx.globalAlpha = hazeAlpha(q.depth, 600, 3400) * (1 - ph) * 0.55;
      ctx.beginPath(); ctx.arc(sx, sy, (2 + ph * 7) * q.s * 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawRock(ctx, rock, q) {
  const s = rock.s * q.s;
  if (s < 2) return;
  ctx.save();
  ctx.globalAlpha = hazeAlpha(q.depth, 300, 1500);
  ctx.translate(q.x, q.y);
  ctx.rotate(rock.rot * 0.2);
  ctx.beginPath();
  ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.4, -s * 0.75); ctx.lineTo(s * 0.35, -s);
  ctx.lineTo(s, -s * 0.3); ctx.lineTo(s * 0.8, 0);
  ctx.closePath();
  ctx.fillStyle = '#54677f';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.75); ctx.lineTo(s * 0.35, -s); ctx.lineTo(s * 0.55, -s * 0.55);
  ctx.lineTo(0, -s * 0.45);
  ctx.closePath();
  ctx.fillStyle = '#dbe7f7';
  ctx.fill();
  ctx.restore();
}

function drawTorch(ctx, state, torch, q) {
  if (q.depth < 26) return; // a torch at the camera is a smear, not a light
  const flicker = 0.78 + 0.22 * Math.sin(state.animTime * 11 + torch.phase * 7);
  const r = Math.min(9, Math.max(2.2, 3.1 * q.s)) * flicker;
  const glowR = Math.min(52, r * 5.2);
  const glow = ctx.createRadialGradient(q.x, q.y - r * 2.2, 1, q.x, q.y - r * 2.2, glowR);
  glow.addColorStop(0, 'rgba(255,196,107,0.75)');
  glow.addColorStop(0.4, 'rgba(255,140,60,0.28)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(q.x, q.y - r * 2.2, glowR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2e1f14';
  ctx.lineWidth = Math.max(1, 0.35 * q.s);
  ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - r * 2.6); ctx.stroke();
  ctx.fillStyle = '#ffe3a3';
  ctx.beginPath();
  ctx.ellipse(q.x, q.y - r * 3.1, r * 0.55, r * 1.05, Math.sin(state.animTime * 9 + torch.phase) * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparkles(ctx, state, cam) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  for (const sp of state.world.sparkles) {
    const q = project(cam, sp.x, 0, sp.z);
    if (!q || q.depth > 900 || q.x < 0 || q.x > VIEW.w || q.y > VIEW.h) continue;
    const tw = Math.abs(Math.sin(state.animTime * 2.4 + sp.tw));
    if (tw < 0.72) continue;
    ctx.globalAlpha = (tw - 0.72) * 2.4 * hazeAlpha(q.depth, 120, 900);
    const r = Math.max(0.8, 0.22 * q.s);
    ctx.fillRect(q.x - r, q.y, r * 2, 1.4);
    ctx.fillRect(q.x, q.y - r, 1.4, r * 2);
  }
  ctx.restore();
}
