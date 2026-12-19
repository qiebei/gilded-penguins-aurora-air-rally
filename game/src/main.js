// Boot and the main loop. The app moves between six modes: hangar (menu), countdown, fly,
// paused, results and gameover. The race advances in fixed 1/120 s steps; each frame renders the
// world (renderWorld), then the HUD or the active screen on top. ?seed=N fixes course layouts;
// ?shot=play|night|hangar|finish stages a real scene (shots.js), renders it and sets
// window.__shotReady instead of running the interactive loop.
import { COURSES, DEFAULT_SEED, PAINTS, PHYS } from './config.js';
import { buildCourse } from './course.js';
import { createRace, stepRace, STEP } from './sim.js';
import { makeCamera, renderWorld } from './render.js';
import { drawHud, uiFrame } from './hud.js';
import { drawGameOver, drawHangar, drawPause, drawResults, makeConfetti } from './screens.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { loadSave, recordResult, writeSave } from './storage.js';
import { createRng } from './rng.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

const save = shot ? null : loadSave();
const app = {
  mode: 'hangar',
  clock: 0,
  race: null,
  save: save ?? undefined,
  menu: { course: 0, paint: save ? save.paint : 0, difficulty: save ? save.difficulty : 1, hover: null },
  backdrop: buildCourse(0, seed),
  backdropZ: 0,
  countdown: 0,
  endTimer: 0,
  buttons: [],
  confetti: makeConfetti(createRng(seed + 99)),
  newBest: false,
  hover: null,
  hintTimer: 0,
};
if (save) app.menu.course = Math.min(save.unlocked - 1, 2);

