// Headless logic test: flies every course with the autopilot (and once with no input at all),
// checking rings, stars, score, standings, finish and crash handling run without errors.
// Run: node tools/sim-test.mjs
import { createRace, stepRace, autopilot, STEP, racePosition } from '../game/src/sim.js';
import { COURSES, DIFFICULTIES } from '../game/src/config.js';

let failures = 0;
const check = (cond, msg) => {
  if (!cond) { failures += 1; console.error('FAIL', msg); }
};

for (let c = 0; c < COURSES.length; c += 1) {
  for (let d = 0; d < DIFFICULTIES.length; d += 1) {
    const s = createRace(c, { seed: 1219, difficulty: d });
    let steps = 0;
    const events = {};
    while (!s.finished && !s.crashed && steps < 120 * 240) {
      stepRace(s, autopilot(s), STEP);
      for (const e of s.events) events[e.type] = (events[e.type] || 0) + 1;
      s.events.length = 0;
      steps += 1;
      check(Number.isFinite(s.p.x + s.p.y + s.p.z + s.score), `finite state c${c}`);
      check(racePosition(s) >= 1 && racePosition(s) <= 4, 'position range');
    }
    check(s.finished, `course ${c} diff ${d} finishes (crashed=${s.crashed})`);
    const r = s.result;
    if (r) {
      console.log(`${COURSES[c].name.padEnd(18)} ${DIFFICULTIES[d].name.padEnd(8)} time ${r.total.toFixed(1)}s (raw ${r.raw.toFixed(1)}) rings ${r.rings}/${r.ringsTotal} stars ${r.stars}/${r.starsTotal} combo ${r.topCombo} hull ${s.p.hull.toFixed(0)} place ${r.place} score ${r.score}`, JSON.stringify(events));
      check(r.rings >= r.ringsTotal - 3, `autopilot hits most rings c${c}`);
      check(r.score > 0, 'score positive');
      check(r.entries.length === 4, 'four entries');
    }
    // Coasting after the finish keeps working.
    for (let i = 0; i < 240; i += 1) stepRace(s, {}, STEP);
    check(Number.isFinite(s.p.z), 'coast finite');
  }
}

// Hands off the stick: the plane flies straight, misses rings, but the race still resolves.
{
  const s = createRace(2, { seed: 7, difficulty: 2 });
  let steps = 0;
  while (!s.finished && !s.crashed && steps < 120 * 300) { stepRace(s, {}, STEP); steps += 1; }
  console.log('no-input run:', s.finished ? 'finished' : s.crashed ? 'crashed' : 'timeout', 'missed', s.ringsMissed, 'hull', s.p.hull.toFixed(0), 'penalty', s.penalty);
  check(s.finished || s.crashed, 'no-input run resolves');
}

// Forced crash: drain the hull and confirm the crash event fires.
{
  const s = createRace(0, { seed: 3, difficulty: 1 });
  s.p.hull = 1;
  s.p.y = 2;
  let crashed = false;
  for (let i = 0; i < 400 && !crashed; i += 1) {
    stepRace(s, { steerY: -1 }, STEP);
    crashed = s.events.some((e) => e.type === 'crash');
    s.events.length = 0;
  }
  check(crashed && s.crashed, 'crash when hull reaches zero');
}

// Determinism: the same seed lays out the same course.
{
  const a = createRace(1, { seed: 42 });
  const b = createRace(1, { seed: 42 });
  check(JSON.stringify(a.course.rings) === JSON.stringify(b.course.rings), 'seeded courses match');
}

console.log(failures ? `${failures} failure(s)` : 'all checks passed');
process.exitCode = failures ? 1 : 0;
