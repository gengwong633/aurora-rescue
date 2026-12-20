// Screenshot staging: each #shotN hash puts the real game into a real
// state through the same fields gameplay writes — no mock art, no
// composited frames. The clock is frozen so captures are reproducible.

import { resetSortie, say } from './state.js';

export function stageShot(state, n) {
  resetSortie(state);
  state.shotMode = true;
  state.animTime = 12.4;
  state.message = '';
  const p = state.plane;

  if (n === 1) {
    // Cover: banked chase view, next aurora ring huge ahead over the lake.
    state.screen = 'fly';
    state.phase = 'rings';
    state.ringIndex = 1;
    state.ringsPassed = 1;
    state.world.rings[0].passed = true;
    state.score = 392;
    state.time = 74;
    Object.assign(p, {
      x: 316, y: 168, z: 963, heading: 0.42, pitch: 0.07, bank: -0.40,
      speed: 58, vy: 4.0, throttle: 0.74, fuel: 78, hull: 100, airborne: true,
    });
    say(state, 'RING 1 / 5  +392', 99);
  } else if (n === 2) {
    // Final approach: torch line centred, sink and wind on the panel.
    state.screen = 'fly';
    state.phase = 'landing';
    state.ringsPassed = 5;
    state.ringIndex = 5;
    state.world.rings.forEach((r) => { r.passed = true; });
    state.dropError = 24;
    state.cratesLeft = 1;
    state.score = 2184;
    state.time = 196;
    Object.assign(p, {
      x: 74, y: 44, z: -566, heading: -0.10, pitch: -0.045, bank: -0.10,
      speed: 43, vy: -2.8, throttle: 0.38, fuel: 34, hull: 92, airborne: true,
    });
    say(state, 'FINAL — MIND THE CROSSWIND', 99);
  } else if (n === 3) {
    // Title over the strip at engine start.
    state.screen = 'title';
    Object.assign(p, {
      x: 0, y: 0, z: -196, heading: 0, pitch: 0.02, bank: 0,
      speed: 0, vy: 0, throttle: 0.22, fuel: 100, hull: 100, airborne: false,
    });
  } else if (n === 4) {
    // Debrief after a clean rescue, camp and aurora behind the card.
    state.screen = 'debrief';
    state.phase = 'debrief';
    state.ringsPassed = 5;
    state.ringIndex = 5;
    state.world.rings.forEach((r) => { r.passed = true; });
    state.dropError = 18;
    state.cratesLeft = 1;
    state.landingGrade = 'greased';
    state.score = 2412;
    state.time = 203;
    state.log = { maxAlt: 248, topSpeed: 72, distance: 8640, stallTime: 0, hardKnocks: 0 };
    state.outcome = {
      kind: 'win',
      title: 'GREASED IT HOME',
      detail: 'Rings threaded, supplies delivered, skis back on the torch line. The camp radios its thanks.',
    };
    Object.assign(p, {
      x: -430, y: 112, z: 2260, heading: 0.35, pitch: 0.05, bank: -0.22,
      speed: 52, vy: 2.4, throttle: 0.6, fuel: 41, hull: 92, airborne: true,
    });
  }

  state.camHeading = p.heading;
  state.camRoll = p.bank * 0.34;
  // A few frozen snow streaks so speed reads in a still frame.
  state.streaks = [];
  for (let i = 0; i < 40; i++) {
    const a = i * 2.399963; // golden-angle scatter, deterministic
    const r = 40 + (i % 9) * 22;
    state.streaks.push({
      x: p.x + Math.cos(a) * r,
      y: Math.max(2, p.y + Math.sin(a * 1.7) * 34),
      z: p.z + Math.sin(a) * r,
    });
  }
  return state;
}

export function shotNumberFromHash(hash) {
  const m = /^#shot([1-4])$/.exec(hash || '');
  return m ? Number(m[1]) : 0;
}
