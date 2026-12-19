// The race simulation: one plane flown by the player (or the autopilot), three rival penguins,
// rings, krill stars, hazards, gusts, rival wake, damage, combo, score, standings and the finish.
// Advances in fixed steps from an input {steerX, steerY, boost, brake}; it records what happened
// in state.events (for sound) and in floating popups and banners (for the HUD). DOM-free.
import { DIFFICULTIES, PHYS, RIVALS } from './config.js';
import { buildCourse } from './course.js';
import { clamp, createRng } from './rng.js';

export const STEP = 1 / 120;

/** A fresh race on course `courseIndex`, ready for the countdown. */
export function createRace(courseIndex, { seed, difficulty = 1, paint = 0 } = {}) {
  const course = buildCourse(courseIndex, seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES[1];
  const z0 = course.startZ;
  const p = {
    x: course.pathX(z0), y: course.pathY(z0), z: z0, vx: 0, vy: 0,
    speed: PHYS.cruise, roll: 0, pitch: 0, boost: 60, hull: PHYS.hullMax,
    invuln: 0, shake: 0, hurt: 0, wakeCool: 0, splashCool: 0, boosting: false, braking: false,
  };
  const rivals = RIVALS.map((r, i) => {
    const z = z0 + 26 + i * 20;
    return {
      name: r.name, paint: r.paint, color: r.color, z, x: course.pathX(z), y: course.pathY(z), roll: 0,
      factor: r.pace * diff.rival, phase: i * 2.1 + 0.7, lane: (i - 1) * 10, finishTime: null,
    };
  });
  return {
    course, diff, difficulty, paint, p, rivals,
    time: 0, penalty: 0, score: 0, combo: 0, topCombo: 0, ringsHit: 0, ringsMissed: 0, starsTaken: 0,
    nearMisses: 0, hits: 0, nextRing: 0, nextStar: 0, nextHazard: 0,
    wind: 0, gust: null, finished: false, crashed: false, result: null,
    events: [], popups: [], banner: null, fx: [], flash: 0, lightningT: 2.5,
    rng: createRng((seed ^ 0x5bd1e995) + courseIndex * 31),
    cam: { x: p.x, y: p.y + PHYS.camUp, z: z0 - PHYS.camBack, roll: 0 },
  };
}

/** Race position of the player, 1..4, by distance flown (or finish order once anyone is home). */
export function racePosition(state) {
  if (state.result) return state.result.place;
  let place = 1;
  for (const r of state.rivals) if (r.finishTime !== null || r.z > state.p.z) place += 1;
  return place;
}

/** Ring the player should fly through next, or null once all are behind. */
export function nextRing(state) {
  return state.course.rings[state.nextRing] ?? null;
}

function popup(state, text, sub, color, big = false) {
  state.popups.push({ text, sub, color, big, t: 0, life: big ? 1.6 : 1.25 });
  if (state.popups.length > 6) state.popups.shift();
}

function banner(state, text, sub, color) {
  state.banner = { text, sub, color, t: 0, life: 2.2 };
}

function burst(state, x, y, z, count, color, power, size = 0.7, rim = 0) {
  const rng = state.rng;
  for (let i = 0; i < count; i += 1) {
    const a = rng() * Math.PI * 2;
    const s = power * (0.4 + rng() * 0.6);
    state.fx.push({ x: x + Math.cos(a) * rim, y: y + Math.sin(a) * rim, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rng.range(-6, 10), life: 0, max: rng.range(0.6, 1.2), color, size: size * rng.range(0.6, 1.4) });
  }
  if (state.fx.length > 260) state.fx.splice(0, state.fx.length - 260);
}

function damage(state, amount, label) {
  const p = state.p;
  if (p.invuln > 0 || state.finished || state.crashed) return false;
  p.hull = Math.max(0, p.hull - amount * state.diff.damage);
  p.invuln = PHYS.invuln;
  p.shake = 1;
  p.hurt = 1;
  state.hits += 1;
  if (state.combo > 1) popup(state, 'COMBO LOST', label, '#FF7A6A');
  else popup(state, label, `-${Math.round(amount * state.diff.damage)} HULL`, '#FF7A6A');
  state.combo = 0;
  state.events.push({ type: 'hit' });
  burst(state, p.x, p.y, p.z + 4, 14, '#2A2830', 16, 0.8);
  if (p.hull <= 0) {
    state.crashed = true;
    state.events.push({ type: 'crash' });
    burst(state, p.x, p.y, p.z + 3, 40, '#FF9A4A', 24, 1.1);
  }
  return true;
}

function nearMiss(state, what) {
  state.nearMisses += 1;
  const pts = 150;
  state.score += pts;
  state.p.boost = Math.min(100, state.p.boost + 6);
  popup(state, 'NEAR MISS', `${what}  +${pts}`, '#9FF0E6');
  state.events.push({ type: 'near' });
}

/** Advance the race by `dt` seconds under `input`. */
export function stepRace(state, input, dt = STEP) {
  const { p, course } = state;
  if (state.finished || state.crashed) {
    coast(state, dt);
    return;
  }
  state.time += dt;
  const prevZ = p.z;

  // Controls: roll banks into a sideways drift, pitch into a climb or dive.
  const sx = clamp(input.steerX || 0, -1, 1);
  const sy = clamp(input.steerY || 0, -1, 1);
  p.roll += (sx * PHYS.maxRoll - p.roll) * Math.min(1, dt * 4.5);
  p.pitch += (sy * PHYS.maxPitch - p.pitch) * Math.min(1, dt * 4);
  p.boosting = Boolean(input.boost) && p.boost > 0.5;
  p.braking = Boolean(input.brake) && !p.boosting;
  const target = p.boosting ? PHYS.boost : p.braking ? PHYS.brake : PHYS.cruise;
  p.speed += (target - p.speed) * Math.min(1, dt * (p.boosting ? 1.4 : 1.8));
  if (p.boosting) p.boost = Math.max(0, p.boost - PHYS.boostDrain * dt);
  else p.boost = Math.min(100, p.boost + dt * 1.2);

  // Wind gusts: announced ahead of time, then a swelling sideways push.
  for (const g of course.gusts) {
    if (!g.announced && p.z > g.z - p.speed * 1.4) {
      g.announced = true;
      banner(state, g.dir > 0 ? 'GUST  ▶▶' : '◀◀  GUST', g.dir > 0 ? 'crosswind from port' : 'crosswind from starboard', '#9FD8FF');
      state.events.push({ type: 'gust' });
    }
    if (!g.started && p.z >= g.z) {
      g.started = true;
      state.gust = { dir: g.dir, strength: g.strength, t: 0, dur: g.dur };
    }
  }
  state.wind = 0;
  if (state.gust) {
    const g = state.gust;
    g.t += dt;
    if (g.t >= g.dur) state.gust = null;
    else state.wind = g.dir * g.strength * Math.sin((Math.PI * g.t) / g.dur);
  }

  const vxTarget = Math.sin(p.roll) * PHYS.lateral;
  p.vx += (vxTarget - p.vx) * Math.min(1, dt * 3.2);
  const vyTarget = Math.sin(p.pitch) * PHYS.climb * 1.6;
  p.vy += (vyTarget - p.vy) * Math.min(1, dt * 3.2);
  p.x += (p.vx + state.wind) * dt;
  p.y += p.vy * dt;
  p.z += p.speed * dt;
  // Keep the plane within a generous corridor around the course line.
  const cx = course.pathX(p.z);
  p.x = clamp(p.x, cx - 160, cx + 160);
  if (p.y > PHYS.maxAlt) { p.y = PHYS.maxAlt; p.vy = Math.min(0, p.vy); }
  p.splashCool = Math.max(0, p.splashCool - dt);
  if (p.y < PHYS.minAlt) {
    p.y = PHYS.minAlt;
    p.vy = Math.abs(p.vy) * 0.4 + 6;
    if (p.splashCool <= 0) {
      p.splashCool = 1.2;
      burst(state, p.x, p.y - 2, p.z + 3, 18, '#DDF6FF', 14, 0.9);
      state.events.push({ type: 'splash' });
      damage(state, 8, 'SEA SKIM');
    }
  }
  p.invuln = Math.max(0, p.invuln - dt);
  p.shake = Math.max(0, p.shake - dt * 2.2);
  p.hurt = Math.max(0, p.hurt - dt * 1.3);
  p.wakeCool = Math.max(0, p.wakeCool - dt);

  sweepRings(state, prevZ);
  sweepStars(state, prevZ);
  sweepHazards(state, prevZ);
  checkIslands(state);
  updateRivals(state, dt);
  checkWake(state, dt);
  updateCommon(state, dt);

  if (!state.crashed && p.z >= course.finishZ) finish(state);
}

function sweepRings(state, prevZ) {
  const { p, course } = state;
  while (state.nextRing < course.rings.length && course.rings[state.nextRing].z <= p.z) {
    const ring = course.rings[state.nextRing];
    // Position where the plane crossed the ring's plane, interpolated back from this step.
    const t = (ring.z - prevZ) / Math.max(1e-6, p.z - prevZ);
    const x = p.x - p.vx * (1 - t) * STEP;
    const y = p.y - p.vy * (1 - t) * STEP;
    const d = Math.hypot(x - ring.x, y - ring.y);
    if (d <= ring.r * 0.92) {
      ring.state = 'hit';
      ring.flash = 1;
      state.combo += 1;
      state.topCombo = Math.max(state.topCombo, state.combo);
      state.ringsHit += 1;
      const mult = Math.min(9, state.combo);
      const perfect = d < ring.r * 0.32;
      const pts = 100 * mult + (perfect ? 50 : 0);
      state.score += pts;
      p.boost = Math.min(100, p.boost + state.diff.ringBoost);
      p.hull = Math.min(PHYS.hullMax, p.hull + 2);
      if (mult >= 2) popup(state, `COMBO x${mult}`, `${perfect ? 'PERFECT  ' : ''}+${pts}`, '#FFD877', true);
      else popup(state, perfect ? 'PERFECT RING' : 'RING', `+${pts}`, '#FFD877');
      state.events.push({ type: 'ring', mult, perfect });
      burst(state, ring.x, ring.y, ring.z, 40, '#FFE7A0', ring.r * 0.9, 0.5, ring.r);
    } else {
      ring.state = 'miss';
      state.ringsMissed += 1;
      state.penalty += PHYS.missPenalty;
      if (state.combo > 1) popup(state, 'RING MISSED', `combo broken  +${PHYS.missPenalty}s`, '#FF9A7A');
      else popup(state, 'RING MISSED', `+${PHYS.missPenalty}s penalty`, '#FF9A7A');
      state.combo = 0;
      state.events.push({ type: 'miss' });
    }
    state.nextRing += 1;
  }
}

function sweepStars(state, prevZ) {
  const { p, course } = state;
  const stars = course.stars;
  while (state.nextStar < stars.length && stars[state.nextStar].z <= p.z) {
    const s = stars[state.nextStar];
    if (s.z > prevZ - 1 && Math.hypot(p.x - s.x, p.y - s.y) < 5.5) {
      s.taken = true;
      state.starsTaken += 1;
      const mult = Math.max(1, Math.min(9, state.combo));
      state.score += 40 * mult;
      p.boost = Math.min(100, p.boost + 5);
      state.events.push({ type: 'star' });
      burst(state, s.x, s.y, s.z, 10, '#FFC2B0', 8, 0.45);
    } else if (s.z <= prevZ - 1 && Math.hypot(p.x - s.x, p.y - s.y) < 5.5) {
      s.taken = true;
    }
    state.nextStar += 1;
  }
}

function sweepHazards(state, prevZ) {
  const { p, course } = state;
  const list = course.hazards;
  while (state.nextHazard < list.length && list[state.nextHazard].z <= p.z) {
    const h = list[state.nextHazard];
    state.nextHazard += 1;
    if (h.z < prevZ - 2) continue;
    h.passed = true;
    if (h.type === 'cloud') {
      const d = Math.hypot(p.x - h.x, p.y - h.y);
      if (d < h.r * 0.85) { h.flash = 1; damage(state, 16, 'STORM CLOUD'); state.flash = Math.max(state.flash, 0.5); }
      else if (d < h.r * 1.45 && !h.scenery) nearMiss(state, 'storm cloud');
    } else {
      const dx = Math.abs(p.x - h.x);
      if (p.y < h.h) {
        const half = h.r * (1 - (p.y / h.h) * 0.75) + 2.5;
        if (dx < half) { h.flash = 1; damage(state, 26, 'ICE SPIRE'); }
        else if (dx < half + 8) nearMiss(state, 'ice spire');
      } else if (p.y < h.h + 6 && dx < 7) nearMiss(state, 'over the spire');
    }
  }
}

function checkIslands(state) {
  const p = state.p;
  for (const is of state.course.islands) {
    const dz = p.z - is.z;
    if (dz < -is.r || dz > is.r) continue;
    const e = ((p.x - is.x) / is.r) ** 2 + (dz / (is.r * 0.55)) ** 2;
    if (e < 0.8 && p.y < is.h * (1 - e) + 4) {
      p.y = is.h * (1 - e) + 6;
      p.vy = 18;
      damage(state, 20, 'ISLAND STRIKE');
    }
  }
}

function updateRivals(state, dt) {
  const { p, course } = state;
  for (const r of state.rivals) {
    const gap = r.z - p.z;
    let pace = r.factor * (1 + 0.06 * Math.sin(state.time * 0.37 + r.phase));
    if (gap > 260) pace *= 0.94;
    else if (gap < -260) pace *= 1.06;
    const oldX = r.x;
    r.z += PHYS.cruise * pace * dt;
    r.x = course.pathX(r.z) + r.lane * 0.55 + 4 * Math.sin(state.time * 0.8 + r.phase);
    r.y = course.pathY(r.z) + 3 * Math.sin(state.time * 0.6 + r.phase * 2);
    r.roll += (clamp((r.x - oldX) / dt / 40, -0.8, 0.8) - r.roll) * Math.min(1, dt * 3);
    if (r.finishTime === null && r.z >= course.finishZ) r.finishTime = state.time;
  }
}

function checkWake(state, dt) {
  const p = state.p;
  for (const r of state.rivals) {
    const dz = r.z - p.z;
    if (dz > 3 && dz < 36 && Math.abs(r.x - p.x) < 7 && Math.abs(r.y - p.y) < 6) {
      p.vx += (state.rng() - 0.5) * 140 * dt;
      p.vy += (state.rng() - 0.5) * 120 * dt;
      p.shake = Math.max(p.shake, 0.35);
      p.hull = Math.max(1, p.hull - 4 * dt * state.diff.damage);
      if (p.wakeCool <= 0) {
        p.wakeCool = 2;
        banner(state, 'WAKE TURBULENCE', `${r.name}'s prop wash`, '#FFB36A');
        state.events.push({ type: 'wake' });
      }
    }
  }
}

/** Timers shared by flight and the coast after the finish: popups, fx, camera, lightning. */
function updateCommon(state, dt) {
  const { p, cam } = state;
  for (const pop of state.popups) pop.t += dt;
  state.popups = state.popups.filter((pop) => pop.t < pop.life);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.life) state.banner = null;
  }
  for (const f of state.fx) {
    f.life += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    f.vy -= 9 * dt;
  }
  state.fx = state.fx.filter((f) => f.life < f.max);
  for (const ring of state.course.rings) ring.flash = Math.max(0, ring.flash - dt * 1.5);
  for (const h of state.course.hazards) h.flash = Math.max(0, h.flash - dt * 2);
  // Storm Crown lightning: a flash every few seconds, deterministic from the race rng.
  state.flash = Math.max(0, state.flash - dt * 2.4);
  if (state.course.def.palette.lightning) {
    state.lightningT -= dt;
    if (state.lightningT <= 0) {
      state.lightningT = state.rng.range(2.5, 6);
      state.flash = 1;
      state.boltX = state.rng.range(-0.45, 0.45);
      state.boltSeed = state.rng.int(0, 9999);
      state.events.push({ type: 'thunder' });
    }
  }
  cam.z = p.z - PHYS.camBack;
  cam.x += (p.x - cam.x) * Math.min(1, dt * 3.4);
  cam.y += (p.y + PHYS.camUp - cam.y) * Math.min(1, dt * 3.4);
  cam.roll += (p.roll * 0.45 - cam.roll) * Math.min(1, dt * 4);
}