function resize() {
  const dpr = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function announce(msg) {
  if (status.textContent !== msg) status.textContent = msg;
}

// ---------------------------------------------------------------- mode changes

function startRace(courseIndex) {
  app.menu.course = courseIndex;
  app.race = createRace(courseIndex, { seed, difficulty: app.menu.difficulty, paint: app.menu.paint });
  app.mode = 'countdown';
  app.countdown = 3;
  app.lastCount = 4;
  app.hintTimer = 9;
  app.endTimer = 0;
  if (app.save) {
    app.save.paint = app.menu.paint;
    app.save.difficulty = app.menu.difficulty;
    writeSave(app.save);
  }
  announce(`${COURSES[courseIndex].name}. Get ready.`);
}

function toHangar() {
  app.mode = 'hangar';
  app.race = null;
  app.backdrop = buildCourse(app.menu.course, seed);
  announce('Hangar. Choose a course and take off.');
}

function finishRace() {
  const r = app.race.result;
  app.newBest = app.save ? recordResult(app.save, app.race.course.index, r) : false;
  if (app.save) writeSave(app.save);
  app.mode = 'results';
  announce(`Finished ${r.place} of 4 in ${r.total.toFixed(1)} seconds. Score ${r.score}.`);
}

function doAction(action) {
  if (!action) return;
  audio.event({ type: 'click' });
  const [kind, arg] = action.split(':');
  if (kind === 'paint') app.menu.paint = Number(arg);
  else if (kind === 'diff') app.menu.difficulty = Number(arg);
  else if (kind === 'course') { app.menu.course = Number(arg); app.backdrop = buildCourse(app.menu.course, seed); }
  else if (kind === 'takeoff') startRace(app.menu.course);
  else if (kind === 'retry') startRace(app.race ? app.race.course.index : app.menu.course);
  else if (kind === 'next') startRace(Math.min(COURSES.length - 1, app.race.course.index + 1));
  else if (kind === 'hangar') toHangar();
  else if (kind === 'resume') app.mode = 'fly';
  if (app.save && (kind === 'paint' || kind === 'diff')) {
    app.save.paint = app.menu.paint;
    app.save.difficulty = app.menu.difficulty;
    writeSave(app.save);
  }
}

function hitButton(px, py) {
  const { s } = uiFrame(canvas.width, canvas.height);
  const x = px / s;
  const y = py / s;
  const b = app.buttons.find((bt) => x >= bt.x && x <= bt.x + bt.w && y >= bt.y && y <= bt.y + bt.h);
  return b ? b.action : null;
}

function handlePresses() {
  for (const code of input.takePresses()) {
    audio.init();
    audio.resume();
    if (code === 'KeyM') {
      audio.setMuted(!audio.muted);
      if (app.save) { app.save.muted = audio.muted; writeSave(app.save); }
      continue;
    }
    if (code === 'Pointer') {
      const action = hitButton(input.pointer.x, input.pointer.y);
      if (action) doAction(action);
      continue;
    }
    const m = app.mode;
    if (m === 'hangar') {
      if (code === 'Enter' || code === 'Space') doAction('takeoff');
      else if (code.startsWith('Digit')) {
        const n = Number(code.slice(5)) - 1;
        if (n >= 0 && n < 3 && n < app.save.unlocked) doAction(`course:${n}`);
      } else if (code === 'ArrowLeft') doAction(`paint:${(app.menu.paint + PAINTS.length - 1) % PAINTS.length}`);
      else if (code === 'ArrowRight') doAction(`paint:${(app.menu.paint + 1) % PAINTS.length}`);
      else if (code === 'ArrowUp') doAction(`diff:${Math.min(2, app.menu.difficulty + 1)}`);
      else if (code === 'ArrowDown') doAction(`diff:${Math.max(0, app.menu.difficulty - 1)}`);
    } else if (m === 'fly' || m === 'countdown') {
      if (code === 'KeyP' || code === 'Escape') { if (m === 'fly') app.mode = 'paused'; }
      else if (code === 'KeyR') doAction('retry');
    } else if (m === 'paused') {
      if (code === 'KeyP' || code === 'Escape') app.mode = 'fly';
      else if (code === 'KeyR') doAction('retry');
      else if (code === 'KeyH') doAction('hangar');
    } else if (m === 'results') {
      if (code === 'Enter' || code === 'KeyN') doAction(app.race.course.index < 2 ? 'next' : 'hangar');
      else if (code === 'KeyR') doAction('retry');
      else if (code === 'Escape' || code === 'KeyH') doAction('hangar');
    } else if (m === 'gameover') {
      if (code === 'KeyR' || code === 'Enter') doAction('retry');
      else if (code === 'Escape' || code === 'KeyH') doAction('hangar');
    }
  }
}

// ---------------------------------------------------------------- update

function update(dt) {
  app.clock += dt;
  handlePresses();
  if (input.pointer.moved && app.buttons.length) {
    app.hover = hitButton(input.pointer.x, input.pointer.y);
    app.menu.hover = app.hover;
    canvas.style.cursor = app.hover ? 'pointer' : 'default';
  }
  const race = app.race;
  if (app.mode === 'hangar') app.backdropZ += dt * 26;
  if (app.mode === 'countdown') {
    app.countdown -= dt;
    const n = Math.ceil(app.countdown);
    if (n < app.lastCount) {
      app.lastCount = n;
      audio.event({ type: 'count', go: n <= 0 });
    }
    if (app.countdown <= 0) { app.mode = 'fly'; announce('Go!'); }
  }
  if (race && (app.mode === 'fly' || app.mode === 'results' || app.mode === 'gameover' || (app.mode === 'countdown' && app.countdown < 0.4))) {
    app.acc = (app.acc ?? 0) + dt;
    const ctl = app.mode === 'fly' ? input.flight() : { steerX: 0, steerY: 0 };
    while (app.acc >= STEP) {
      stepRace(race, ctl, STEP);
      app.acc -= STEP;
    }
    for (const e of race.events) audio.event(e);
    race.events.length = 0;
    if (app.mode === 'fly' && (race.finished || race.crashed)) {
      app.endTimer += dt;
      if (race.finished && app.endTimer > 1.4) finishRace();
      if (race.crashed && app.endTimer > 1.8) { app.mode = 'gameover'; announce('Hull breached. Press R to retry.'); }
    }
    app.hintTimer = Math.max(0, app.hintTimer - dt);
  }
  const flying = race && (app.mode === 'fly' || app.mode === 'countdown');
  audio.update(Boolean(flying), race ? race.p.speed : 0, race ? race.p.boosting : false, race ? Math.abs(race.wind) / 26 : 0);
}

// ---------------------------------------------------------------- render

/** World camera for the hangar: a slow cruise along the selected course. */
function hangarCamera(W, H) {
  const c = app.backdrop;
  const z = app.backdropZ % 3000;
  return makeCamera({ x: c.pathX(z) + 6, y: 36, z, roll: 0.03 * Math.sin(app.clock * 0.4) }, W, H, 0);
}

/** Results backdrop: the finish arch with the victorious plane gliding in front of it. */
function finishScene(race, W, H, clock) {
  const c = race.course;
  const cam = makeCamera({ x: c.finishX + 40, y: c.finishY + 10, z: c.finishZ - 120, roll: 0.04 }, W, H, 0);
  const plane = {
    p: { x: c.finishX + 30, y: c.finishY + 4 + Math.sin(clock * 1.3) * 1.2, z: c.finishZ - 90, roll: 0.22 + Math.sin(clock * 0.9) * 0.06, pitch: 0.05, speed: PHYS.cruise },
    paint: PAINTS[race.paint], boosting: false,
  };
  const rivals = race.rivals.map((r, i) => ({ ...r, z: c.finishZ + 40 + i * 45, x: c.finishX + 20 + (i - 1) * 22, y: c.finishY + 8 + i * 4, roll: (i - 1) * 0.2 }));
  return { cam, plane, rivals };
}

function render(W, H) {
  const race = app.race;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (app.mode === 'hangar') {
    const cam = hangarCamera(W, H);
    renderWorld(ctx, { course: app.backdrop, cam, rivals: [], fx: [], time: app.clock, flash: 0, nextRing: -1, pivot: { x: W / 2, y: H / 2 } });
    app.buttons = drawHangar(ctx, W, H, app.menu, app.save, app.clock);
    return;
  }
  if (app.mode === 'results') {
    const sc = finishScene(race, W, H, app.clock);
    renderWorld(ctx, { course: race.course, cam: sc.cam, player: sc.plane, rivals: sc.rivals, fx: [], time: app.clock, flash: 0, nextRing: -1 });
    app.buttons = drawResults(ctx, W, H, race, { confetti: app.confetti, newBest: app.newBest, hover: app.hover }, app.clock);
    return;
  }
  const p = race.p;
  const cam = makeCamera(race.cam, W, H, p.pitch);
  const shake = p.shake * H * 0.012;
  ctx.save();
  if (shake > 0) ctx.translate((Math.sin(app.clock * 71) * shake), (Math.cos(app.clock * 53) * shake));
  const pp = renderWorld(ctx, {
    course: race.course, cam, player: race.crashed && app.endTimer > 1.2 ? null : { p, paint: PAINTS[race.paint], boosting: p.boosting },
    rivals: race.rivals, fx: race.fx, time: app.clock, flash: race.flash, boltX: race.boltX, boltSeed: race.boltSeed, nextRing: race.nextRing,
  });
  ctx.restore();
  drawHud(ctx, W, H, race, { cam, pp, countdown: app.mode === 'countdown' ? app.countdown : undefined, hint: app.hintTimer > 0 && app.mode !== 'paused' });
  app.buttons = [];
  if (app.mode === 'paused') app.buttons = drawPause(ctx, W, H, app.hover, audio.muted);
  if (app.mode === 'gameover') app.buttons = drawGameOver(ctx, W, H, race, app.hover);
}

// ---------------------------------------------------------------- boot

if (shot) {
  stageShot(shot, app, seed);
  render(canvas.width, canvas.height);
  window.__shotReady = true;
} else {
  if (app.save.muted) audio.setMuted(true);
  toHangar();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    update(dt);
    render(canvas.width, canvas.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
