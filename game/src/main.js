// Aurora Rescue — entry point. Wires input, flight model, missions,
// audio and the layered renderer (sky, terrain, objects, aircraft,
// instruments, screens) into one fixed-canvas loop at 1280×720.

import { VIEW } from './config.js';
import { createState, resetSortie, say } from './state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { updateFlight } from './flight.js';
import { updateMissions } from './missions.js';
import { updateCamera, cameraPose } from './camera.js';
import { drawSky } from './render-sky.js';
import { drawGround } from './render-ground.js';
import { drawObjects } from './render-objects.js';
import { drawPlane } from './render-plane.js';
import { drawInstruments } from './instruments.js';
import {
  drawTitle, drawDebrief, drawLost, drawPauseHelp,
  TITLE_BUTTONS, END_BUTTONS, hitButton,
} from './screens.js';
import { stageShot, shotNumberFromHash } from './shots.js';
import { runSelfTest } from './selftest.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const state = createState();
const input = createInput(canvas);
const audio = createAudio();

// Title backdrop: the ski-plane idling on the strip under the aurora.
function stageTitleBackdrop() {
  resetSortie(state);
  state.screen = 'title';
  state.plane.throttle = 0.22;
  state.camHeading = 0;
}
stageTitleBackdrop();

const shot = shotNumberFromHash(window.location.hash);
if (shot) stageShot(state, shot);

if (window.location.hash === '#test') {
  const result = runSelfTest();
  // Pause and mute are main-loop behaviours; verify them here too.
  const before = { paused: state.paused, muted: state.muted };
  togglePause(state);
  toggleMute(state, audio);
  result.checks.push({
    name: 'pause-and-mute',
    ok: state.paused !== before.paused && state.muted !== before.muted,
    detail: `paused=${state.paused} muted=${state.muted}`,
  });
  result.pass = result.checks.every((c) => c.ok);
  const pre = document.createElement('pre');
  pre.id = 'test-results';
  pre.textContent = JSON.stringify(result, null, 2);
  document.body.appendChild(pre);
  document.title = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  stageTitleBackdrop();
}

function togglePause(s) { s.paused = !s.paused; }
function toggleMute(s, a) { s.muted = !s.muted; a.setMuted(s.muted); }

function startSortie() {
  resetSortie(state);
  state.screen = 'fly';
  audio.unlock();
  audio.flarePop();
}

function handleGlobalKeys() {
  const click = input.clicked;
  if (click || input.pressed.size) audio.unlock();

  if (state.screen === 'title') {
    if (input.hit('Digit1') || hitButton(TITLE_BUTTONS.calm, click)) {
      state.difficulty = 'calm'; audio.click();
    }
    if (input.hit('Digit2') || hitButton(TITLE_BUTTONS.blizzard, click)) {
      state.difficulty = 'blizzard'; audio.click();
    }
    if (input.hit('Enter') || input.hit('Space') || hitButton(TITLE_BUTTONS.start, click)) {
      startSortie();
    }
    return;
  }

  if (state.screen === 'debrief' || state.screen === 'lost') {
    if (input.hit('Enter') || input.hit('KeyR') || hitButton(END_BUTTONS.again, click)) {
      startSortie();
    }
    return;
  }

  // Flying.
  if (input.hit('KeyP') || input.hit('Escape')) togglePause(state);
  if (input.hit('Slash')) state.help = !state.help;
  if (input.hit('KeyM')) {
    toggleMute(state, audio);
    say(state, state.muted ? 'SOUND OFF' : 'SOUND ON', 1.6);
  }
  if (input.hit('KeyC')) {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state, state.camera === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW', 1.6);
  }
  if (input.hit('KeyR')) startSortie();
}

function render() {
  const cam = cameraPose(state);
  drawSky(ctx, state, cam);
  drawGround(ctx, state, cam);
  drawObjects(ctx, state, cam);
  drawPlane(ctx, state);
  if (state.screen === 'fly') drawInstruments(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'debrief') drawDebrief(ctx, state);
  if (state.screen === 'lost') drawLost(ctx, state);
  if (state.screen === 'fly' && (state.paused || state.help)) drawPauseHelp(ctx, state);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  handleGlobalKeys();

  if (!state.shotMode) {
    state.animTime += dt;
    if (state.screen === 'fly' && !state.paused && !state.help) {
      state.time += dt;
      updateFlight(state, input, dt, audio);
      if (state.screen === 'fly') updateMissions(state, input, dt, audio);
      updateCamera(state, dt);
    } else if (state.screen === 'title') {
      // Idle prop and a slow beacon on the title backdrop.
      state.plane.propAngle += dt * 14;
      state.plane.beacon = (state.animTime % 1.4) < 0.12 ? 1 : 0;
    }
    audio.update(state.plane, state.screen === 'fly' && !state.paused);
  }

  render();
  input.endFrame();
}
requestAnimationFrame(frame);

// Exposed for headless verification and curious pilots in the console.
window.auroraRescue = { state, stageShot, runSelfTest };
