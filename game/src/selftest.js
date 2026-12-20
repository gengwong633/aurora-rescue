// Headless core-flow verification (#test): flies the real flight model
// and mission logic through takeoff, a ring, the drop, good and bad
// landings, a stall and a crash, then reports each check as JSON in the
// page. The same code paths a player uses — no parallel simulation.

import { createState, resetSortie } from './state.js';
import { updateFlight } from './flight.js';
import { updateMissions } from './missions.js';
import { CAMP } from './config.js';

const silentAudio = new Proxy({}, { get: () => () => {} });

function fakeInput() {
  const input = {
    keys: new Set(), pressed: new Set(), wheelSteps: 0,
    mouseBank: 0, mousePitch: 0, mouseActiveUntil: 0, clicked: null,
  };
  input.down = (...codes) => codes.some((c) => input.keys.has(c));
  input.hit = (code) => input.pressed.has(code);
  input.endFrame = () => { input.pressed.clear(); input.clicked = null; input.wheelSteps = 0; };
  return input;
}

function freshSortie() {
  const state = createState();
  state.screen = 'fly';
  resetSortie(state);
  state.screen = 'fly';
  return { state, input: fakeInput() };
}

function step(state, input, seconds, eachFrame) {
  const dt = 1 / 60;
  const frames = Math.round(seconds / dt);
  for (let i = 0; i < frames; i++) {
    if (eachFrame) eachFrame(state, input, i);
    state.animTime += dt;
    if (state.screen === 'fly') state.time += dt;
    updateFlight(state, input, dt, silentAudio);
    updateMissions(state, input, dt, silentAudio);
    input.endFrame();
    if (state.screen !== 'fly') break;
  }
}

export function runSelfTest() {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });

  // 1. Takeoff: throttle up, rotate at speed, phase advances to rings.
  {
    const { state, input } = freshSortie();
    input.keys.add('KeyW');
    step(state, input, 24, (s, inp) => {
      if (s.plane.speed >= 34 && s.plane.y < 55) inp.keys.add('ArrowUp');
      if (s.plane.y >= 55) inp.keys.delete('ArrowUp');
    });
    check('takeoff', state.plane.airborne && state.phase === 'rings',
      `airborne=${state.plane.airborne} phase=${state.phase} speed=${state.plane.speed.toFixed(1)} alt=${state.plane.y.toFixed(1)}`);
  }

  // 2. Ring pass: fly the first ring line and thread it.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    state.phase = 'rings';
    Object.assign(p, { x: 0, y: 128, z: 430, heading: 0, speed: 56, throttle: 0.72, airborne: true });
    step(state, input, 9);
    check('ring-pass', state.ringsPassed === 1 && state.ringIndex === 1,
      `rings=${state.ringsPassed} score=${state.score}`);
  }

  // 3. Supply drop: release upwind of the camp, crate lands and scores.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    state.phase = 'drop';
    state.ringsPassed = 5; state.ringIndex = 5;
    Object.assign(p, {
      x: CAMP.x, y: 105, z: CAMP.z - 620, heading: 0, speed: 50, throttle: 0.62, airborne: true,
    });
    let released = false;
    step(state, input, 26, (s, inp) => {
      // Hold altitude roughly level on the run-in.
      if (s.plane.y < 96) inp.keys.add('ArrowUp'); else inp.keys.delete('ArrowUp');
      if (!released && s.plane.z > CAMP.z - 118) {
        inp.pressed.add('Space');
        released = true;
      }
      // Second crate if the first fell wide.
      if (released && s.phase === 'drop' && !s.crate && s.cratesLeft > 0
        && Math.abs(s.plane.z - (CAMP.z - 118)) < 14 && s.plane.heading < 0.2) {
        inp.pressed.add('Space');
      }
    });
    check('supply-drop', state.dropError !== null,
      `error=${state.dropError} phase=${state.phase} cratesLeft=${state.cratesLeft} score=${state.score}`);
  }

  // 4. Good landing on the strip wins the sortie.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    state.phase = 'landing';
    state.ringsPassed = 5; state.dropError = 21;
    Object.assign(p, {
      x: 2, y: 1.4, z: -190, heading: 0.01, pitch: -0.045, speed: 42,
      throttle: 0.3, airborne: true, vy: -1.9,
    });
    step(state, input, 6);
    check('landing-good-win', state.screen === 'debrief' && state.landingGrade !== null,
      `screen=${state.screen} grade=${state.landingGrade} hull=${Math.round(p.hull)}`);
  }

  // 5. Bad landing: fast and steep onto the strip breaks the hull.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    state.phase = 'landing';
    Object.assign(p, {
      x: 0, y: 1.6, z: -120, heading: 0, pitch: -0.17, speed: 67,
      throttle: 0.1, airborne: true, vy: -11,
    });
    step(state, input, 5);
    check('landing-bad', state.screen === 'lost' || p.hull < 60,
      `screen=${state.screen} hull=${Math.round(p.hull)} outcome=${state.outcome && state.outcome.title}`);
  }

  // 6. Stall: slow, power off — nose drops, warning logic engages.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    Object.assign(p, { x: 0, y: 240, z: 900, heading: 0, speed: 21, throttle: 0, airborne: true });
    let sawStall = false;
    step(state, input, 3, (s) => { if (s.plane.stalled) sawStall = true; });
    check('stall', sawStall && state.log.stallTime > 0.4,
      `stalled=${sawStall} stallTime=${state.log.stallTime.toFixed(2)} pitch=${p.pitch.toFixed(2)}`);
  }

  // 7. Crash: steep and fast into open snow.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    Object.assign(p, {
      x: 620, y: 2.2, z: 300, heading: 0.6, pitch: -0.3, speed: 72,
      throttle: 0.2, airborne: true, vy: -21,
    });
    step(state, input, 4);
    check('crash', state.screen === 'lost' && state.outcome.kind === 'crash',
      `screen=${state.screen} outcome=${state.outcome && state.outcome.title}`);
  }

  // 8. Fuel burn and wind drift actually move the numbers.
  {
    const { state, input } = freshSortie();
    const p = state.plane;
    Object.assign(p, { x: 0, y: 180, z: 800, heading: 0, speed: 58, throttle: 1, airborne: true });
    const fuel0 = p.fuel; const x0 = p.x;
    step(state, input, 10);
    check('fuel-and-wind', p.fuel < fuel0 - 3 && Math.abs(p.x - x0) > 4,
      `fuel ${fuel0.toFixed(1)}->${p.fuel.toFixed(1)} driftX=${(p.x - x0).toFixed(1)}`);
  }

  return { pass: checks.every((c) => c.ok), checks };
}
