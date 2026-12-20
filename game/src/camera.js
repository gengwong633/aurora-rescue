// Chase camera and world-to-screen projection. The camera lags the
// heading a touch and rolls a fraction of the bank, so turns feel flown
// rather than snapped, but it never fights the pilot: the objective ring
// or runway stays where the nose points.

import { VIEW, clamp, lerp, wrapAngle } from './config.js';

export function updateCamera(state, dt) {
  const p = state.plane;
  const lag = state.camera === 'cockpit' ? 14 : 3.4;
  const dh = wrapAngle(p.heading - state.camHeading);
  state.camHeading = wrapAngle(state.camHeading + dh * Math.min(1, dt * lag));
  state.camRoll = lerp(state.camRoll, p.bank * 0.34, Math.min(1, dt * 3.2));
}

// Camera pose for this frame. Chase sits behind and above the tail;
// cockpit sits at the pilot's eyes, just behind the prop arc.
export function cameraPose(state) {
  const p = state.plane;
  const h = state.camHeading;
  const back = state.camera === 'cockpit' ? 1.5 : 58;
  const up = state.camera === 'cockpit' ? 2.4 : 17;
  return {
    x: p.x - Math.sin(h) * back,
    y: Math.max(2.2, p.y + up),
    z: p.z - Math.cos(h) * back,
    heading: h,
    // Nose up pushes the horizon down the frame, and vice versa.
    horizon: VIEW.horizon + p.pitch * 300 + (state.camera === 'cockpit' ? 26 : 0),
    roll: state.camRoll,
  };
}

// Project a world point. Returns null behind the camera. `s` is pixels
// per metre at that depth — every billboard sizes itself from it.
export function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const sin = Math.sin(cam.heading);
  const cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  if (fwd < 3) return null;
  const right = dx * cos - dz * sin;
  const s = VIEW.focal / fwd;
  let sx = VIEW.w / 2 + right * s;
  let sy = cam.horizon + (cam.y - y) * s;
  if (cam.roll) {
    const cx = VIEW.w / 2; const cy = VIEW.h / 2;
    const ox = sx - cx; const oy = sy - cy;
    const cr = Math.cos(cam.roll); const sr = Math.sin(cam.roll);
    sx = cx + ox * cr - oy * sr;
    sy = cy + ox * sr + oy * cr;
  }
  return { x: sx, y: sy, s, depth: fwd };
}

export function projectPolygon(ctx, cam, points) {
  const projected = [];
  for (const pt of points) {
    const q = project(cam, pt.x, pt.y || 0, pt.z);
    if (!q) return false;
    projected.push(q);
  }
  ctx.beginPath();
  projected.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
  ctx.closePath();
  return true;
}

// Distance fade so far features melt into the polar haze instead of
// popping at a hard cull line.
export function hazeAlpha(depth, near = 500, far = 3200) {
  return clamp(1 - (depth - near) / (far - near), 0.12, 1);
}
