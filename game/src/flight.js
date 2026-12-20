// The flight model. Deliberately readable physics, tuned for discipline:
// speed trades against climb, banked turns bleed energy unless throttle
// compensates, the stall drops the nose with a horn and a shake, a dive
// past overspeed buffets, and fuel burn punishes a heavy right hand.

import { FLIGHT, clamp, lerp, wrapAngle } from './config.js';
import { onRunway, onLake, peakHeightAt } from './world.js';
import { say, addScore } from './state.js';
import { steerAxes } from './input.js';

export function windVector(state) {
  const gust = Math.sin(state.animTime * 0.7 + state.wind.gustPhase) * 0.5
    + Math.sin(state.animTime * 2.3) * 0.3;
  const speed = Math.max(0, state.wind.speed + gust * state.wind.speed * 0.35);
  return { x: Math.sin(state.wind.dir) * speed, z: Math.cos(state.wind.dir) * speed, speed };
}

export function updateFlight(state, input, dt, audio) {
  const p = state.plane;
  const axes = steerAxes(input);

  // Throttle: W/S, Shift/Ctrl, or the mouse wheel in notches.
  if (input.down('KeyW', 'ShiftLeft', 'ShiftRight')) p.throttle += dt * 0.55;
  if (input.down('KeyS', 'ControlLeft', 'ControlRight')) p.throttle -= dt * 0.55;
  if (input.wheelSteps) p.throttle += input.wheelSteps * 0.08;
  p.throttle = clamp(p.throttle, 0, 1);
  const thrust = p.fuel > 0 ? p.throttle : 0;

  // Fuel: idle sips, full throttle drinks. Running dry is a glide home
  // or a ditch on the ice — the gauge is a route-planning instrument.
  p.fuel = Math.max(0, p.fuel - dt * lerp(FLIGHT.fuelBurnIdle, FLIGHT.fuelBurnFull, thrust * thrust));
  if (p.fuel <= 0 && !state._fuelWarned) {
    state._fuelWarned = true;
    say(state, 'TANKS DRY — GLIDE FOR THE ICE STRIP', 5);
  }

  p.propAngle += dt * (4 + thrust * 46 + p.speed * 0.35);
  p.beacon = (state.animTime % 1.4) < 0.12 ? 1 : 0;

  if (!p.airborne) {
    updateGroundRoll(state, axes, thrust, dt, audio);
  } else {
    updateAirborne(state, axes, thrust, dt, audio);
  }

  // Logbook for the debrief.
  state.log.maxAlt = Math.max(state.log.maxAlt, p.y);
  state.log.topSpeed = Math.max(state.log.topSpeed, p.speed);
  if (p.stalled) state.log.stallTime += dt;

  updateParticles(state, dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);
}

function updateGroundRoll(state, axes, thrust, dt, audio) {
  const p = state.plane;
  const accel = thrust * 15 - 0.0022 * p.speed * p.speed - 1.1;
  p.speed = clamp(p.speed + accel * dt, 0, FLIGHT.maxSpeed);
  // Ski steering: gentle at speed, useless standing still.
  p.heading += axes.bank * 0.34 * dt * clamp(p.speed / 26, 0, 1.2);
  p.bank = lerp(p.bank, axes.bank * 0.12, dt * 5);
  p.pitch = lerp(p.pitch, 0.02, dt * 4);
  movePlane(state, dt, 1);
  if (p.speed > 14 && Math.random() < 0.75) spawnSpray(state, 2);

  const rotate = p.speed >= FLIGHT.rotateSpeed && axes.pitch > 0.25;
  const forced = p.speed >= 54;
  if (rotate || forced) {
    p.airborne = true;
    p.vy = p.speed * 0.16;
    p.pitch = 0.17;
    if (state.phase === 'takeoff') {
      state.phase = 'rings';
      say(state, 'AIRBORNE — THREAD THE AURORA RINGS', 4);
      audio.flarePop();
    } else {
      say(state, 'AIRBORNE AGAIN', 2.5);
    }
  }
}

