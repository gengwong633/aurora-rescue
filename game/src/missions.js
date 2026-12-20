// The three rescue jobs in one sortie: thread five aurora rings, drop the
// supply crate into the flare circle over the stranded camp, then bring
// the ski-plane home to the torch-lit strip. This module owns objective
// tracking and scoring; the flight model owns whether you arrive intact.

import { CAMP, RUNWAY, clamp, wrapAngle } from './config.js';
import { say, addScore } from './state.js';
import { windVector, damage } from './flight.js';

export function currentObjective(state) {
  const p = state.plane;
  if (state.phase === 'takeoff') {
    return { label: 'TAKE OFF — ROTATE AT 34 m/s', x: 0, z: 900, y: 120 };
  }
  if (state.phase === 'rings') {
    const ring = state.world.rings[state.ringIndex];
    return {
      label: `AURORA RING ${state.ringIndex + 1} / 5`,
      x: ring.x, z: ring.z, y: ring.y, ring,
    };
  }
  if (state.phase === 'drop') {
    return {
      label: state.cratesLeft > 0 ? 'DROP SUPPLIES — SPACE OVER THE FLARE CIRCLE' : 'SUPPLIES AWAY — HEAD HOME',
      x: CAMP.x, z: CAMP.z, y: 90,
    };
  }
  return { label: 'ICE STRIP — LAND ALIGNED AND GENTLE', x: RUNWAY.x, z: RUNWAY.z, y: 0 };
}

export function objectiveReadout(state) {
  const p = state.plane;
  const obj = currentObjective(state);
  const dx = obj.x - p.x; const dz = obj.z - p.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  return { ...obj, dist, relBearing: wrapAngle(bearing - p.heading) };
}

export function updateMissions(state, input, dt, audio) {
  const p = state.plane;
  if (state.phase === 'rings' && p.airborne) checkRing(state, audio);
  if (state.phase === 'drop') {
    if (input.hit('Space') && state.cratesLeft > 0 && !state.crate && p.airborne) {
      releaseCrate(state, audio);
    }
    if (state.crate && !state.crate.landed) updateCrate(state, dt, audio);
  }
  for (const ring of state.world.rings) ring.flash = Math.max(0, ring.flash - dt);
}

function checkRing(state, audio) {
  const p = state.plane;
  const ring = state.world.rings[state.ringIndex];
  if (!ring) return;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (d < ring.r * 0.92) {
    ring.passed = true;
    ring.flash = 1.2;
    state.ringsPassed += 1;
    state.ringIndex += 1;
    // Centred crossings pay more: discipline, not just arrival.
    const centred = clamp(1 - d / ring.r, 0, 1);
    const points = 220 + Math.round(centred * 160);
    addScore(state, points);
    audio.ringChime();
    if (state.ringIndex >= state.world.rings.length) {
      state.phase = 'drop';
      say(state, 'ALL RINGS THREADED — SUPPLY DROP NEXT', 4.5);
      audio.flarePop();
    } else {
      say(state, `RING ${state.ringsPassed} / 5  +${points}`, 2.6);
    }
    return;
  }
  // Clipping the rim: close enough to feel it, costly enough to avoid.
  if (d < ring.r + 7 && state.animTime - (state._clipAt || 0) > 2.5) {
    state._clipAt = state.animTime;
    damage(state, audio, 9, 'CLIPPED THE RING');
  }
}

export function releaseCrate(state, audio) {
  const p = state.plane;
  state.cratesLeft -= 1;
  state.crate = {
    x: p.x, y: Math.max(2, p.y - 2), z: p.z,
    vx: Math.sin(p.heading) * p.speed,
    vy: p.vy - 1,
    vz: Math.cos(p.heading) * p.speed,
    landed: false, error: null, spin: 0,
  };
  audio.dropRelease();
  say(state, 'SUPPLIES AWAY', 2.2);
}

function updateCrate(state, dt, audio) {
  const c = state.crate;
  const wind = windVector(state);
  // Parachute drag: the crate sheds forward speed and drifts with the
  // wind, so the release point is a judgement, not a button press.
  c.vx += (wind.x * 1.6 - c.vx) * dt * 0.55;
  c.vz += (wind.z * 1.6 - c.vz) * dt * 0.55;
  c.vy = Math.max(c.vy - 9.81 * dt, -13);
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  c.spin += dt * 1.7;
  if (c.y > 0) return;

  c.y = 0;
  c.landed = true;
  c.error = Math.round(Math.hypot(c.x - CAMP.x, c.z - CAMP.z));
  audio.crateThud();
  const best = state.dropError === null ? c.error : Math.min(state.dropError, c.error);
  state.dropError = best;
  // Accuracy pay: bullseye inside the flare circle is the rescue.
  const points = c.error <= CAMP.targetRadius
    ? 520 + Math.round((1 - c.error / CAMP.targetRadius) * 380)
    : Math.max(60, 420 - c.error);
  state.dropScore = Math.max(state.dropScore, points);
  addScore(state, points);
  if (c.error <= CAMP.targetRadius) {
    say(state, `SUPPLIES IN THE CIRCLE — ${c.error} m  +${points}`, 4.5);
    audio.flarePop();
    state.phase = 'landing';
  } else if (state.cratesLeft > 0) {
    say(state, `${c.error} m WIDE — ONE CRATE LEFT, COME AROUND`, 4.5);
    state.crate = null;
  } else {
    say(state, `${c.error} m WIDE — NO CRATES LEFT, HEAD HOME`, 4.5);
    state.phase = 'landing';
  }
}
