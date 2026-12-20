// Keyboard and mouse, one plain object the flight model samples each tick.
// Mouse steering is positional (offset from centre = desired bank/pitch)
// and only takes over while the pointer is actually moving, so a resting
// mouse never fights the keys.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseBank: 0, mousePitch: 0, mouseActiveUntil: 0,
    clicked: null, // {x,y} consumed by screens each frame
    wheelSteps: 0,
    pressed: new Set(), // edge-triggered keys, consumed each frame
  };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
  ]);

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseBank = clampUnit(nx * 1.15);
    input.mousePitch = clampUnit(-ny * 1.05);
    input.mouseActiveUntil = performance.now() + 1600;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clicked = {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelSteps += e.deltaY < 0 ? 1 : -1;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.down = (...codes) => codes.some((c) => input.keys.has(c));
  input.hit = (code) => input.pressed.has(code);
  input.endFrame = () => { input.pressed.clear(); input.clicked = null; input.wheelSteps = 0; };
  return input;
}

function clampUnit(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }

// Desired bank/pitch in -1..1 from keys first, mouse second.
export function steerAxes(input) {
  let bank = 0; let pitch = 0;
  if (input.down('ArrowLeft', 'KeyA')) bank -= 1;
  if (input.down('ArrowRight', 'KeyD')) bank += 1;
  if (input.down('ArrowUp')) pitch += 1; // casual convention: up = climb
  if (input.down('ArrowDown')) pitch -= 1;
  if (bank === 0 && pitch === 0 && performance.now() < input.mouseActiveUntil) {
    bank = input.mouseBank;
    pitch = input.mousePitch;
  }
  return { bank, pitch };
}
