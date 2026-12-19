// The pseudo-3D world renderer. A pinhole camera trails the plane; every world point (x across,
// y up, z ahead) projects to the screen by f / depth, and the whole world layer is rolled with
// the camera's bank around the plane. Painted back to front: sky gradient, stars, the big sun or
// moon, aurora ribbons, cream clouds, distant ridges, the sea with its gold light path and
// world-locked wave glints, then depth-sorted islands, rings, krill stars, storm clouds, ice
// spires, rivals, the finish arch and sparkles, with the player's plane slotted in at its depth.
import { CREAM, GOLD, GOLD_HI, PHYS, UI_FONT } from './config.js';
import { drawPlane } from './plane.js';
import { clamp, hash01 } from './rng.js';

const VIEW = 2300;
const TAU = Math.PI * 2;

/** Camera intrinsics for a canvas of W x H and a plane pitch (nose-up drops the horizon). */
export function makeCamera(cam, W, H, pitch = 0) {
  const f = H * 0.86;
  return { ...cam, f, cx: W / 2, hy: H * 0.4 + clamp(pitch, -0.6, 0.6) * H * 0.07, W, H };
}

export function project(c, x, y, z) {
  const dz = z - c.z;
  if (dz < 1.2) return null;
  const s = c.f / dz;
  return { x: c.cx + (x - c.x) * s, y: c.hy - (y - c.y) * s, s, dz };
}

/**
 * Paint the world. `scene`: { course, cam (makeCamera), player?: {p, paint, boosting},
 * rivals, fx, time, flash, boltX, nextRing, pivot? }. Returns the player's screen point.
 */
export function renderWorld(ctx, scene) {
  const c = scene.cam;
  const { W, H } = c;
  const pal = scene.course.def.palette;
  const t = scene.time;
  const pp = scene.player ? project(c, scene.player.p.x, scene.player.p.y, scene.player.p.z) : null;
  const pivot = pp ?? scene.pivot ?? { x: W / 2, y: H * 0.7 };

  ctx.save();
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(-c.roll);
  ctx.translate(-pivot.x, -pivot.y);

  drawSky(ctx, c, pal, t, scene);
  drawSea(ctx, c, pal, t);
  drawObjects(ctx, c, scene, pp);
  ctx.restore();

  if (pal.rain) drawRain(ctx, W, H, t, c.roll);
  if (scene.flash > 0) {
    ctx.fillStyle = `rgba(225,235,255,${scene.flash * 0.28})`;
    ctx.fillRect(0, 0, W, H);
  }
  return pp;
}

// ---------------------------------------------------------------- sky

function drawSky(ctx, c, pal, t, scene) {
  const { W, H, hy } = c;
  const big = Math.max(W, H) * 1.6;
  const g = ctx.createLinearGradient(0, hy - H * 0.95, 0, hy);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.42, pal.skyMid);
  g.addColorStop(0.8, pal.skyLow);
  g.addColorStop(1, pal.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(c.cx - big, hy - big, big * 2, big + 2);

  // Stars, fading toward the horizon.
  if (pal.stars > 0) {
    for (let i = 0; i < 170; i += 1) {
      const sx = (hash01(i * 3 + 1) * 1.6 - 0.3) * W;
      const sy = hy - (0.12 + hash01(i * 3 + 2) * 0.9) * H;
      const tw = 0.5 + 0.5 * Math.sin(t * (1 + hash01(i) * 3) + i);
      const a = pal.stars * (0.25 + 0.6 * tw) * clamp((hy - sy) / (H * 0.3), 0, 1);
      ctx.fillStyle = `rgba(245,240,230,${a})`;
      const r = hash01(i * 7) < 0.1 ? 1.8 : 1;
      ctx.fillRect(sx, sy, r * H / 700, r * H / 700);
    }
  }

  // The big gold sun (or moon): glow, disc, and banded haze across it.
  const sx = c.cx + pal.sunX * W;
  const sy = hy - pal.sunY * H;
  const R = pal.sunR * H;
  const [gr, gg, gb] = pal.sunGlow;
  const glow = ctx.createRadialGradient(sx, sy, R * 0.6, sx, sy, R * 3.6);
  glow.addColorStop(0, `rgba(${gr},${gg},${gb},0.55)`);
  glow.addColorStop(0.35, `rgba(${gr},${gg},${gb},0.16)`);
  glow.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(sx - R * 4, sy - R * 4, R * 8, R * 8);
  const disc = ctx.createLinearGradient(0, sy - R, 0, sy + R);
  disc.addColorStop(0, '#FFF3C4');
  disc.addColorStop(0.55, pal.sun);
  disc.addColorStop(1, scene.course.index === 0 ? '#F08A3C' : pal.sun);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, TAU);
  ctx.fill();
  if (scene.course.index === 1) {
    // Moon craters.
    ctx.fillStyle = 'rgba(160,140,90,0.25)';
    for (const [ox, oy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.12], [-0.05, 0.35, 0.1], [0.35, -0.35, 0.08]]) {
      ctx.beginPath();
      ctx.arc(sx + ox * R, sy + oy * R, rr * R, 0, TAU);
      ctx.fill();
    }
  } else {
    // Horizontal haze bands across the low sun.
    ctx.fillStyle = 'rgba(40,24,40,0.18)';
    for (let k = 0; k < 4; k += 1) ctx.fillRect(sx - R, sy + R * (0.15 + k * 0.2), R * 2, R * (0.05 + k * 0.012));
  }

  if (pal.aurora > 0) drawAurora(ctx, c, pal, t);
  if (scene.flash > 0.5 && scene.boltX !== undefined) drawBolt(ctx, c, scene);
  drawSkyClouds(ctx, c, pal, t);
  drawRidges(ctx, c, pal);
}