function updateAirborne(state, axes, thrust, dt, audio) {
  const p = state.plane;
  p.stalled = p.speed < FLIGHT.stallSpeed;
  p.buffeting = p.speed > FLIGHT.overspeed;

  // Attitude chases the stick; a stall overrides the pilot and drops
  // the nose until speed rebuilds. That recovery dive is the lesson.
  const pitchTarget = p.stalled ? -0.38 : axes.pitch * FLIGHT.maxPitch;
  const bankTarget = axes.bank * FLIGHT.maxBank;
  const authority = clamp(p.speed / 42, 0.45, 1.25);
  p.pitch = lerp(p.pitch, pitchTarget, dt * 2.1 * authority);
  p.bank = lerp(p.bank, bankTarget, dt * 2.6 * authority);

  // Energy: thrust minus drag minus the gravity bill for climbing,
  // minus what a banked wing spends turning.
  const drag = 0.0034 * p.speed * p.speed + Math.abs(Math.sin(p.bank)) * 2.6;
  const gravityBill = FLIGHT.gravity * Math.sin(p.pitch) * 0.92;
  p.speed = clamp(p.speed + (thrust * 16.5 - drag - gravityBill) * dt, 6, FLIGHT.maxSpeed);

  // Turn: bank does the work, slower aircraft turn tighter.
  p.heading = wrapAngle(p.heading
    + Math.sin(p.bank) * FLIGHT.turnRate * clamp(46 / Math.max(p.speed, 24), 0.55, 1.45) * dt);

  const liftSink = (1 - Math.cos(p.bank)) * 7.5;
  // Vertical speed has inertia: the sink you carry into the flare is the
  // sink you touch down with, not whatever the stick did last frame.
  const targetVy = p.speed * Math.sin(p.pitch) - liftSink - (p.stalled ? 9.5 : 0);
  p.vy = lerp(p.vy, targetVy, Math.min(1, dt * (p.stalled ? 3.2 : 1.9)));
  p.y += p.vy * dt;
  movePlane(state, dt, Math.cos(p.pitch));

  if (p.stalled) {
    state.shake = Math.max(state.shake, 0.55);
    state.warning = 'STALL — NOSE DOWN, REGAIN SPEED';
    if (state.animTime - (state._hornAt || 0) > 0.55) {
      state._hornAt = state.animTime;
      audio.stallHorn();
    }
  } else if (p.buffeting) {
    state.shake = Math.max(state.shake, 0.4);
    state.warning = 'OVERSPEED — EASE THE DIVE';
  } else if (p.fuel < 14 && p.fuel > 0) {
    state.warning = 'LOW FUEL';
  } else {
    state.warning = '';
  }

  // Terrain strike on a peak shoulder ends the sortie on the rocks.
  const peakH = peakHeightAt(state.world, p.x, p.z);
  if (peakH > 12 && p.y < peakH) {
    endLost(state, audio, 'crash', 'INTO THE PEAK',
      'The ridge rose faster than the climb. The rescue beacon is still lit — fly the valley, not the mountain.');
    return;
  }
  if (p.y <= 0) touchdown(state, dt, audio);
}

function movePlane(state, dt, forwardScale) {
  const p = state.plane;
  const wind = windVector(state);
  const fwd = p.speed * forwardScale;
  const vx = Math.sin(p.heading) * fwd + (p.airborne ? wind.x : wind.x * 0.15);
  const vz = Math.cos(p.heading) * fwd + (p.airborne ? wind.z : wind.z * 0.15);
  p.x += vx * dt;
  p.z += vz * dt;
  state.log.distance += Math.hypot(vx, vz) * dt;
  // Soft valley walls: nudge a wandering pilot back toward the mission.
  const d = Math.hypot(p.x, p.z - 1100);
  if (d > 3400) {
    p.x *= 1 - dt * 0.05;
    p.z = 1100 + (p.z - 1100) * (1 - dt * 0.05);
    say(state, 'TURN BACK — THE CAMP IS IN THE VALLEY', 2.5);
  }
}

// Touchdown grading is where the sortie is won or lost. Aligned, gentle
// and slow on the torch line is a greased landing; anything else costs
// hull, and a hard arrival off-strip ends the night early.
function touchdown(state, dt, audio) {
  const p = state.plane;
  const sink = -p.vy;
  const strip = onRunway(p.x, p.z);
  const alignErr = Math.min(
    Math.abs(wrapAngle(p.heading)), Math.abs(wrapAngle(p.heading - Math.PI)),
  );
  p.y = 0;
  spawnSpray(state, 26);

  if (strip && alignErr < 0.62) {
    if (sink > 7.5 || p.speed > 68) {
      damage(state, audio, sink > 10 ? 100 : 46, 'SLAMMED ONTO THE ICE');
      if (state.screen === 'fly') settleOnStrip(state, audio, 'hard');
      return;
    }
    const grade = sink <= 2.2 && p.speed <= 46 ? 'greased'
      : sink <= 4.2 && p.speed <= 56 ? 'firm' : 'hard';
    if (grade === 'hard') damage(state, audio, 18, 'HARD ARRIVAL — HULL DENTED');
    settleOnStrip(state, audio, grade);
    return;
  }

  // Off-strip: a gentle arrival on lake ice or snow is a ditch you walk
  // away from; a fast or steep one is a crash.
  if (sink <= 3.4 && p.speed <= 44 && Math.abs(p.bank) < 0.35) {
    const where = onLake(p.x, p.z) ? 'ON THE FROZEN LAKE' : 'IN DEEP SNOW';
    if (state.phase === 'landing') {
      endLost(state, audio, 'ditched', `DITCHED ${where}`,
        'Skis down safe, but short of the torch line. The camp got its supplies; the walk home is long.');
    } else {
      endLost(state, audio, 'ditched', `DOWN ${where}`,
        'A gentle arrival in the wrong place. The flare still burns over the camp, unanswered.');
    }
    return;
  }
  endLost(state, audio, 'crash', 'CRASHED ON THE ICE',
    `Touched down at ${Math.round(p.speed)} m/s sinking ${sink.toFixed(1)} m/s, off the strip. The aurora keeps the watch tonight.`);
}

