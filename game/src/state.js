// Sortie state: one object every system reads and the flight model writes.
// Screens are explicit (title / fly / debrief / lost) so the renderer never
// guesses what to draw, and the log keeps the numbers the debrief grades.

import { DIFFICULTY, RUNWAY } from './config.js';
import { buildWorld } from './world.js';

export function createState() {
  return {
    screen: 'title', // title | fly | debrief | lost
    difficulty: 'calm',
    paused: false,
    help: false,
    muted: false,
    camera: 'chase', // chase | cockpit
    time: 0, // sortie clock, seconds
    animTime: 0, // always-running clock for aurora, torches, prop
    phase: 'takeoff', // takeoff | rings | drop | landing
    message: '',
    messageUntil: 0,
    warning: '',
    plane: freshPlane(),
    camHeading: 0,
    camRoll: 0,
    wind: { dir: 2.35, speed: 2.2, gustPhase: 0 },
    crate: null, // {x,y,z,vx,vy,vz,landed,error} once released
    cratesLeft: 2,
    dropError: null,
    dropScore: 0,
    ringsPassed: 0,
    ringIndex: 0,
    landingGrade: null,
    score: 0,
    outcome: null, // {kind:'win'|'crash'|'ditched'|'fuel', title, detail}
    log: freshLog(),
    shake: 0,
    spray: [], // ski-spray particles on touchdown / takeoff run
    streaks: [], // blowing-snow speed cues
    shotMode: false,
    world: buildWorld(),
  };
}

function freshPlane() {
  return {
    x: RUNWAY.x, y: 0, z: -RUNWAY.halfLength + 42,
    heading: 0, pitch: 0, bank: 0,
    speed: 0, vy: 0, throttle: 0,
    fuel: 100, hull: 100,
    airborne: false, stalled: false, buffeting: false,
    propAngle: 0, beacon: 0,
  };
}

function freshLog() {
  return { maxAlt: 0, topSpeed: 0, distance: 0, stallTime: 0, hardKnocks: 0 };
}

export function resetSortie(state) {
  const diff = DIFFICULTY[state.difficulty];
  state.plane = freshPlane();
  state.plane.fuel = diff.fuel;
  state.world = buildWorld();
  state.phase = 'takeoff';
  state.time = 0;
  state.paused = false;
  state.help = false;
  state.crate = null;
  state.cratesLeft = 2;
  state.dropError = null;
  state.dropScore = 0;
  state.ringsPassed = 0;
  state.ringIndex = 0;
  state.landingGrade = null;
  state.score = 0;
  state.outcome = null;
  state.log = freshLog();
  state.shake = 0;
  state.spray = [];
  state.camHeading = 0;
  state.camRoll = 0;
  // Crosswind from the west-northwest: it matters most on final approach,
  // where it tries to walk the skis off the torch line.
  state.wind = { dir: 2.35, speed: diff.wind, gustPhase: 0 };
  say(state, 'THROTTLE UP — ROTATE AT 34 m/s', 5);
}

export function say(state, text, seconds = 3.5) {
  state.message = text;
  state.messageUntil = state.animTime + seconds;
}

export function addScore(state, points) {
  state.score += Math.round(points);
}

// Final grade from everything the sortie earned: rings, drop accuracy,
// landing quality, fuel in hand and time. S is a rescue flown clean.
export function finalGrade(state) {
  const p = state.plane;
  const timeBonus = Math.max(0, 420 - state.time) * 1.2;
  const total = state.score + p.fuel * 4 + p.hull * 2 + timeBonus;
  const grade = total >= 2600 ? 'S' : total >= 2050 ? 'A' : total >= 1500 ? 'B' : 'C';
  return { total: Math.round(total), grade, timeBonus: Math.round(timeBonus) };
}
