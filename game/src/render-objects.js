// Moving things in the world: the aurora rings, the falling supply crate,
// ski spray, blowing-snow streaks and the aircraft's shadow on the snow —
// the shadow is the pilot's best altimeter in the last fifty metres.

import { VIEW, PALETTE, clamp } from './config.js';
import { project } from './camera.js';
import { windVector } from './flight.js';

export function drawObjects(ctx, state, cam) {
  drawPlaneShadow(ctx, state, cam);
  drawRings(ctx, state, cam);
  drawCrate(ctx, state, cam);
  drawSpray(ctx, state, cam);
  drawStreaks(ctx, state, cam);
}

function drawPlaneShadow(ctx, state, cam) {
  const p = state.plane;
  if (state.camera === 'cockpit') return;
  const q = project(cam, p.x, 0, p.z);
  if (!q) return;
  const altFade = clamp(1 - p.y / 340, 0.08, 0.62);
  const rx = clamp(15 * q.s * (1 - p.y / 900), 8, 150);
  ctx.save();
  ctx.globalAlpha = altFade;
  ctx.fillStyle = '#22365a';
  ctx.beginPath();
  ctx.ellipse(q.x, q.y, rx, rx * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(q.x, q.y, rx * 0.34, rx * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Rings are the cover image: huge, glowing, numbered, the next one
// pulsing with chevrons walking around its rim toward the opening.
function drawRings(ctx, state, cam) {
  const rings = state.world.rings
    .map((ring) => ({ ring, q: project(cam, ring.x, ring.y, ring.z) }))
    .filter((e) => e.q && e.q.depth < 2800)
    .sort((a, b) => b.q.depth - a.q.depth);
  for (const { ring, q } of rings) {
    const isNext = state.phase === 'rings' && ring.index === state.ringIndex;
    const r = clamp(ring.r * q.s, 4, 430);
    if (q.x < -r - 80 || q.x > VIEW.w + r + 80 || q.y < -r - 80 || q.y > VIEW.h + r) continue;
    const pulse = isNext ? 1 + Math.sin(state.animTime * 4.2) * 0.035 : 1;
    const rr = r * pulse;
    const colour = ring.passed ? PALETTE.good : isNext ? PALETTE.auroraGreen : PALETTE.auroraViolet;
    const alpha = ring.passed ? 0.14 + ring.flash * 0.55 : isNext ? 1 : 0.55;

    ctx.save();
    ctx.globalAlpha = alpha;
    // Light pillar to the snow so the ring's place in the valley reads.
    const foot = project(cam, ring.x, 0, ring.z);
    if (foot && q.depth < 2600) {
      const grad = ctx.createLinearGradient(q.x, q.y, foot.x, foot.y);
      grad.addColorStop(0, 'rgba(61,255,176,0.20)');
      grad.addColorStop(1, 'rgba(61,255,176,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(2, rr * 0.10);
      ctx.beginPath(); ctx.moveTo(q.x, q.y + rr * 0.8); ctx.lineTo(foot.x, foot.y); ctx.stroke();
    }
    // Halo, rim, inner sheen.
    ctx.strokeStyle = colour;
    ctx.globalAlpha = alpha * 0.22;
    ctx.lineWidth = Math.max(5, rr * 0.20);
    ellipseStroke(ctx, q.x, q.y, rr, rr * 0.88);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(3, rr * 0.075);
    ellipseStroke(ctx, q.x, q.y, rr, rr * 0.88);
    ctx.strokeStyle = '#eafff4';
    ctx.lineWidth = Math.max(1.4, rr * 0.028);
    ellipseStroke(ctx, q.x, q.y, rr * 0.94, rr * 0.83);
    if (isNext) {
      ctx.fillStyle = 'rgba(61,255,176,0.07)';
      ctx.beginPath(); ctx.ellipse(q.x, q.y, rr, rr * 0.88, 0, 0, Math.PI * 2); ctx.fill();
      // Chevrons walking the rim.
      ctx.fillStyle = PALETTE.auroraGreen;
      for (let i = 0; i < 8; i++) {
        const a = state.animTime * 1.5 + (i / 8) * Math.PI * 2;
        const cx = q.x + Math.cos(a) * rr;
        const cy = q.y + Math.sin(a) * rr * 0.88;
        const s = clamp(rr * 0.07, 4, 20);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, s * 0.6); ctx.lineTo(-s * 0.7, s * 0.6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // Number badge at the crown.
    if (rr > 26) {
      const bx = q.x; const by = q.y - rr * 0.88;
      const br = clamp(rr * 0.17, 13, 34);
      ctx.fillStyle = ring.passed ? '#0d3a28' : '#0a2e22';
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eafff4';
      ctx.font = `800 ${Math.round(br * 1.15)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ring.passed ? '✓' : String(ring.index + 1), bx, by + 1);
    }
    ctx.restore();
  }
}

function ellipseStroke(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCrate(ctx, state, cam) {
  const c = state.crate;
  if (!c) return;
  const q = project(cam, c.x, c.y, c.z);
  if (!q) return;
  const s = clamp(3.4 * q.s, 3, 90);
  // Shadow first: it tells the pilot where the crate will land.
  const foot = project(cam, c.x, 0, c.z);
  if (foot && !c.landed) {
    ctx.save();
    ctx.globalAlpha = clamp(0.5 - c.y / 500, 0.08, 0.5);
    ctx.fillStyle = '#22365a';
    ctx.beginPath(); ctx.ellipse(foot.x, foot.y, s * 0.8, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(q.x, q.y);
  if (!c.landed) {
    // Parachute canopy and shroud lines.
    ctx.strokeStyle = 'rgba(240,246,255,0.85)';
    ctx.lineWidth = Math.max(1, s * 0.05);
    for (const dx of [-1.15, -0.4, 0.4, 1.15]) {
      ctx.beginPath(); ctx.moveTo(dx * s, -s * 1.5); ctx.lineTo(0, -s * 0.35); ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, -s * 1.35, s * 1.3, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = PALETTE.rescueRed;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -s * 1.35, s * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = PALETTE.planeWhite;
    ctx.fill();
  }
  // Crate with a rescue cross.
  ctx.rotate(c.landed ? 0.08 : Math.sin(c.spin) * 0.14);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-s * 0.55, -s * 0.4, s * 1.1, s * 0.8);
  ctx.strokeStyle = '#5d3f20';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.strokeRect(-s * 0.55, -s * 0.4, s * 1.1, s * 0.8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-s * 0.11, -s * 0.30, s * 0.22, s * 0.60);
  ctx.fillRect(-s * 0.30, -s * 0.11, s * 0.60, s * 0.22);
  ctx.restore();
}

function drawSpray(ctx, state, cam) {
  ctx.save();
  ctx.fillStyle = '#f4f8ff';
  for (const s of state.spray) {
    const q = project(cam, s.x, s.y, s.z);
    if (!q) continue;
    ctx.globalAlpha = clamp(s.life, 0, 0.85);
    const r = clamp(0.55 * q.s, 1, 9);
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Blowing snow: streak direction mixes crosswind and airspeed, so the
// pilot sees the drift that will matter on final approach.
function drawStreaks(ctx, state, cam) {
  const p = state.plane;
  const wind = windVector(state);
  const rel = wind.dir !== undefined ? Math.atan2(wind.x, wind.z) - p.heading : 0;
  const slant = clamp(Math.sin(rel) * wind.speed * 0.05, -0.7, 0.7);
  ctx.save();
  ctx.strokeStyle = 'rgba(240,247,255,0.55)';
  ctx.lineWidth = 1.6;
  const len = 7 + p.speed * 0.22 + wind.speed * 0.8;
  for (const s of state.streaks) {
    const q = project(cam, s.x, s.y, s.z);
    if (!q || q.x < -40 || q.x > VIEW.w + 40 || q.y < 0 || q.y > VIEW.h) continue;
    const scale = clamp(q.s * 0.14, 0.35, 1.6);
    ctx.globalAlpha = clamp(0.16 + q.s * 0.05, 0.16, 0.6);
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    ctx.lineTo(q.x + slant * len * scale, q.y + len * scale * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}
