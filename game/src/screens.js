// Menu-style screens painted over a live world backdrop: the hangar (title, big parked plane,
// paint swatches, course cards with best times and medals, difficulty, TAKE OFF and a how-to
// panel), the pause card, the results board (time, rings, stars, combo, score, medal, standings,
// Next / Retry / Hangar) and the game-over card. Each returns its clickable buttons in the HUD's
// virtual coordinates so main.js can hit-test pointer presses.
import { COURSES, CREAM, DIFFICULTIES, GOLD, GOLD_HI, PAINTS, TITLE_FONT, UI_FONT } from './config.js';
import { drawPlane } from './plane.js';
import { roundRect } from './render.js';
import { fmtTime, panel, text, uiFrame } from './hud.js';
import { ordinal } from './sim.js';

const MEDAL = {
  gold: ['#FFD877', '#B8861E'],
  silver: ['#E8ECF0', '#8C97A2'],
  bronze: ['#E7A46A', '#8A5226'],
  none: ['#6A6A72', '#33333A'],
};

/** A pill button; `hot` draws it highlighted. Returns its hit box. */
function button(ctx, x, y, w, h, label, action, opts = {}) {
  const hot = opts.hot;
  const primary = opts.primary;
  if (primary) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hot ? '#FFE9A8' : GOLD_HI);
    g.addColorStop(1, hot ? GOLD : '#C8902A');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = hot ? 'rgba(232,184,75,0.35)' : 'rgba(10,10,12,0.72)';
  }
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = primary ? '#FFF3C4' : GOLD;
  ctx.lineWidth = primary ? 3 : 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size ?? Math.round(h * 0.42), primary ? '#16151A' : CREAM, 'center', 900, 'middle');
  return { x, y, w, h, action };
}

export function drawMedal(ctx, x, y, r, medal, label) {
  const [hi, lo] = MEDAL[medal] ?? MEDAL.none;
  // Ribbon tails.
  ctx.fillStyle = '#B8323A';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.2);
  ctx.lineTo(x - r * 0.95, y + r * 1.5);
  ctx.lineTo(x - r * 0.45, y + r * 1.2);
  ctx.lineTo(x - r * 0.1, y + r * 1.55);
  ctx.closePath();
  ctx.moveTo(x + r * 0.7, y - r * 0.2);
  ctx.lineTo(x + r * 0.95, y + r * 1.5);
  ctx.lineTo(x + r * 0.45, y + r * 1.2);
  ctx.lineTo(x + r * 0.1, y + r * 1.55);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.25, hi);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lo;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  if (label) text(ctx, label, x, y + r * 0.12, r * 0.62, '#2A1E08', 'center', 900, 'middle');
}

