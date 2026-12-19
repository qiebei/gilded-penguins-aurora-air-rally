// Screenshot staging for ?shot=play|night|hangar|finish. Each scene runs the real simulation
// forward with the autopilot from a fresh seeded race, then freezes at a dramatic moment:
//   play   — Golden Hour Bay, banking through the 5th ring on a x5 combo, rivals ahead.
//   night  — Aurora Night Run, lining up a ring chain among the ice spires.
//   hangar — the menu with a little progress on the log (not read from this browser's storage).
//   finish — the results board over the finish arch after a full autopiloted race.
//   pause / gameover — the other overlay screens, for headless checks only.
import { createRace, stepRace, autopilot, STEP } from './sim.js';
import { buildCourse } from './course.js';
import { defaultSave } from './storage.js';

function flyUntil(race, done, limit = 120 * 200) {
  for (let i = 0; i < limit && !done(race); i += 1) {
    stepRace(race, autopilot(race), STEP);
    race.events.length = 0;
  }
}

/** Put the rivals at plausible racing spots ahead of the player on the course line. */
function rivalsAhead(race, gaps, lanes) {
  const { course, p } = race;
  race.rivals.forEach((r, i) => {
    r.z = p.z + gaps[i];
    r.x = course.pathX(r.z) + lanes[i];
    r.y = course.pathY(r.z) + 2 + i;
    r.roll = lanes[i] * 0.02;
  });
}

export function stageShot(name, app, seed) {
  app.save = defaultSave();
  app.clock = 12.37;
  if (name === 'hangar') {
    app.save.unlocked = 3;
    app.save.flights = 7;
    app.save.best = [{ time: 61.4, score: 31840, medal: 'gold' }, { time: 70.2, score: 22410, medal: 'silver' }, null];
    app.menu = { course: 0, paint: 0, difficulty: 1, hover: 'takeoff' };
    app.backdrop = buildCourse(0, seed);
    app.backdropZ = 1180;
    app.mode = 'hangar';
    return;
  }
  if (name === 'finish') {
    const race = createRace(0, { seed, difficulty: 1, paint: 0 });
    flyUntil(race, (r) => r.finished);
    for (let i = 0; i < 60; i += 1) stepRace(race, {}, STEP);
    app.race = race;
    app.newBest = true;
    app.mode = 'results';
    return;
  }
  if (name === 'night') {
    const race = createRace(1, { seed, difficulty: 1, paint: 0 });
    const target = race.course.rings[6];
    flyUntil(race, (r) => r.p.z >= target.z - 48);
    race.p.roll = -0.3;
    race.cam.roll = -0.12;
    rivalsAhead(race, [95, 190, -40], [-6, 8, -3]);
    race.popups = race.popups.filter((pop) => pop.color === '#FFD877');
    app.race = race;
    app.mode = 'fly';
    return;
  }
  if (name === 'gameover' || name === 'pause') {
    // Not part of the entry's screenshots: used by the headless checks of the other screens.
    const race = createRace(2, { seed, difficulty: 2, paint: 2 });
    flyUntil(race, (r) => r.nextRing >= 4);
    if (name === 'gameover') {
      race.p.hull = 1;
      race.p.invuln = 0;
      for (let i = 0; i < 600 && !race.crashed; i += 1) stepRace(race, { steerY: -1 }, STEP);
      app.endTimer = 2;
    }
    app.race = race;
    app.mode = name === 'pause' ? 'paused' : 'gameover';
    return;
  }
  // play (default): just through ring 5 with the combo popup fresh.
  const race = createRace(0, { seed, difficulty: 1, paint: 0 });
  const ring = race.course.rings[4];
  flyUntil(race, (r) => r.p.z >= ring.z + 1.5);
  race.p.roll = 0.42;
  race.cam.roll = 0.16;
  race.p.boosting = true;
  for (const pop of race.popups) pop.t = Math.min(pop.t + 0.3, 0.5);
  rivalsAhead(race, [60, 140, -35], [16, -18, 4]);
  app.race = race;
  app.hintTimer = 0;
  app.mode = 'fly';
}
