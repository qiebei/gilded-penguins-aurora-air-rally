// The in-flight HUD, drawn in a virtual space 1000 units tall (width follows the aspect) so it
// scales with the window: time and score, the race progress rail with penguin markers, race
// position and combo, the radar minimap strip, speed / altitude / heading instruments, hull and
// boost bars, the next-ring guide arrow, popups, gust and wake banners, countdown and vignettes.
import { CREAM, GOLD, GOLD_HI, PHYS, UI_FONT } from './config.js';
import { roundRect } from './render.js';
import { nextRing, ordinal, racePosition } from './sim.js';
import { clamp } from './rng.js';

/** Scale and virtual size so 1000 virtual units span the canvas height (min-width 1500). */
export function uiFrame(W, H) {
  const s = Math.min(H / 1000, W / 1500);
  return { s, VW: W / s, VH: H / s };
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function panel(ctx, x, y, w, h, r = 18, alpha = 0.66) {
  ctx.fillStyle = `rgba(10,10,12,${alpha})`;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,75,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function text(ctx, str, x, y, size, color, align = 'left', weight = 800, base = 'alphabetic') {
  ctx.font = `${weight} ${size}px ${UI_FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

/** Paint the HUD for race `state`; `pp` is the player's screen point, `cam` the camera used. */
export function drawHud(ctx, W, H, state, view) {
  const { s, VW, VH } = uiFrame(W, H);
  ctx.save();
  ctx.scale(s, s);
  drawVignettes(ctx, VW, VH, state);
  drawTopLeft(ctx, state);
  drawRail(ctx, VW, state);
  drawPosition(ctx, VW, state);
  drawRadar(ctx, VW, state);
  drawGuide(ctx, VW, state, view, s);
  drawInstruments(ctx, VW, VH, state);
  drawPopups(ctx, VW, state);
  if (view.countdown !== undefined) drawCountdown(ctx, VW, VH, view.countdown);
  if (view.hint) {
    // First seconds of a flight: the controls, under the guide arrow, clear of every gauge.
    if (!state.banner) {
      outlined(ctx, 'ARROWS / WASD steer  ·  SHIFT boost  ·  CTRL brake  ·  P pause  ·  M mute', VW / 2, 268, 21, CREAM, 'center');
    }
  }
  ctx.restore();
}

function drawVignettes(ctx, VW, VH, state) {
  const p = state.p;
  const v = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VH * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VW, VH);
  const lowHull = p.hull < 35 ? (0.18 + 0.12 * Math.sin(state.time * 8)) * (1 - p.hull / 35) : 0;
  const hurt = Math.max(p.hurt * 0.7, lowHull);
  if (hurt > 0.01) {
    const r = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.85);
    r.addColorStop(0, 'rgba(200,20,20,0)');
    r.addColorStop(1, `rgba(200,20,20,${hurt})`);
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, VW, VH);
  }
  if (p.boosting) {
    // Speed streaks radiating from the centre.
    ctx.strokeStyle = 'rgba(245,240,230,0.13)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k < 22; k += 1) {
      const a = k * 2.399 + state.time * 0.5;
      const r0 = VH * (0.55 + ((state.time * 2.2 + k * 0.37) % 1) * 0.3);
      ctx.moveTo(VW / 2 + Math.cos(a) * r0, VH / 2 + Math.sin(a) * r0 * 0.7);
      ctx.lineTo(VW / 2 + Math.cos(a) * (r0 + 90), VH / 2 + Math.sin(a) * (r0 + 90) * 0.7);
    }
    ctx.stroke();
  }
}

function drawTopLeft(ctx, state) {
  panel(ctx, 24, 22, 360, 150);
  text(ctx, state.course.def.name.toUpperCase(), 46, 58, 21, GOLD, 'left', 800);
  text(ctx, fmtTime(state.time + state.penalty), 44, 118, 58, CREAM, 'left', 900);
  if (state.penalty > 0) text(ctx, `+${state.penalty}s`, 360, 118, 22, '#FF9A7A', 'right', 800);
  text(ctx, 'SCORE', 46, 155, 19, 'rgba(245,240,230,0.7)', 'left', 700);
  text(ctx, state.score.toLocaleString('en-US'), 120, 156, 30, GOLD_HI, 'left', 900);
}

function penguinMarker(ctx, x, y, r, color, ring) {
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(x, y, r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#121216';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.2, r * 0.62, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#121216';
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.05, r * 0.14, 0, Math.PI * 2);
  ctx.arc(x + r * 0.28, y - r * 0.05, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2A33A';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.2, y + r * 0.2);
  ctx.lineTo(x + r * 0.2, y + r * 0.2);
  ctx.lineTo(x, y + r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(x - r * 0.8, y - r * 0.95, r * 1.6, r * 0.32);
}

function drawRail(ctx, VW, state) {
  const { course } = state;
  const w = Math.min(640, VW - 900);
  const x0 = VW / 2 - w / 2;
  const x1 = VW / 2 + w / 2;
  const y = 62;
  panel(ctx, x0 - 40, 22, w + 80, 112);
  const span = course.finishZ - course.startZ;
  const fx = (z) => x0 + clamp((z - course.startZ) / span, 0, 1) * w;
  ctx.strokeStyle = 'rgba(245,240,230,0.35)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(fx(state.p.z), y);
  ctx.stroke();
  for (const ring of course.rings) {
    ctx.fillStyle = ring.state === 'hit' ? GOLD_HI : ring.state === 'miss' ? '#E0604E' : 'rgba(245,240,230,0.55)';
    ctx.fillRect(fx(ring.z) - 1.5, y - 11, 3, 22);
  }
  // Checkered finish flag.
  for (let k = 0; k < 8; k += 1) {
    ctx.fillStyle = k % 2 === Math.floor(k / 2) % 2 ? CREAM : '#16151A';
    ctx.fillRect(x1 + 6 + (k % 2) * 8, y - 16 + Math.floor(k / 2) * 8, 8, 8);
  }
  const marks = state.rivals.map((r) => ({ x: fx(r.z), color: r.color, you: false }));
  marks.sort((a, b) => a.x - b.x);
  marks.forEach((m) => penguinMarker(ctx, m.x, y, 12, m.color, m.color));
  penguinMarker(ctx, fx(state.p.z), y, 16, GOLD, GOLD);
  const ring = nextRing(state);
  const label = ring
    ? `RING ${state.nextRing + 1} / ${course.rings.length}    ·    ${Math.max(0, Math.round(ring.z - state.p.z))} m`
    : `FINISH    ·    ${Math.max(0, Math.round(course.finishZ - state.p.z))} m`;
  text(ctx, label, VW / 2, 118, 22, CREAM, 'center', 800);
}

function drawPosition(ctx, VW, state) {
  const x = VW - 270;
  panel(ctx, x, 22, 246, 150);
  text(ctx, 'POSITION', x + 24, 56, 19, 'rgba(245,240,230,0.7)', 'left', 700);
  const pos = racePosition(state);
  text(ctx, ordinal(pos), x + 22, 130, 76, pos === 1 ? GOLD_HI : CREAM, 'left', 900);
  text(ctx, '/ 4', x + 222, 128, 30, 'rgba(245,240,230,0.7)', 'right', 800);
  const mult = Math.min(9, state.combo);
  const cx = x + 24;
  if (mult >= 2) {
    ctx.fillStyle = GOLD;
    roundRect(ctx, cx, 140, 198, 26, 13);
    ctx.fill();
    text(ctx, `COMBO x${mult}`, cx + 99, 160, 20, '#16151A', 'center', 900);
  } else {
    text(ctx, 'combo  x1', cx, 162, 18, 'rgba(245,240,230,0.55)', 'left', 700);
  }
}

function drawRadar(ctx, VW, state) {
  const { course, p } = state;
  const x = VW - 120;
  const y = 196;
  const w = 96;
  const h = 420;
  panel(ctx, x, y, w, h, 14, 0.6);
  text(ctx, 'RADAR', x + w / 2, y + 26, 16, GOLD, 'center', 800);
  const top = y + 40;
  const bot = y + h - 18;
  const ahead = 900;
  const lateral = 80;
  const mx = (wx, wz) => x + w / 2 + clamp((wx - p.x) / lateral, -1, 1) * (w / 2 - 10);
  const my = (wz) => bot - ((wz - p.z) / ahead) * (bot - top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 2, top - 4, w - 4, bot - top + 10);
  ctx.clip();
  // Course line.
  ctx.strokeStyle = 'rgba(245,240,230,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = p.z - 60; z <= p.z + ahead; z += 30) {
    const px = mx(course.pathX(z), z);
    if (z === p.z - 60) ctx.moveTo(px, my(z));
    else ctx.lineTo(px, my(z));
  }
  ctx.stroke();
  for (const h2 of course.hazards) {
    if (h2.z < p.z - 30 || h2.z > p.z + ahead) continue;
    ctx.fillStyle = h2.type === 'cloud' ? '#8E7FB0' : '#9FE6F0';
    ctx.beginPath();
    if (h2.type === 'cloud') ctx.arc(mx(h2.x), my(h2.z), 5, 0, Math.PI * 2);
    else {
      ctx.moveTo(mx(h2.x), my(h2.z) - 5);
      ctx.lineTo(mx(h2.x) + 4, my(h2.z) + 4);
      ctx.lineTo(mx(h2.x) - 4, my(h2.z) + 4);
    }
    ctx.fill();
  }
  course.rings.forEach((ring, i) => {
    if (ring.z < p.z - 30 || ring.z > p.z + ahead) return;
    const next = i === state.nextRing;
    ctx.fillStyle = ring.state === 'hit' ? 'rgba(232,184,75,0.35)' : next ? GOLD_HI : GOLD;
    const rw = next ? 22 : 16;
    ctx.fillRect(mx(ring.x) - rw / 2, my(ring.z) - (next ? 3 : 2), rw, next ? 6 : 4);
  });
  for (const r of state.rivals) {
    if (r.z < p.z - 60 || r.z > p.z + ahead) continue;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(mx(r.x), my(r.z), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The player: a gold arrowhead at the bottom.
  ctx.fillStyle = GOLD_HI;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, bot - 12);
  ctx.lineTo(x + w / 2 + 8, bot + 4);
  ctx.lineTo(x + w / 2 - 8, bot + 4);
  ctx.closePath();
  ctx.fill();
}

function drawGuide(ctx, VW, state, view, s) {
  const ring = nextRing(state);
  if (!ring || !view.cam || !view.pp) return;
  const c = view.cam;
  const dz = ring.z - c.z;
  // Screen direction from the plane toward the ring (projected, or straight ahead when far).
  let dx;
  let dy;
  if (dz > 1.5) {
    const rx = c.cx + ((ring.x - c.x) * c.f) / dz;
    const ry = c.hy - ((ring.y - c.y) * c.f) / dz;
    dx = rx - view.pp.x;
    dy = ry - view.pp.y;
  } else {
    dx = ring.x - state.p.x;
    dy = -(ring.y - state.p.y);
  }
  const ang = Math.atan2(dy, dx) - c.roll;
  const x = VW / 2;
  const y = 196;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,10,12,0.6)';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.rotate(ang);
  ctx.fillStyle = GOLD_HI;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-10, -16);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-10, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  outlined(ctx, `${Math.max(0, Math.round(ring.z - state.p.z))} m`, x + 48, y + 9, 28, GOLD_HI, 'left');
  outlined(ctx, 'NEXT RING', x - 48, y + 8, 21, CREAM, 'right');
  if (state.banner) {
    const b = state.banner;
    const a = clamp(Math.min(b.t * 5, (b.life - b.t) * 3), 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, VW / 2 - 250, 250, 500, 74, 37, 0.72);
    text(ctx, b.text, VW / 2, 293, 34, b.color, 'center', 900);
    text(ctx, b.sub, VW / 2, 316, 17, CREAM, 'center', 700);
    ctx.globalAlpha = 1;
  }
  void s;
}

/** Text with a dark outline so it stays legible over bright rings and sky. */
function outlined(ctx, str, x, y, size, color, align) {
  ctx.font = `900 ${size}px ${UI_FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(10,10,12,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function dial(ctx, x, y, r, frac, value, unit, label) {
  ctx.fillStyle = 'rgba(10,10,12,0.7)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,75,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(245,240,230,0.18)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(x, y, r - 16, a0, a1);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(x, y, r - 16, a0, a0 + (a1 - a0) * clamp(frac, 0, 1));
  ctx.stroke();
  for (let k = 0; k <= 10; k += 1) {
    const a = a0 + ((a1 - a0) * k) / 10;
    ctx.strokeStyle = 'rgba(245,240,230,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 30), y + Math.sin(a) * (r - 30));
    ctx.lineTo(x + Math.cos(a) * (r - 37), y + Math.sin(a) * (r - 37));
    ctx.stroke();
  }
  text(ctx, value, x, y + 14, 44, CREAM, 'center', 900);
  text(ctx, unit, x, y + 40, 17, GOLD, 'center', 800);
  text(ctx, label, x, y + r - 6, 15, 'rgba(245,240,230,0.7)', 'center', 800);
}

function drawInstruments(ctx, VW, VH, state) {
  const p = state.p;
  const r = 96;
  const cy = VH - r - 30;
  const kts = Math.round(p.speed * 1.6);
  dial(ctx, 30 + r, cy, r, kts / 200, String(kts), 'KTS', 'SPEED');
  const ft = Math.round(p.y * 10);
  dial(ctx, 60 + r * 3, cy, r, ft / 1500, String(ft), 'FT', 'ALTITUDE');
  // Heading compass: a rotating card, the heading number on top.
  const hx = VW - 30 - r;
  const hdg = (((40 + (Math.atan2(p.vx + state.wind, p.speed) * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillStyle = 'rgba(10,10,12,0.7)';
  ctx.beginPath();
  ctx.arc(hx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,184,75,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.translate(hx, cy);
  ctx.rotate((-hdg * Math.PI) / 180);
  for (let k = 0; k < 36; k += 1) {
    const a = (k / 36) * Math.PI * 2 - Math.PI / 2;
    const major = k % 9 === 0;
    ctx.strokeStyle = major ? GOLD : 'rgba(245,240,230,0.5)';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    ctx.lineTo(Math.cos(a) * (r - (major ? 20 : 13)), Math.sin(a) * (r - (major ? 20 : 13)));
    ctx.stroke();
  }
  ['N', 'E', 'S', 'W'].forEach((l, k) => {
    const a = (k / 4) * Math.PI * 2 - Math.PI / 2;
    text(ctx, l, Math.cos(a) * (r - 34), Math.sin(a) * (r - 34) + 7, 19, l === 'N' ? '#FF8A70' : CREAM, 'center', 900);
  });
  ctx.restore();
  ctx.fillStyle = GOLD_HI;
  ctx.beginPath();
  ctx.moveTo(hx, cy - r + 2);
  ctx.lineTo(hx - 8, cy - r - 10);
  ctx.lineTo(hx + 8, cy - r - 10);
  ctx.closePath();
  ctx.fill();
  text(ctx, `${String(Math.round(hdg) % 360).padStart(3, '0')}°`, hx, cy + 14, 34, CREAM, 'center', 900);
  text(ctx, 'HDG', hx, cy + 38, 15, GOLD, 'center', 800);

  // Hull and boost bars.
  const bx = VW - 2 * r - 360;
  const bw = 290;
  bar(ctx, bx, cy - 70, bw, 'HULL', p.hull / PHYS.hullMax, p.hull < 35 ? '#FF6A5A' : '#7FE0C0', `${Math.round(p.hull)}%`);
  bar(ctx, bx, cy + 18, bw, p.boosting ? 'BOOST  ▶▶' : 'BOOST FUEL', p.boost / 100, p.boosting ? GOLD_HI : GOLD, `${Math.round(p.boost)}%`);
  if (state.wind) {
    text(ctx, `WIND ${state.wind > 0 ? '▶' : '◀'} ${Math.abs(Math.round(state.wind * 1.9))} kt`, bx, cy + 92, 20, '#9FD8FF', 'left', 800);
  }
}

function bar(ctx, x, y, w, label, frac, color, value) {
  panel(ctx, x - 14, y - 34, w + 28, 74, 14, 0.62);
  text(ctx, label, x, y - 8, 18, 'rgba(245,240,230,0.8)', 'left', 800);
  text(ctx, value, x + w, y - 8, 22, color, 'right', 900);
  ctx.fillStyle = 'rgba(245,240,230,0.15)';
  roundRect(ctx, x, y + 2, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y + 2, Math.max(22, w * clamp(frac, 0, 1)), 22, 11);
  ctx.fill();
}

function drawPopups(ctx, VW, state) {
  let row = 0;
  for (const pop of state.popups) {
    const a = clamp(Math.min(pop.t * 6, (pop.life - pop.t) * 3), 0, 1);
    ctx.globalAlpha = a;
    if (pop.big) {
      const sc = 1 + Math.max(0, 0.35 - pop.t) * 1.6;
      ctx.save();
      ctx.translate(VW / 2, 335 - pop.t * 20);
      ctx.scale(sc, sc);
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.font = `900 84px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.strokeStyle = 'rgba(30,18,4,0.85)';
      ctx.strokeText(pop.text, 0, 0);
      const g = ctx.createLinearGradient(0, -70, 0, 0);
      g.addColorStop(0, '#FFF3C4');
      g.addColorStop(0.5, GOLD_HI);
      g.addColorStop(1, '#C8902A');
      ctx.fillStyle = g;
      ctx.fillText(pop.text, 0, 0);
      ctx.font = `900 34px ${UI_FONT}`;
      ctx.lineWidth = 7;
      ctx.strokeText(pop.sub, 0, 44);
      ctx.fillStyle = CREAM;
      ctx.fillText(pop.sub, 0, 44);
      ctx.restore();
    } else {
      const y = 470 + row * 48 - pop.t * 30;
      ctx.save();
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.font = `900 36px ${UI_FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10,10,12,0.8)';
      ctx.strokeText(`${pop.text}  ${pop.sub}`, VW / 2, y);
      ctx.fillStyle = pop.color;
      ctx.fillText(`${pop.text}  ${pop.sub}`, VW / 2, y);
      ctx.restore();
      row += 1;
    }
  }
  ctx.globalAlpha = 1;
}

function drawCountdown(ctx, VW, VH, n) {
  const label = n > 0 ? String(Math.ceil(n)) : 'GO!';
  const frac = n > 0 ? n - Math.floor(n) : 0;
  ctx.save();
  ctx.translate(VW / 2, VH * 0.4);
  const sc = 1 + frac * 0.5;
  ctx.scale(sc, sc);
  ctx.font = `900 170px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(20,12,2,0.85)';
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = GOLD_HI;
  ctx.fillText(label, 0, 0);
  ctx.restore();
}