/** Hangar menu. `menu`: {course, paint, difficulty, hover}; `save`: progress. */
export function drawHangar(ctx, W, H, menu, save, t) {
  const { s, VW, VH } = uiFrame(W, H);
  const buttons = [];
  ctx.save();
  ctx.scale(s, s);
  // Gentle darkening behind the UI columns.
  const shade = ctx.createLinearGradient(0, 0, VW, 0);
  shade.addColorStop(0, 'rgba(10,10,12,0.35)');
  shade.addColorStop(0.45, 'rgba(10,10,12,0)');
  shade.addColorStop(0.6, 'rgba(10,10,12,0.15)');
  shade.addColorStop(1, 'rgba(10,10,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VW, VH);

  // Title block.
  const lx = 50;
  ctx.save();
  ctx.font = `900 92px ${TITLE_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(10,10,12,0.8)';
  ctx.strokeText('Gilded Penguins', lx, 118);
  const tg = ctx.createLinearGradient(0, 40, 0, 120);
  tg.addColorStop(0, '#FFF3C4');
  tg.addColorStop(0.5, GOLD_HI);
  tg.addColorStop(1, '#B8861E');
  ctx.fillStyle = tg;
  ctx.fillText('Gilded Penguins', lx, 118);
  ctx.restore();
  text(ctx, 'A U R O R A   A I R   R A L L Y', lx + 6, 166, 32, CREAM, 'left', 800);

  // The parked plane, large, bobbing on the air over the bay.
  const paint = PAINTS[menu.paint];
  const px = Math.min(VW * 0.3, 470);
  const py = 440 + Math.sin(t * 1.4) * 8;
  ctx.fillStyle = 'rgba(0,10,14,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, 690, 290, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  drawPlane(ctx, px, py, 3.05, Math.sin(t * 0.7) * 0.08, paint, t, { idle: false, pitch: 0.1 });

  // Paint swatches.
  text(ctx, `LIVERY  ·  ${paint.name.toUpperCase()}`, lx, 742, 22, GOLD, 'left', 800);
  PAINTS.forEach((pt, i) => {
    const x = lx + i * 112;
    const y = 760;
    const hot = menu.paint === i;
    ctx.fillStyle = hot ? 'rgba(232,184,75,0.3)' : 'rgba(10,10,12,0.66)';
    roundRect(ctx, x, y, 100, 64, 14);
    ctx.fill();
    ctx.strokeStyle = hot ? GOLD_HI : 'rgba(232,184,75,0.5)';
    ctx.lineWidth = hot ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = pt.body;
    ctx.beginPath();
    ctx.arc(x + 34, y + 32, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pt.trim;
    ctx.beginPath();
    ctx.arc(x + 66, y + 32, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pt.scarf;
    ctx.fillRect(x + 22, y + 50, 56, 5);
    buttons.push({ x, y, w: 100, h: 64, action: `paint:${i}` });
  });

  // How-to panel.
  panel(ctx, lx - 8, 848, 600, 132, 18, 0.7);
  text(ctx, 'HOW TO FLY', lx + 14, 880, 21, GOLD, 'left', 900);
  const how = [
    'Steer with ARROWS / WASD or drag the mouse / touch.  Thread the golden rings',
    'in order; clean chains build a combo up to x9. SHIFT/SPACE boosts (rings refill',
    'it), CTRL/B brakes. Dodge storm clouds, ice spires and rival prop wash.',
  ];
  how.forEach((line, i) => text(ctx, line, lx + 14, 910 + i * 26, 18, CREAM, 'left', 600));

  // Course cards.
  const cx = VW - 640;
  const cw = 600;
  text(ctx, 'COURSES', cx, 64, 24, GOLD, 'left', 900);
  text(ctx, '1 · 2 · 3 to pick   ·   ENTER to fly', cx + cw, 64, 18, 'rgba(245,240,230,0.7)', 'right', 700);
  COURSES.forEach((course, i) => {
    const y = 84 + i * 168;
    const locked = i >= save.unlocked;
    const sel = menu.course === i;
    const pal = course.palette;
    ctx.save();
    roundRect(ctx, cx, y, cw, 152, 20);
    ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + 152);
    g.addColorStop(0, pal.skyMid);
    g.addColorStop(0.62, pal.horizon);
    g.addColorStop(0.63, pal.seaFar);
    g.addColorStop(1, pal.seaNear);
    ctx.fillStyle = g;
    ctx.fillRect(cx, y, cw, 152);
    // Miniature sun and aurora streak in the card.
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(cx + cw - 130, y + 66, 34, 0, Math.PI * 2);
    ctx.fill();
    if (pal.aurora > 0.5) {
      ctx.fillStyle = 'rgba(90,255,180,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + cw - 250, y + 40, 200, 18, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pal.lightning) {
      ctx.strokeStyle = 'rgba(240,245,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + cw - 200, y + 10);
      ctx.lineTo(cx + cw - 215, y + 50);
      ctx.lineTo(cx + cw - 196, y + 52);
      ctx.lineTo(cx + cw - 212, y + 94);
      ctx.stroke();
    }
    // Ring motif.
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx + cw - 70, y + 92, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,10,12,0.5)';
    ctx.fillRect(cx, y, cw * 0.66, 152);
    if (locked) {
      ctx.fillStyle = 'rgba(10,10,12,0.55)';
      ctx.fillRect(cx, y, cw, 152);
    }
    ctx.restore();
    ctx.strokeStyle = sel ? GOLD_HI : 'rgba(232,184,75,0.45)';
    ctx.lineWidth = sel ? 5 : 2;
    roundRect(ctx, cx, y, cw, 152, 20);
    ctx.stroke();
    text(ctx, `${i + 1}`, cx + 26, y + 52, 40, GOLD_HI, 'left', 900);
    text(ctx, course.name, cx + 66, y + 50, 34, CREAM, 'left', 900);
    text(ctx, course.tag, cx + 26, y + 86, 18, 'rgba(245,240,230,0.85)', 'left', 600);
    const best = save.best[i];
    if (locked) {
      text(ctx, 'LOCKED  ·  finish the previous course', cx + 26, y + 128, 20, '#FF9A7A', 'left', 800);
    } else if (best) {
      text(ctx, `BEST ${fmtTime(best.time)}   ·   ${best.score.toLocaleString('en-US')} pts`, cx + 26, y + 128, 22, GOLD_HI, 'left', 900);
      if (best.medal !== 'none') drawMedal(ctx, cx + cw - 70, y + 92, 24, best.medal, '');
    } else {
      text(ctx, `${course.rings} rings  ·  no time set yet`, cx + 26, y + 128, 20, CREAM, 'left', 700);
    }
    if (!locked) buttons.push({ x: cx, y, w: cw, h: 152, action: `course:${i}` });
  });

  // Difficulty selector.
  const dy = 600;
  text(ctx, 'DIFFICULTY', cx, dy, 22, GOLD, 'left', 900);
  DIFFICULTIES.forEach((d, i) => {
    const bw = 186;
    buttons.push(button(ctx, cx + i * (bw + 21), dy + 14, bw, 56, d.name, `diff:${i}`, { hot: menu.difficulty === i, size: 24 }));
  });

  // TAKE OFF.
  buttons.push(button(ctx, cx, 712, cw, 108, 'TAKE OFF  ▶', 'takeoff', { primary: true, hot: menu.hover === 'takeoff', size: 48 }));
  text(ctx, `${COURSES[menu.course].name}  ·  ${DIFFICULTIES[menu.difficulty].name}  ·  ${paint.name}`, cx + cw / 2, 852, 20, CREAM, 'center', 700);
  const medals = save.best.filter((b) => b && b.medal === 'gold').length;
  text(ctx, `Pilot log: ${save.flights} flights  ·  ${medals} gold medal${medals === 1 ? '' : 's'}`, cx + cw / 2, 886, 18, 'rgba(245,240,230,0.7)', 'center', 700);
  text(ctx, `M sound ${save.muted ? 'off' : 'on'}`, cx + cw / 2, 916, 18, 'rgba(245,240,230,0.7)', 'center', 700);
  ctx.restore();
  return buttons;
}

/** Results board over the finish arch scene. */
export function drawResults(ctx, W, H, state, extra, t) {
  const { s, VW, VH } = uiFrame(W, H);
  const r = state.result;
  const buttons = [];
  ctx.save();
  ctx.scale(s, s);
  const x = VW - 790;
  const y = 40;
  const w = 750;
  const h = VH - 80;
  panel(ctx, x, y, w, h, 26, 0.78);
  text(ctx, state.course.def.name.toUpperCase(), x + 40, y + 52, 24, GOLD, 'left', 900);
  text(ctx, r.place === 1 ? 'Victory!' : r.place < 4 ? `${ordinal(r.place)} place — on the podium` : '4th place — keep flying', x + 40, y + 108, r.place === 1 ? 54 : 40, CREAM, 'left', 900);
  drawMedal(ctx, x + w - 96, y + 96, 58, r.medal, r.medal === 'none' ? '' : ordinal(r.place));
  if (extra.newBest) text(ctx, 'NEW BEST', x + w - 96, y + 196, 20, GOLD_HI, 'center', 900);

  const stats = [
    ['TIME', fmtTime(r.total), r.penalty ? `incl. +${r.penalty}s missed rings` : 'clean run'],
    ['RINGS', `${r.rings} / ${r.ringsTotal}`, `${Math.round((r.rings / r.ringsTotal) * 100)}% threaded`],
    ['KRILL STARS', `${r.stars}`, `of ${r.starsTotal} on course`],
    ['TOP COMBO', `x${Math.min(9, r.topCombo)}`, `${r.topCombo} rings in a row`],
  ];
  stats.forEach(([label, value, sub], i) => {
    const sx = x + 40 + (i % 2) * 340;
    const sy = y + 160 + Math.floor(i / 2) * 116;
    ctx.fillStyle = 'rgba(245,240,230,0.06)';
    roundRect(ctx, sx, sy, 320, 100, 14);
    ctx.fill();
    text(ctx, label, sx + 18, sy + 30, 17, GOLD, 'left', 800);
    text(ctx, value, sx + 18, sy + 72, 40, CREAM, 'left', 900);
    text(ctx, sub, sx + 302, sy + 90, 15, 'rgba(245,240,230,0.65)', 'right', 600);
  });
  const scoreY = y + 420;
  text(ctx, 'SCORE', x + 40, scoreY, 19, GOLD, 'left', 800);
  text(ctx, r.score.toLocaleString('en-US'), x + 40, scoreY + 54, 58, GOLD_HI, 'left', 900);
  text(ctx, `place +${r.placeBonus}   ·   time +${r.timeBonus}   ·   hull +${r.hullBonus}`, x + w - 40, scoreY + 50, 18, 'rgba(245,240,230,0.75)', 'right', 700);

  // Standings.
  const sy0 = y + 510;
  text(ctx, 'STANDINGS', x + 40, sy0, 19, GOLD, 'left', 800);
  r.entries.forEach((e, i) => {
    const ry = sy0 + 16 + i * 52;
    ctx.fillStyle = e.player ? 'rgba(232,184,75,0.28)' : 'rgba(245,240,230,0.06)';
    roundRect(ctx, x + 40, ry, w - 80, 44, 12);
    ctx.fill();
    text(ctx, ordinal(i + 1), x + 60, ry + 31, 24, e.player ? GOLD_HI : CREAM, 'left', 900);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(x + 140, ry + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, e.player ? 'You' : e.name, x + 162, ry + 31, 24, CREAM, 'left', 800);
    text(ctx, fmtTime(e.time), x + w - 60, ry + 31, 24, e.player ? GOLD_HI : CREAM, 'right', 900);
  });

  const unlockMsg = state.course.index < COURSES.length - 1
    ? `${COURSES[state.course.index + 1].name} is unlocked — fly on!`
    : 'Every course conquered. The Storm Crown is yours.';
  text(ctx, unlockMsg, x + w / 2, sy0 + 16 + 4 * 52 + 34, 22, GOLD_HI, 'center', 800);
  const by = y + h - 92;
  const hasNext = state.course.index < COURSES.length - 1;
  const bw = (w - 80 - 40) / 3;
  if (hasNext) buttons.push(button(ctx, x + 40, by, bw, 66, 'NEXT COURSE', 'next', { primary: true, hot: extra.hover === 'next', size: 24 }));
  else buttons.push(button(ctx, x + 40, by, bw, 66, 'ALL CLEAR!', 'hangar', { primary: true, size: 24 }));
  buttons.push(button(ctx, x + 60 + bw, by, bw, 66, 'RETRY  (R)', 'retry', { hot: extra.hover === 'retry', size: 24 }));
  buttons.push(button(ctx, x + 80 + bw * 2, by, bw, 66, 'HANGAR', 'hangar', { hot: extra.hover === 'hangar', size: 24 }));
  drawConfetti(ctx, VW, VH, extra.confetti, t);
  ctx.restore();
  return buttons;
}

function drawConfetti(ctx, VW, VH, pieces, t) {
  if (!pieces) return;
  for (const c of pieces) {
    const y = ((c.y + t * c.vy) % (VH + 60)) - 30;
    const x = c.x + Math.sin(t * c.sway + c.phase) * 30;
    ctx.save();
    ctx.translate(x * (VW / 1600), y);
    ctx.rotate(t * c.spin + c.phase);
    ctx.scale(1, Math.cos(t * c.flip + c.phase));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

export function makeConfetti(rng) {
  const colors = ['#FFD877', '#E8B84B', '#F5F0E6', '#3FC2B8', '#E0535F', '#A784E0'];
  return Array.from({ length: 110 }, () => ({
    x: rng() * 1600, y: rng() * 1000, vy: 60 + rng() * 120, sway: 1 + rng() * 2, phase: rng() * 6.28,
    spin: rng() * 4 - 2, flip: 2 + rng() * 5, w: 8 + rng() * 10, h: 5 + rng() * 6, color: colors[Math.floor(rng() * colors.length)],
  }));
}

export function drawGameOver(ctx, W, H, state, hover) {
  const { s, VW, VH } = uiFrame(W, H);
  ctx.save();
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,6,8,0.45)';
  ctx.fillRect(0, 0, VW, VH);
  const w = 680;
  const x = VW / 2 - w / 2;
  const y = VH / 2 - 250;
  panel(ctx, x, y, w, 470, 26, 0.82);
  text(ctx, 'HULL BREACHED', VW / 2, y + 90, 64, '#FF7A6A', 'center', 900);
  text(ctx, 'Your penguin bails out into the bay. Shake it off and try again!', VW / 2, y + 140, 21, CREAM, 'center', 600);
  const rows = [
    ['Distance flown', `${Math.round(((state.p.z - state.course.startZ) / (state.course.finishZ - state.course.startZ)) * 100)}% of course`],
    ['Rings threaded', `${state.ringsHit} / ${state.course.rings.length}`],
    ['Score', state.score.toLocaleString('en-US')],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, x + 70, y + 210 + i * 46, 24, GOLD, 'left', 800);
    text(ctx, b, x + w - 70, y + 210 + i * 46, 26, CREAM, 'right', 900);
  });
  const buttons = [
    button(ctx, x + 60, y + 360, 270, 70, 'RETRY  (R)', 'retry', { primary: true, hot: hover === 'retry', size: 26 }),
    button(ctx, x + w - 330, y + 360, 270, 70, 'HANGAR', 'hangar', { hot: hover === 'hangar', size: 26 }),
  ];
  ctx.restore();
  return buttons;
}

export function drawPause(ctx, W, H, hover, muted) {
  const { s, VW, VH } = uiFrame(W, H);
  ctx.save();
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(10,10,12,0.45)';
  ctx.fillRect(0, 0, VW, VH);
  const w = 520;
  const x = VW / 2 - w / 2;
  const y = VH / 2 - 220;
  panel(ctx, x, y, w, 440, 26, 0.85);
  text(ctx, 'PAUSED', VW / 2, y + 86, 64, GOLD_HI, 'center', 900);
  const buttons = [
    button(ctx, x + 70, y + 130, w - 140, 66, 'RESUME  (P)', 'resume', { primary: true, hot: hover === 'resume', size: 26 }),
    button(ctx, x + 70, y + 214, w - 140, 66, 'RESTART  (R)', 'retry', { hot: hover === 'retry', size: 26 }),
    button(ctx, x + 70, y + 298, w - 140, 66, 'HANGAR', 'hangar', { hot: hover === 'hangar', size: 26 }),
  ];
  text(ctx, `M toggles sound (${muted ? 'muted' : 'on'})`, VW / 2, y + 408, 19, CREAM, 'center', 700);
  ctx.restore();
  return buttons;
}