/** After the finish (or a crash) the world keeps moving: a level victory glide or a sinking spin. */
function coast(state, dt) {
  const p = state.p;
  if (state.crashed) {
    p.roll += dt * 2.2;
    p.vy = Math.max(-26, p.vy - 30 * dt);
    p.speed = Math.max(30, p.speed - 20 * dt);
    p.y = Math.max(2, p.y + p.vy * dt);
    if (state.rng() < dt * 30) burst(state, p.x, p.y, p.z + 2, 1, '#4A4650', 6, 1.4);
  } else {
    p.roll += (Math.sin(state.time * 0.9) * 0.35 - p.roll) * Math.min(1, dt * 2);
    p.pitch *= 1 - Math.min(1, dt * 2);
    p.speed += (PHYS.cruise - p.speed) * Math.min(1, dt);
    p.vx *= 1 - Math.min(1, dt * 2);
    p.x += p.vx * dt;
    p.y += (state.course.finishY + 6 - p.y) * Math.min(1, dt);
  }
  state.time += dt;
  p.z += p.speed * dt;
  p.shake = Math.max(0, p.shake - dt * 2);
  p.hurt = Math.max(0, p.hurt - dt);
  updateRivals(state, dt);
  updateCommon(state, dt);
}

function finish(state) {
  const { p, course } = state;
  state.finished = true;
  const total = state.time + state.penalty;
  // Rivals still on course get the time their current pace would bring them home in.
  const entries = state.rivals.map((r) => ({
    name: r.name, color: r.color, player: false,
    time: r.finishTime ?? state.time + (course.finishZ - r.z) / (PHYS.cruise * r.factor),
  }));
  entries.push({ name: 'You', color: '#E8B84B', player: true, time: total });
  entries.sort((a, b) => a.time - b.time);
  const place = entries.findIndex((e) => e.player) + 1;
  const placeBonus = [2500, 1500, 750, 0][place - 1];
  const timeBonus = Math.max(0, Math.round((course.def.par - total) * 30));
  const hullBonus = Math.round(p.hull * 10);
  state.score += placeBonus + timeBonus + hullBonus;
  const medal = place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : 'none';
  state.result = {
    place, total, raw: state.time, penalty: state.penalty, medal, entries,
    placeBonus, timeBonus, hullBonus, score: state.score,
    rings: state.ringsHit, ringsTotal: course.rings.length,
    stars: state.starsTaken, starsTotal: course.stars.length, topCombo: state.topCombo,
  };
  popup(state, 'FINISH!', `${ordinal(place)} place`, '#FFD877', true);
  state.events.push({ type: 'finish', place });
  for (let k = 0; k < 4; k += 1) burst(state, course.finishX + (k - 1.5) * 18, course.finishY + 22, course.finishZ, 20, k % 2 ? '#FFD877' : '#F5F0E6', 22, 0.8);
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

/**
 * A capable pilot for screenshots and the headless test: aims for the centre of the next ring,
 * sidesteps hazards on its line, and boosts when the tank is healthy. `skill` < 1 gets sloppy.
 */
export function autopilot(state, skill = 1) {
  const { p, course } = state;
  const ring = nextRing(state);
  let tx = ring ? ring.x : course.finishX;
  let ty = ring ? ring.y : course.finishY;
  const tz = ring ? ring.z : course.finishZ;
  for (let i = state.nextHazard; i < course.hazards.length; i += 1) {
    const h = course.hazards[i];
    if (h.z - p.z > 90) break;
    if (h.z < p.z || h.z > tz) continue;
    const hy = h.type === 'cloud' ? h.y : Math.min(h.h - 4, p.y);
    const lx = p.x + ((tx - p.x) * (h.z - p.z)) / Math.max(1, tz - p.z);
    const ly = p.y + ((ty - p.y) * (h.z - p.z)) / Math.max(1, tz - p.z);
    const reach = h.type === 'cloud' ? 16 : h.r + 9;
    if (h.type === 'spire' ? Math.abs(lx - h.x) < reach && ly < h.h + 3 : Math.hypot(lx - h.x, ly - hy) < reach) {
      const away = lx >= h.x ? 1 : -1;
      tx = h.x + away * (reach + 4);
      if (h.type === 'cloud') ty = h.y + (ly >= h.y ? 1 : -1) * 6;
    }
  }
  const dz = Math.max(1, tz - p.z);
  const tt = Math.max(0.55, dz / p.speed);
  const wantVx = (tx - p.x) / tt - state.wind * 0.9;
  const wantVy = (ty - p.y) / tt;
  const steerX = clamp((Math.asin(clamp(wantVx / PHYS.lateral, -0.98, 0.98)) / PHYS.maxRoll) * 1.25 * skill, -1, 1);
  const steerY = clamp((Math.asin(clamp(wantVy / (PHYS.climb * 1.6), -0.98, 0.98)) / PHYS.maxPitch) * 1.25 * skill, -1, 1);
  const boost = p.boost > 35 && Math.abs(tx - p.x) < 14 && skill >= 1;
  return { steerX, steerY, boost, brake: false };
}