function settleOnStrip(state, audio, grade) {
  const p = state.plane;
  p.airborne = false;
  p.vy = 0;
  p.pitch = 0.02;
  p.bank *= 0.3;
  audio.skiScrape();
  if (state.phase === 'landing') {
    state.landingGrade = grade;
    const points = grade === 'greased' ? 600 : grade === 'firm' ? 420 : 200;
    addScore(state, points);
    state.phase = 'debrief';
    state.screen = 'debrief';
    state.outcome = {
      kind: 'win',
      title: grade === 'greased' ? 'GREASED IT HOME' : 'HOME ON THE ICE',
      detail: 'Rings threaded, supplies delivered, skis back on the torch line. The camp radios its thanks.',
    };
    audio.fanfare();
  } else {
    say(state, 'TOUCH-AND-GO — THROTTLE UP TO CLIMB AWAY', 3.5);
  }
}

export function damage(state, audio, amount, label) {
  const p = state.plane;
  p.hull = Math.max(0, p.hull - amount);
  state.log.hardKnocks += 1;
  state.shake = Math.max(state.shake, 0.8);
  audio.hardKnock();
  if (p.hull <= 0) {
    endLost(state, audio, 'crash', 'HULL BROKEN',
      'One knock too many. The ski-plane settles into the snow under the aurora.');
  } else {
    say(state, `${label} — HULL ${Math.round(p.hull)}%`, 3.5);
  }
}

export function endLost(state, audio, kind, title, detail) {
  if (state.screen !== 'fly') return;
  state.screen = 'lost';
  state.outcome = { kind, title, detail };
  state.shake = 1;
  if (kind === 'crash') audio.crash();
  else audio.skiScrape();
  spawnSpray(state, 40);
}

function spawnSpray(state, n) {
  const p = state.plane;
  for (let i = 0; i < n; i++) {
    state.spray.push({
      x: p.x + (Math.random() - 0.5) * 6, y: 0.4, z: p.z + (Math.random() - 0.5) * 6,
      vx: -Math.sin(p.heading) * p.speed * 0.35 + (Math.random() - 0.5) * 7,
      vy: 2 + Math.random() * 5,
      vz: -Math.cos(p.heading) * p.speed * 0.35 + (Math.random() - 0.5) * 7,
      life: 0.7 + Math.random() * 0.7,
    });
  }
  if (state.spray.length > 320) state.spray.splice(0, state.spray.length - 320);
}

function updateParticles(state, dt) {
  for (const s of state.spray) {
    s.life -= dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    s.vy -= 9.8 * dt * 0.7;
    if (s.y < 0) s.y = 0;
  }
  state.spray = state.spray.filter((s) => s.life > 0);

  // Blowing snow streaks: density and speed sell airspeed and crosswind.
  const p = state.plane;
  const wind = windVector(state);
  const want = p.airborne ? 46 : 22;
  while (state.streaks.length < want) {
    state.streaks.push({
      x: p.x + (Math.random() - 0.5) * 320,
      y: Math.max(1, p.y + (Math.random() - 0.5) * 90),
      z: p.z + (Math.random() - 0.5) * 320,
    });
  }
  for (const s of state.streaks) {
    s.x += wind.x * 2.4 * dt;
    s.z += wind.z * 2.4 * dt;
    const dx = s.x - p.x; const dz = s.z - p.z;
    if (dx * dx + dz * dz > 210 * 210 || Math.abs(s.y - p.y) > 90) {
      s.x = p.x + (Math.random() - 0.5) * 320;
      s.y = Math.max(1, p.y + (Math.random() - 0.5) * 90);
      s.z = p.z + (Math.random() - 0.5) * 320;
    }
  }
}
