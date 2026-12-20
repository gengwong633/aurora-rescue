// The polar-night world: seeded terrain features the renderer projects.
// Everything is generated once from a fixed seed, so the lake, the pine
// belts, the cabins and the peaks sit in the same place on every sortie —
// a pilot can learn the valley the way a real rescue pilot would.

import { RUNWAY, LAKE, CAMP, RINGS } from './config.js';

// Small deterministic RNG (mulberry32). No Math.random anywhere in the
// world build: screenshots and replays must stage identical terrain.
export function seededRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function insideLake(x, z, pad = 0) {
  const dx = (x - LAKE.x) / (LAKE.rx + pad);
  const dz = (z - LAKE.z) / (LAKE.rz + pad);
  return dx * dx + dz * dz < 1;
}
function nearRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < 90 && Math.abs(z - RUNWAY.z) < RUNWAY.halfLength + 160;
}
function nearCamp(x, z) {
  const dx = x - CAMP.x; const dz = z - CAMP.z;
  return dx * dx + dz * dz < 170 * 170;
}

export function buildWorld() {
  const rng = seededRng(20261220);
  const world = {
    pines: [], drifts: [], sparkles: [], cracks: [], cabins: [],
    peaks: [], torches: [], stars: [], forestBelts: [], rocks: [],
  };

  // Pine forest: clustered belts, kept off the lake, strip and camp.
  for (let i = 0; i < 1500; i++) {
    const x = (rng() - 0.5) * 6400;
    const z = -1400 + rng() * 5600;
    if (insideLake(x, z, 30) || nearRunway(x, z) || nearCamp(x, z)) continue;
    // Cluster: reject loners in open snow so belts read as forest.
    const belt = Math.sin(x * 0.0016 + 1.7) + Math.cos(z * 0.0011 - 0.6);
    if (belt < -0.55 && rng() < 0.82) continue;
    world.pines.push({ x, z, h: 17 + rng() * 17, lean: (rng() - 0.5) * 0.06, tone: rng() });
  }

  // Wind-carved snow drifts: long blue-shadow ellipses on open snow.
  for (let i = 0; i < 420; i++) {
    const x = (rng() - 0.5) * 6000;
    const z = -1200 + rng() * 5200;
    if (insideLake(x, z) || nearRunway(x, z)) continue;
    world.drifts.push({ x, z, rx: 26 + rng() * 70, rz: 7 + rng() * 16, rot: rng() * Math.PI, tone: rng() });
  }

  // Snow sparkle points near the flight path.
  for (let i = 0; i < 500; i++) {
    world.sparkles.push({
      x: (rng() - 0.5) * 3600, z: -600 + rng() * 4200, tw: rng() * Math.PI * 2,
    });
  }

  // Cracked ice: jagged polylines frozen into the lake surface.
  for (let i = 0; i < 26; i++) {
    const pts = [];
    let x = LAKE.x + (rng() - 0.5) * LAKE.rx * 1.5;
    let z = LAKE.z + (rng() - 0.5) * LAKE.rz * 1.5;
    let ang = rng() * Math.PI * 2;
    const steps = 4 + Math.floor(rng() * 5);
    for (let s = 0; s < steps; s++) {
      pts.push({ x, z });
      ang += (rng() - 0.5) * 1.1;
      x += Math.cos(ang) * (36 + rng() * 60);
      z += Math.sin(ang) * (36 + rng() * 60);
    }
    world.cracks.push(pts);
  }

  // Cabins: the stranded camp around the drop target, plus a home cluster
  // by the strip and two lonely waypoints under the ring line.
  const cabinAt = (x, z, rot, lit) => world.cabins.push({
    x, z, rot, w: 15 + rng() * 7, d: 11 + rng() * 5, h: 6.5 + rng() * 2.5,
    lit, smokePhase: rng() * Math.PI * 2,
  });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4;
    const r = 105 + rng() * 85;
    cabinAt(CAMP.x + Math.cos(a) * r, CAMP.z + Math.sin(a) * r * 0.8, rng() * Math.PI, true);
  }
  cabinAt(-95, -190, 0.2, true); cabinAt(-120, -120, -0.15, true);
  cabinAt(105, -230, 0.1, true); cabinAt(130, 240, 0.4, false);
  cabinAt(300, 1280, 0.7, true); cabinAt(-420, 2050, -0.5, true);
  cabinAt(620, 300, 0.3, false); cabinAt(-880, 900, 1.1, true);

  // Jagged peaks ringing the valley. They are scenery and a hazard: fly
  // into one below its shoulder and the sortie ends on the rocks.
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rng() * 0.14;
    const r = 3300 + rng() * 1100;
    world.peaks.push({
      x: Math.sin(a) * r, z: 900 + Math.cos(a) * r,
      h: 330 + rng() * 380, w: 620 + rng() * 620,
      jag: [rng(), rng(), rng(), rng()], tone: rng(),
    });
  }

  // Torch line down both edges of the ice strip.
  for (let z = -RUNWAY.halfLength; z <= RUNWAY.halfLength; z += 56) {
    world.torches.push({ x: -RUNWAY.halfWidth - 4, z, phase: rng() * 9 });
    world.torches.push({ x: RUNWAY.halfWidth + 4, z, phase: rng() * 9 });
  }

  // Stars for the sky dome (screen-space, parallaxed by heading).
  for (let i = 0; i < 260; i++) {
    world.stars.push({ az: rng() * Math.PI * 2, el: Math.pow(rng(), 1.6), tw: rng() * 9, s: 0.6 + rng() * 1.7 });
  }

  // Dark forest-belt ground patches under the densest pine clusters.
  world.forestBelts = [
    { x: -1150, z: 500, rx: 760, rz: 980, rot: 0.4 },
    { x: 1250, z: 1500, rx: 820, rz: 1100, rot: -0.3 },
    { x: -1050, z: 2350, rx: 700, rz: 760, rot: 0.2 },
    { x: 900, z: -650, rx: 900, rz: 620, rot: 0.1 },
    { x: -300, z: 3350, rx: 1300, rz: 560, rot: 0 },
  ];

  for (let i = 0; i < 90; i++) {
    const x = (rng() - 0.5) * 5600; const z = -1000 + rng() * 4800;
    if (insideLake(x, z) || nearRunway(x, z)) continue;
    world.rocks.push({ x, z, s: 3 + rng() * 8, rot: rng() * Math.PI });
  }

  world.rings = RINGS.map((r, i) => ({ ...r, index: i, passed: false, flash: 0 }));
  return world;
}

// Ground height is the snowfield plane everywhere except the peaks, whose
// cone profile the flight model checks for terrain strikes.
export function peakHeightAt(world, x, z) {
  let h = 0;
  for (const p of world.peaks) {
    const dx = x - p.x; const dz = z - p.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const r = p.w * 0.62;
    if (d < r) h = Math.max(h, p.h * (1 - d / r));
  }
  return h;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && Math.abs(z - RUNWAY.z) <= RUNWAY.halfLength;
}
export function onLake(x, z) { return insideLake(x, z); }
