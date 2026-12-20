// Aurora Rescue — shared constants, palette and mission layout.
// One polar-night palette drives sky, terrain, aircraft and instruments,
// so every screen reads as the same place at the same hour.

export const VIEW = { w: 1280, h: 720, focal: 830, horizon: 316 };

export const PALETTE = {
  skyTop: '#070d2b',
  skyMid: '#12204d',
  skyLow: '#27406e',
  auroraGreen: '#3dffb0',
  auroraTeal: '#22d3c5',
  auroraViolet: '#9b5cff',
  moon: '#f4f1de',
  snowLit: '#dbe7f7',
  snowMid: '#a9c0de',
  snowShadow: '#5f7cab',
  snowDeep: '#3c5680',
  ice: '#7fb6d9',
  iceDeep: '#3e74a6',
  pine: '#123527',
  pineLit: '#1e5c40',
  cabinWood: '#5a3d2b',
  cabinRoof: '#e8eef7',
  windowGlow: '#ffb347',
  flare: '#ff7847',
  torch: '#ffc46b',
  rescueRed: '#d92b2b',
  rescueRedDark: '#9c1a1a',
  planeWhite: '#f2f4f8',
  planeShade: '#b9c4d6',
  ink: '#0a1024',
  panel: '#10182e',
  panelEdge: '#2c3d63',
  gaugeFace: '#0d1526',
  needle: '#ffd166',
  hudText: '#eaf2ff',
  hudDim: '#9fb4d8',
  good: '#3dffb0',
  warn: '#ffb347',
  bad: '#ff5a5a',
};

// Flight-model tuning, in metres and seconds. The numbers are chosen so a
// disciplined pilot feels every trade: climb bleeds speed, bank bleeds both,
// full throttle drinks fuel, and the stall always announces itself first.
export const FLIGHT = {
  stallSpeed: 27, // m/s, below this the wing lets go
  rotateSpeed: 34, // m/s, skis leave the ice
  cruiseSpeed: 56,
  maxSpeed: 104,
  overspeed: 92, // buffet begins
  maxBank: 1.05, // radians, about 60 degrees
  maxPitch: 0.52,
  turnRate: 0.62, // rad/s at full bank, scaled by speed
  gravity: 9.81,
  fuelBurnIdle: 0.055, // percent per second
  fuelBurnFull: 0.62,
};

// The sortie, laid out north of the ice strip. Rings first (climb and turn
// discipline), then the supply drop over the stranded camp, then home to a
// torch-lit landing with whatever fuel and hull remain.
export const RUNWAY = { x: 0, z: 0, halfLength: 280, halfWidth: 19, heading: 0 };
export const LAKE = { x: 430, z: 760, rx: 540, rz: 400 };
export const CAMP = { x: -720, z: 2720, targetRadius: 78 };
export const RINGS = [
  { x: 0, z: 720, y: 128, r: 44 },
  { x: 430, z: 1120, y: 178, r: 44 },
  { x: -60, z: 1520, y: 222, r: 44 },
  { x: -640, z: 1900, y: 176, r: 44 },
  { x: -300, z: 2320, y: 138, r: 44 },
];

export const DIFFICULTY = {
  calm: { label: 'CALM', wind: 2.2, gust: 0.7, fuel: 100 },
  blizzard: { label: 'BLIZZARD', wind: 8.5, gust: 3.4, fuel: 88 },
};

export const PHASES = ['takeoff', 'rings', 'drop', 'landing', 'debrief'];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  const d = Math.round((rad * 180) / Math.PI) % 360;
  return (d + 360) % 360;
}
export function compassPoint(deg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(deg / 45) % 8];
}
