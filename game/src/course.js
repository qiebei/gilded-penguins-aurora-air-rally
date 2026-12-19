// Course generation: from a course definition and a seed, lay out the flight line (a smooth
// weave of sines in x and altitude), the golden rings along it, arcs of krill stars between rings,
// storm clouds and ice spires that crowd the line, wind gusts, the scenery islands, and the finish
// arch. Pure data, no DOM: the simulation, renderer, shots and headless test all share it.
import { COURSES } from './config.js';
import { clamp, createRng } from './rng.js';

const START_Z = 160;
const FINISH_GAP = 260;

/** Build course `index` for `seed`. Every list is sorted by z so passes can be swept in order. */
export function buildCourse(index, seed) {
  const def = COURSES[index];
  const rng = createRng((seed * 7919 + index * 104729) >>> 0);
  const wx = [rng.range(0.0021, 0.0028), rng.range(0.0047, 0.0062)];
  const px = [rng.range(0, 6.28), rng.range(0, 6.28)];
  const wy = rng.range(0.0031, 0.0042);
  const py = rng.range(0, 6.28);

  const pathX = (z) => def.swing * (Math.sin(z * wx[0] + px[0]) * 0.72 + Math.sin(z * wx[1] + px[1]) * 0.38) - def.swing * (Math.sin(px[0]) * 0.72 + Math.sin(px[1]) * 0.38);
  const pathY = (z) => clamp(def.baseAlt + def.rise * Math.sin(z * wy + py) * Math.min(1, z / 600), 18, 95);

  // Rings sit on the line, nudged a little so the weave never feels mechanical.
  const rings = [];
  for (let i = 0; i < def.rings; i += 1) {
    const z = START_Z + 170 + i * def.spacing + rng.range(-18, 18);
    rings.push({
      i, z,
      x: pathX(z) + rng.range(-4, 4),
      y: clamp(pathY(z) + rng.range(-3, 3), 16, 100),
      r: def.ringRadius,
      state: 'pending',
      flash: 0,
    });
  }
  const lastRing = rings[rings.length - 1];
  const finishZ = lastRing.z + FINISH_GAP;

  // Krill stars: little arcs between consecutive rings, some on the line, some a dare off it.
  const stars = [];
  for (let i = 0; i < rings.length; i += 1) {
    const a = rings[i];
    const b = rings[i + 1] ?? { x: pathX(finishZ), y: pathY(finishZ), z: finishZ };
    if (rng() < 0.18) continue;
    const count = rng.int(3, 5);
    const off = rng() < 0.55 ? 0 : rng.range(9, 15) * rng.sign();
    const lift = rng.range(-4, 6);
    for (let k = 0; k < count; k += 1) {
      const t = 0.32 + (k / Math.max(1, count - 1)) * 0.36;
      const z = a.z + (b.z - a.z) * t;
      const bow = Math.sin((k / Math.max(1, count - 1)) * Math.PI);
      stars.push({ x: a.x + (b.x - a.x) * t + off * bow, y: clamp(a.y + (b.y - a.y) * t + lift * bow, 10, 110), z, taken: false, spin: rng.range(0, 6.28) });
    }
  }

  // Hazards: placed in the gaps between rings, within reach of the line so they must be read.
  const hazards = [];
  const gapSlots = [];
  for (let i = 1; i < rings.length; i += 1) gapSlots.push(i);
  const pickGap = () => gapSlots[Math.floor(rng() * gapSlots.length)];
  for (let n = 0; n < def.clouds; n += 1) {
    const gi = pickGap();
    const z = rings[gi - 1].z + (rings[gi].z - rings[gi - 1].z) * rng.range(0.3, 0.7);
    hazards.push({ type: 'cloud', z, x: pathX(z) + rng.range(4, 14) * rng.sign(), y: pathY(z) + rng.range(-6, 6), r: 12, passed: false, flash: 0, seed: rng.int(0, 99999) });
  }
  for (let n = 0; n < def.spires; n += 1) {
    const gi = pickGap();
    const z = rings[gi - 1].z + (rings[gi].z - rings[gi - 1].z) * rng.range(0.25, 0.75);
    const lane = rng() < 0.5 ? rng.range(5, 12) : rng.range(14, 30);
    hazards.push({ type: 'spire', z, x: pathX(z) + lane * rng.sign(), y: 0, h: pathY(z) + rng.range(4, 22), r: 5.5, passed: false, flash: 0, seed: rng.int(0, 99999) });
  }
  // Decorative spire clusters further out make the night course read as an ice field.
  if (def.spires > 10) {
    for (let z = START_Z; z < finishZ + 600; z += rng.range(70, 140)) {
      const side = rng.sign();
      hazards.push({ type: 'spire', z, x: pathX(z) + side * rng.range(36, 120), y: 0, h: rng.range(30, 85), r: rng.range(5, 8), passed: false, flash: 0, seed: rng.int(0, 99999), scenery: true });
    }
  }
  hazards.sort((p, q) => p.z - q.z);

  // Gusts: announced a beat ahead, then a steady sideways shove for a couple of seconds.
  const gusts = [];
  for (let n = 0; n < def.gusts; n += 1) {
    const z = START_Z + 500 + ((finishZ - START_Z - 900) * (n + rng.range(0.2, 0.8))) / def.gusts;
    gusts.push({ z, dir: rng.sign(), strength: def.gustStrength * rng.range(0.8, 1.15), dur: rng.range(2.2, 3.4), announced: false, started: false });
  }

  // Islands: snowy scenery to either side of the line, some with a lighthouse or a pine grove.
  const islands = [];
  for (let z = -400; z < finishZ + 1800; z += rng.range(110, 240) / def.islandDensity) {
    const r = rng.range(22, 70);
    const side = rng.sign();
    const x = pathX(z) + side * (r + rng.range(34, 360));
    islands.push({ x, z, r, h: r * rng.range(0.28, 0.48), lighthouse: rng() < 0.32, pines: rng.int(0, 5), seed: rng.int(0, 99999) });
  }

  return { index, def, seed, rings, stars, hazards, gusts, islands, startZ: START_Z, finishZ, finishX: pathX(finishZ), finishY: pathY(finishZ), pathX, pathY };
}