function drawAurora(ctx, c, pal, t) {
  const { W, H, hy } = c;
  const bands = [
    { col: [90, 255, 180], base: 0.12, amp: 0.05, h: 0.2, k: 0 },
    { col: [80, 220, 230], base: 0.22, amp: 0.04, h: 0.15, k: 1.7 },
    { col: [190, 120, 255], base: 0.3, amp: 0.05, h: 0.12, k: 3.1 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bands) {
    const top = [];
    const bot = [];
    for (let x = -W * 0.3; x <= W * 1.3; x += W / 40) {
      const yb = hy - H * (b.base + b.amp * Math.sin(x * 0.0045 + t * 0.25 + b.k) + 0.03 * Math.sin(x * 0.013 + t * 0.6));
      const hh = H * b.h * (0.6 + 0.4 * Math.sin(x * 0.007 + t * 0.4 + b.k * 2));
      bot.push([x, yb + H * 0.03]);
      top.push([x, yb - hh]);
    }
    const yMid = hy - H * b.base;
    const g = ctx.createLinearGradient(0, yMid - H * b.h * 1.2, 0, yMid + H * 0.1);
    const [r, gg, bl] = b.col;
    const a = 0.5 * pal.aurora;
    g.addColorStop(0, `rgba(${r},${gg},${bl},0)`);
    g.addColorStop(0.55, `rgba(${r},${gg},${bl},${a * 0.6})`);
    g.addColorStop(0.9, `rgba(${r},${gg},${bl},${a})`);
    g.addColorStop(1, `rgba(${r},${gg},${bl},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = bot.length - 1; i >= 0; i -= 1) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();
    // A bright crest line along the top of each ribbon.
    ctx.strokeStyle = `rgba(${r},${gg},${bl},${0.35 * pal.aurora})`;
    ctx.lineWidth = Math.max(1.5, H / 300);
    ctx.beginPath();
    bot.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - H * 0.02) : ctx.moveTo(x, y - H * 0.02)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawBolt(ctx, c, scene) {
  const { W, H, hy } = c;
  let x = c.cx + scene.boltX * W;
  let y = hy - H * 0.9;
  ctx.save();
  ctx.strokeStyle = `rgba(240,245,255,${scene.flash})`;
  ctx.lineWidth = H / 300;
  ctx.shadowColor = 'rgba(180,200,255,0.9)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let k = 0;
  while (y < hy) {
    k += 1;
    x += (hash01(scene.boltSeed * 13 + k) - 0.5) * H * 0.08;
    y += H * (0.04 + hash01(scene.boltSeed * 7 + k) * 0.05);
    ctx.lineTo(x, Math.min(y, hy));
  }
  ctx.stroke();
  ctx.restore();
}

function drawSkyClouds(ctx, c, pal, t) {
  const { W, H, hy } = c;
  const n = pal.cloudCount;
  for (let i = 0; i < n; i += 1) {
    const depth = 0.4 + hash01(i * 11 + 5) * 0.6;
    const span = W * 1.8;
    let x = (hash01(i * 11 + 1) * span + t * 6 * depth - c.x * 1.2 * depth) % span;
    if (x < 0) x += span;
    x -= W * 0.4;
    const y = hy - H * (0.05 + hash01(i * 11 + 2) * (pal.rain ? 0.6 : 0.42));
    const sc = H * (0.035 + 0.05 * depth) * (pal.rain ? 1.6 : 1);
    drawPuffCloud(ctx, x, y, sc, pal.cloud, pal.cloudShade, i, 0.85);
  }
}

/** A cumulus made of overlapping lit puffs, flat-bottomed. */
function drawPuffCloud(ctx, x, y, sc, light, dark, seed, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, y - sc * 1.6, 0, y + sc * 0.5);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  const puffs = 6;
  for (let k = 0; k < puffs; k += 1) {
    const px = x + (k - (puffs - 1) / 2) * sc * 0.9 + (hash01(seed * 31 + k) - 0.5) * sc * 0.6;
    const pr = sc * (0.6 + hash01(seed * 17 + k) * 0.7) * (1 - Math.abs(k - (puffs - 1) / 2) / puffs);
    ctx.moveTo(px + pr, y - pr * 0.5);
    ctx.arc(px, y - pr * 0.5, pr, 0, TAU);
  }
  ctx.fill();
  ctx.fillRect(x - sc * 2.6, y - sc * 0.35, sc * 5.2, sc * 0.55);
  ctx.restore();
}

function drawRidges(ctx, c, pal) {
  const { W, H, hy } = c;
  for (const [col, par, hmax, seed] of [[pal.ridge2, 0.4, 0.06, 3], [pal.ridge, 0.9, 0.04, 9]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-W * 0.5, hy + 1);
    const step = W / 26;
    const shift = (c.x * par) % step;
    const base = Math.floor((c.x * par) / step);
    for (let i = -14; i <= 42; i += 1) {
      const x = i * step - shift - W * 0.2;
      const h = hash01((base + i) * 7 + seed);
      const peak = h > 0.55 ? H * hmax * (0.4 + h) : H * hmax * 0.15 * h;
      ctx.lineTo(x, hy - peak);
    }
    ctx.lineTo(W * 1.5, hy + 1);
    ctx.closePath();
    ctx.fill();
    // Snow caps catching the light.
    ctx.fillStyle = 'rgba(245,240,230,0.16)';
    ctx.fillRect(-W * 0.5, hy - 1, W * 2, 1.5);
  }
}

// ---------------------------------------------------------------- sea

function drawSea(ctx, c, pal, t) {
  const { W, H, hy, cx } = c;
  const big = Math.max(W, H) * 1.6;
  const g = ctx.createLinearGradient(0, hy, 0, H + H * 0.3);
  g.addColorStop(0, pal.seaFar);
  g.addColorStop(0.35, mixHex(pal.seaFar, pal.seaNear, 0.55));
  g.addColorStop(1, pal.seaNear);
  ctx.fillStyle = g;
  ctx.fillRect(cx - big, hy, big * 2, big);
  // Horizon haze line.
  const [fr, fg, fb] = pal.fog;
  const hz = ctx.createLinearGradient(0, hy - H * 0.03, 0, hy + H * 0.05);
  hz.addColorStop(0, `rgba(${fr},${fg},${fb},0)`);
  hz.addColorStop(0.45, `rgba(${fr},${fg},${fb},0.45)`);
  hz.addColorStop(1, `rgba(${fr},${fg},${fb},0)`);
  ctx.fillStyle = hz;
  ctx.fillRect(cx - big, hy - H * 0.03, big * 2, H * 0.08);

  // Gold light path from the sun down to the viewer.
  const sx = cx + pal.sunX * W;
  const [pr, pg, pb] = pal.path;
  const lp = ctx.createLinearGradient(0, hy, 0, H);
  lp.addColorStop(0, `rgba(${pr},${pg},${pb},${0.55 * pal.pathStrength})`);
  lp.addColorStop(1, `rgba(${pr},${pg},${pb},${0.06 * pal.pathStrength})`);
  ctx.fillStyle = lp;
  ctx.beginPath();
  ctx.moveTo(sx - W * 0.03, hy);
  ctx.lineTo(sx + W * 0.03, hy);
  ctx.lineTo(sx + W * 0.34, H * 1.3);
  ctx.lineTo(sx - W * 0.34, H * 1.3);
  ctx.closePath();
  ctx.fill();

  // World-locked wave glints: rows at fixed z, so they stream past with speed.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const step = 9;
  const z0 = Math.ceil((c.z + 3) / step) * step;
  for (let k = 0; k < 70; k += 1) {
    const z = z0 + k * step * (1 + k * 0.08);
    const zr = Math.round(z / step);
    const dz = z - c.z;
    const s = c.f / dz;
    const y = hy + c.y * s;
    if (y > H * 1.25) continue;
    const xs = 10 * 2 ** Math.floor(Math.log2(1 + dz / 50));
    const span = (W * 0.9) / s;
    const i0 = Math.floor((c.x - span) / xs);
    const i1 = Math.ceil((c.x + span) / xs);
    const lw = Math.max(1, s * 0.35);
    for (let i = i0; i <= i1; i += 1) {
      const h = hash01(zr * 977 + i * 131);
      if (h < 0.45) continue;
      const wx = i * xs + h * xs * 0.6;
      const px = cx + (wx - c.x) * s;
      const len = (2 + h * 5) * s;
      const near = Math.abs(px - (sx + (y - hy) * 0.0 )) < W * (0.03 + 0.31 * (y - hy) / (H - hy));
      const flick = 0.5 + 0.5 * Math.sin(t * 3 + h * 40);
      if (near) ctx.strokeStyle = `rgba(${pr},${pg},${pb},${(0.35 + 0.4 * flick) * pal.pathStrength})`;
      else ctx.strokeStyle = `rgba(180,230,235,${0.05 + 0.1 * flick})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(px - len / 2, y);
      ctx.lineTo(px + len / 2, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRain(ctx, W, H, t, roll) {
  ctx.save();
  ctx.strokeStyle = 'rgba(200,215,235,0.22)';
  ctx.lineWidth = Math.max(1, H / 700);
  ctx.beginPath();
  const dx = -H * 0.02 + roll * H * 0.04;
  for (let i = 0; i < 140; i += 1) {
    const x = ((hash01(i * 5) * W + t * 90 * (1 + hash01(i))) % (W + 60)) - 30;
    const y = ((hash01(i * 5 + 1) * H + t * H * 1.6 * (0.8 + hash01(i * 3))) % (H + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + H * 0.04);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- objects

function drawObjects(ctx, c, scene, pp) {
  const { course } = scene;
  const items = [];
  const push = (dz, fn) => { if (dz > 1.2 && dz < VIEW) items.push({ dz, fn }); };
  for (const is of course.islands) push(is.z - c.z, () => drawIsland(ctx, c, is, scene));
  course.rings.forEach((ring, i) => push(ring.z - c.z, () => drawRing(ctx, c, ring, i === scene.nextRing, scene.time)));
  for (const s of course.stars) if (!s.taken) push(s.z - c.z, () => drawKrill(ctx, c, s, scene.time));
  for (const h of course.hazards) push(h.z - c.z, () => (h.type === 'cloud' ? drawStormCloud(ctx, c, h, scene) : drawSpire(ctx, c, h, course.def.palette)));
  for (const r of scene.rivals ?? []) push(r.z - c.z, () => drawRival(ctx, c, r, scene.time));
  push(course.finishZ - c.z, () => drawArch(ctx, c, course, scene.time));
  for (const f of scene.fx ?? []) push(f.z - c.z, () => drawFx(ctx, c, f));
  if (scene.player && pp) {
    push(pp.dz - 0.01, () => drawPlayer(ctx, c, scene, pp));
  }
  items.sort((a, b) => b.dz - a.dz);
  for (const it of items) {
    const fade = clamp((VIEW - it.dz) / (VIEW * 0.3), 0, 1);
    ctx.globalAlpha = fade;
    it.fn();
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, c, scene, pp) {
  const { p, paint, boosting } = scene.player;
  const k = (pp.s * PHYS.wingspan) / 200;
  // Shadow on the sea.
  const sh = project(c, p.x, 0, p.z + 2);
  if (sh) {
    const a = clamp(0.35 - p.y / 220, 0.06, 0.35);
    ctx.fillStyle = `rgba(0,10,14,${a})`;
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, 90 * k, 10 * k, 0, 0, TAU);
    ctx.fill();
  }
  // Wingtip vapour trails streaming back toward the camera.
  const speedA = clamp((p.speed - 60) / 60, 0.15, 0.7);
  ctx.save();
  ctx.translate(pp.x, pp.y);
  ctx.rotate(p.roll);
  ctx.strokeStyle = `rgba(245,240,230,${speedA * 0.5})`;
  ctx.lineWidth = Math.max(1, 3 * k);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 99 * k, -19 * k);
    ctx.lineTo(side * 150 * k, 140 * k);
    ctx.stroke();
  }
  ctx.restore();
  drawPlane(ctx, pp.x, pp.y, k, p.roll, paint, scene.time, { pitch: p.pitch, boosting });
}

function drawRival(ctx, c, r, t) {
  const pr = project(c, r.x, r.y, r.z);
  if (!pr) return;
  const k = (pr.s * PHYS.wingspan) / 200;
  drawPlane(ctx, pr.x, pr.y, k, r.roll, r.paint, t + r.phase, { boosting: false });
  if (pr.dz < 1100) {
    const fs = clamp(pr.s * 2.2, 11, 22);
    ctx.font = `700 ${fs}px ${UI_FONT}`;
    const label = r.name;
    const w = ctx.measureText(label).width + fs;
    const y = pr.y - 34 * k - fs * 1.3;
    ctx.fillStyle = 'rgba(10,10,12,0.72)';
    roundRect(ctx, pr.x - w / 2, y - fs * 0.8, w, fs * 1.5, fs * 0.5);
    ctx.fill();
    ctx.fillStyle = r.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pr.x, y);
  }
}

function drawIsland(ctx, c, is, scene) {
  const pr = project(c, is.x, 0, is.z);
  if (!pr) return;
  const pal = scene.course.def.palette;
  const w = is.r * pr.s;
  const h = is.h * pr.s;
  if (w < 1.5 || pr.x + w < -c.W || pr.x - w > c.W * 2) return;
  const x = pr.x;
  const y = pr.y;
  // Reflection and foam line.
  ctx.fillStyle = 'rgba(245,240,230,0.10)';
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.18, w * 0.95, h * 0.28, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1C2A33';
  ctx.beginPath();
  ctx.ellipse(x, y, w, Math.max(1, w * 0.07), 0, 0, TAU);
  ctx.fill();
  // Snow mound with a few lumps, lit from the sun's side.
  const g = ctx.createLinearGradient(x + pal.sunX * w * 2, y - h, x - pal.sunX * w * 2, y);
  g.addColorStop(0, pal.snow);
  g.addColorStop(1, pal.snowShade);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  const lumps = 5;
  const tops = [];
  for (let k = 0; k <= lumps; k += 1) {
    const u = k / lumps;
    const bell = Math.sin(u * Math.PI) ** 0.8;
    const hh = h * bell * (0.75 + 0.35 * hash01(is.seed + k));
    tops.push([x - w + u * 2 * w, y - hh]);
  }
  for (let k = 1; k < tops.length; k += 1) {
    const [x0, y0] = tops[k - 1];
    const [x1, y1] = tops[k];
    ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.5, Math.min(y0, y1) - h * 0.12, x1, y1);
  }
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
  // Dark rock band at the waterline.
  ctx.fillStyle = 'rgba(30,36,48,0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.96, Math.max(1, h * 0.12), 0, Math.PI, TAU);
  ctx.fill();
  // Pines.
  for (let k = 0; k < is.pines; k += 1) {
    const u = 0.2 + 0.6 * hash01(is.seed * 3 + k);
    const px = x - w + u * 2 * w;
    const py = y - h * Math.sin(u * Math.PI) * 0.75;
    const ph = h * (0.45 + 0.3 * hash01(is.seed + k * 9));
    ctx.fillStyle = pal.pine;
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + ph * 0.3, py);
    ctx.lineTo(px - ph * 0.3, py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(245,240,230,0.85)';
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px + ph * 0.1, py - ph * 0.66);
    ctx.lineTo(px - ph * 0.1, py - ph * 0.66);
    ctx.closePath();
    ctx.fill();
  }
  if (is.lighthouse) drawLighthouse(ctx, x + w * 0.28, y - h * 0.8, w, h, scene.time, is.seed);
}

function drawLighthouse(ctx, x, y, w, h, t, seed) {
  const th = Math.max(4, h * 1.25);
  const tw = Math.max(1.5, w * 0.075);
  for (let k = 0; k < 4; k += 1) {
    ctx.fillStyle = k % 2 ? '#F5F0E6' : '#B8323A';
    const y0 = y - (th * k) / 4;
    const taper = 1 - k * 0.07;
    ctx.fillRect(x - tw * taper, y0 - th / 4, tw * 2 * taper, th / 4 + 0.5);
  }
  ctx.fillStyle = '#16151A';
  ctx.fillRect(x - tw * 0.9, y - th - tw * 1.3, tw * 1.8, tw * 1.3);
  // Rotating beam and the gold lamp.
  const a = Math.sin(t * 1.3 + seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ly = y - th - tw * 0.7;
  const len = w * 3.2;
  const g = ctx.createLinearGradient(x, ly, x + a * len, ly);
  g.addColorStop(0, 'rgba(255,216,119,0.55)');
  g.addColorStop(1, 'rgba(255,216,119,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, ly);
  ctx.lineTo(x + a * len, ly - len * 0.12);
  ctx.lineTo(x + a * len, ly + len * 0.12);
  ctx.closePath();
  ctx.fill();
  const lg = ctx.createRadialGradient(x, ly, 0, x, ly, tw * 4);
  lg.addColorStop(0, 'rgba(255,240,190,1)');
  lg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(x - tw * 4, ly - tw * 4, tw * 8, tw * 8);
  ctx.restore();
}

function drawRing(ctx, c, ring, isNext, t) {
  const pr = project(c, ring.x, ring.y, ring.z);
  if (!pr) return;
  const R = ring.r * pr.s;
  if (R < 1) return;
  const { x, y } = pr;
  ctx.save();
  if (ring.state === 'hit') ctx.globalAlpha *= 0.35 + ring.flash * 0.65;
  if (ring.state === 'miss') ctx.globalAlpha *= 0.45;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  if (isNext || ring.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,200,90,${0.16 + 0.12 * pulse + ring.flash * 0.4})`;
    ctx.lineWidth = R * 0.42;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // Rim shadow, gold body, then a cream specular arc.
  ctx.strokeStyle = ring.state === 'miss' ? '#5A2A26' : '#5E3F0C';
  ctx.lineWidth = R * 0.2;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.stroke();
  const g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
  if (ring.state === 'miss') {
    g.addColorStop(0, '#C77A62');
    g.addColorStop(1, '#6E3A30');
  } else {
    g.addColorStop(0, GOLD_HI);
    g.addColorStop(0.5, isNext ? '#FFCB52' : GOLD);
    g.addColorStop(1, '#A8761C');
  }
  ctx.strokeStyle = g;
  ctx.lineWidth = R * 0.14;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,235,0.85)';
  ctx.lineWidth = R * 0.035;
  ctx.beginPath();
  ctx.arc(x, y, R * 0.97, Math.PI * 1.08, Math.PI * 1.55);
  ctx.stroke();
  // Running lights around the ring; they chase on the next ring.
  if (R > 8) {
    const n = 16;
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU;
      const lit = isNext ? (Math.floor(t * 10) + k) % 4 === 0 : k % 2 === 0;
      ctx.fillStyle = lit ? '#FFF6D8' : 'rgba(110,70,15,0.9)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, Math.max(1, R * 0.03), 0, TAU);
      ctx.fill();
    }
  }
  // A beacon diamond above the next ring so it reads at any distance.
  if (isNext && ring.state === 'pending') {
    const by = y - R - Math.max(14, R * 0.3) - pulse * 6;
    const bs = Math.max(7, R * 0.09);
    ctx.fillStyle = GOLD_HI;
    ctx.beginPath();
    ctx.moveTo(x, by + bs * 1.4);
    ctx.lineTo(x - bs, by);
    ctx.lineTo(x, by - bs * 1.1);
    ctx.lineTo(x + bs, by);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawKrill(ctx, c, s, t) {
  const pr = project(c, s.x, s.y, s.z);
  if (!pr) return;
  const R = Math.max(2.5, 2.3 * pr.s);
  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.4);
  glow.addColorStop(0, 'rgba(255,190,170,0.55)');
  glow.addColorStop(1, 'rgba(255,150,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-R * 2.4, -R * 2.4, R * 4.8, R * 4.8);
  ctx.globalCompositeOperation = 'source-over';
  ctx.rotate(s.spin + t * 2);
  ctx.fillStyle = '#FFC9A8';
  ctx.strokeStyle = '#E8B84B';
  ctx.lineWidth = Math.max(1, R * 0.16);
  ctx.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU - Math.PI / 2;
    const rr = k % 2 ? R * 0.45 : R;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStormCloud(ctx, c, h, scene) {
  const pr = project(c, h.x, h.y, h.z);
  if (!pr) return;
  const R = h.r * pr.s;
  if (R < 1.5) return;
  const t = scene.time;
  ctx.save();
  ctx.translate(pr.x, pr.y);
  // Menacing underglow.
  const ug = ctx.createRadialGradient(0, R * 0.2, R * 0.2, 0, R * 0.2, R * 1.6);
  ug.addColorStop(0, `rgba(150,90,200,${0.25 + h.flash * 0.4})`);
  ug.addColorStop(1, 'rgba(150,90,200,0)');
  ctx.fillStyle = ug;
  ctx.fillRect(-R * 1.6, -R * 1.4, R * 3.2, R * 3.2);
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * TAU + hash01(h.seed + k);
    const d = R * 0.5 * hash01(h.seed * 3 + k);
    const pr2 = R * (0.42 + 0.25 * hash01(h.seed * 5 + k));
    const px = Math.cos(a) * d * 1.3;
    const py = Math.sin(a) * d * 0.7;
    const g = ctx.createLinearGradient(0, py - pr2, 0, py + pr2);
    g.addColorStop(0, '#7A7590');
    g.addColorStop(0.5, '#3B3650');
    g.addColorStop(1, '#1A1824');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr2, 0, TAU);
    ctx.fill();
  }
  // Crackling inner lightning.
  if (hash01(h.seed + Math.floor(t * 7)) < 0.35 || h.flash > 0) {
    ctx.strokeStyle = 'rgba(255,236,150,0.9)';
    ctx.lineWidth = Math.max(1, R * 0.04);
    ctx.beginPath();
    let x = -R * 0.3;
    let y = -R * 0.3;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k += 1) {
      x += R * 0.15;
      y += (hash01(h.seed + k + Math.floor(t * 7) * 5) - 0.3) * R * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpire(ctx, c, h, pal) {
  const base = project(c, h.x, 0, h.z);
  if (!base) return;
  const w = h.r * base.s;
  if (w < 0.8) return;
  const topY = base.y - h.h * base.s;
  const x = base.x;
  // Foam ring at the base.
  ctx.fillStyle = 'rgba(230,250,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, base.y, w * 1.5, Math.max(1, w * 0.18), 0, 0, TAU);
  ctx.fill();
  // Lit left face, shadowed right face, bright ridge.
  ctx.fillStyle = h.flash > 0 ? '#FFFFFF' : pal.spire;
  ctx.beginPath();
  ctx.moveTo(x - w, base.y);
  ctx.lineTo(x - w * 0.55, base.y - (base.y - topY) * 0.55);
  ctx.lineTo(x - w * 0.05, topY);
  ctx.lineTo(x + w * 0.15, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mixHex(pal.spire, '#1A4A60', 0.6);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.15, base.y);
  ctx.lineTo(x - w * 0.05, topY);
  ctx.lineTo(x + w * 0.5, base.y - (base.y - topY) * 0.4);
  ctx.lineTo(x + w, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(1, w * 0.08);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.05, topY);
  ctx.lineTo(x + w * 0.15, base.y);
  ctx.stroke();
  // Hazard glint at the tip.
  ctx.fillStyle = 'rgba(200,250,255,0.9)';
  ctx.beginPath();
  ctx.arc(x - w * 0.05, topY + w * 0.1, Math.max(1, w * 0.14), 0, TAU);
  ctx.fill();
}

function drawArch(ctx, c, course, t) {
  const z = course.finishZ;
  const half = 36;
  const top = 78;
  const L0 = project(c, course.finishX - half, 0, z);
  if (!L0) return;
  const s = L0.s;
  const lx = L0.x;
  const rx = lx + half * 2 * s;
  const by = L0.y;
  const ty = by - top * s;
  const pw = 6 * s;
  // Pillars of ice banded in gold.
  for (const px of [lx, rx]) {
    const g = ctx.createLinearGradient(px - pw, 0, px + pw, 0);
    g.addColorStop(0, '#F5F0E6');
    g.addColorStop(1, '#9FB8C8');
    ctx.fillStyle = g;
    ctx.fillRect(px - pw, ty, pw * 2, by - ty);
    ctx.fillStyle = GOLD;
    for (let k = 0; k < 5; k += 1) ctx.fillRect(px - pw * 1.1, ty + (by - ty) * (0.12 + k * 0.2), pw * 2.2, Math.max(1, s * 1.6));
    // Lamp on top.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(px, ty - pw, 0, px, ty - pw, pw * 4);
    lg.addColorStop(0, 'rgba(255,240,190,1)');
    lg.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(px - pw * 4, ty - pw * 5, pw * 8, pw * 8);
    ctx.restore();
  }
  // Checkered banner with FINISH lettering.
  const bh = 14 * s;
  const bx0 = lx - pw;
  const bw = rx - lx + pw * 2;
  ctx.fillStyle = '#16151A';
  ctx.fillRect(bx0, ty, bw, bh);
  const cells = 24;
  for (let k = 0; k < cells; k += 1) {
    ctx.fillStyle = GOLD;
    ctx.fillRect(bx0 + (bw / cells) * k, ty + (k % 2 ? 0 : bh * 0.82), bw / cells, bh * 0.18);
  }
  ctx.fillStyle = CREAM;
  ctx.font = `900 ${bh * 0.62}px ${UI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F I N I S H', (lx + rx) / 2, ty + bh * 0.5);
  // Pennants streaming from the arch.
  for (let k = 0; k < 7; k += 1) {
    const fx = lx + ((rx - lx) * (k + 0.5)) / 7;
    const wav = Math.sin(t * 5 + k) * s * 1.2;
    ctx.fillStyle = k % 2 ? GOLD : '#F5F0E6';
    ctx.beginPath();
    ctx.moveTo(fx - s * 2, ty + bh);
    ctx.lineTo(fx + s * 2, ty + bh);
    ctx.lineTo(fx + wav, ty + bh + s * 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFx(ctx, c, f) {
  const pr = project(c, f.x, f.y, f.z);
  if (!pr || pr.dz < 7) return;
  const a = 1 - f.life / f.max;
  ctx.globalAlpha *= a;
  const r = clamp(f.size * pr.s, 1, c.H * 0.007);
  // A four-point glint rather than a disc, so bursts sparkle instead of clumping.
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(pr.x, pr.y - r * 2);
  ctx.lineTo(pr.x + r * 0.5, pr.y - r * 0.5);
  ctx.lineTo(pr.x + r * 2, pr.y);
  ctx.lineTo(pr.x + r * 0.5, pr.y + r * 0.5);
  ctx.lineTo(pr.x, pr.y + r * 2);
  ctx.lineTo(pr.x - r * 0.5, pr.y + r * 0.5);
  ctx.lineTo(pr.x - r * 2, pr.y);
  ctx.lineTo(pr.x - r * 0.5, pr.y - r * 0.5);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- helpers

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function mixHex(a, b, t) {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
