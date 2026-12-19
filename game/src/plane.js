// The plane and its penguin pilot, drawn with canvas vector shapes from a chase view slightly
// above and behind: wings with gold leading edges and roundels, a tapering fuselage, tailplane
// and fin, a spinning propeller blur around the cowling, exhaust flames when boosting, and the
// penguin in the open cockpit with goggles, a gold strap and a scarf streaming back in the wind.
// Local units: the wingspan is 200 (x from -100 to 100), +y toward the viewer's bottom.
import { CREAM, GOLD } from './config.js';

/** Draw a plane centred at (x, y), `scale` local units per pixel factor, banked by `roll`. */
export function drawPlane(ctx, x, y, scale, roll, paint, t, opts = {}) {
  if (scale < 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.scale(scale, scale);
  const pitch = opts.pitch ?? 0;
  // Nose-up pushes the nose (top of the sprite) up a touch; nose-down tucks it in.
  const ny = -22 - pitch * 18;

  drawProp(ctx, ny, t, opts.idle);
  drawTail(ctx, paint);
  drawWings(ctx, paint, t);
  drawFuselage(ctx, paint, ny);
  if (opts.boosting) drawFlames(ctx, ny, t);
  drawPilot(ctx, paint, t, opts);
  ctx.restore();
}

function drawProp(ctx, ny, t, idle) {
  // The disc: a soft translucent circle with two smeared blade arcs turning fast.
  const spin = idle ? t * 7 : t * 38;
  ctx.save();
  ctx.translate(0, ny);
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 36);
  g.addColorStop(0, 'rgba(245,240,230,0.30)');
  g.addColorStop(0.75, 'rgba(245,240,230,0.13)');
  g.addColorStop(1, 'rgba(245,240,230,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  for (let b = 0; b < 2; b += 1) {
    const a0 = spin + b * Math.PI;
    ctx.strokeStyle = 'rgba(30,28,34,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 24, a0, a0 + 0.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,184,75,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 33, a0, a0 + 0.4);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245,240,230,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTail(ctx, paint) {
  // Horizontal stabiliser.
  ctx.fillStyle = paint.wing;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-7, 27);
  ctx.lineTo(-40, 23);
  ctx.lineTo(-40, 31);
  ctx.lineTo(-7, 36);
  ctx.lineTo(7, 36);
  ctx.lineTo(40, 31);
  ctx.lineTo(40, 23);
  ctx.lineTo(7, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = paint.trim;
  ctx.fillRect(-40, 23, 6, 8);
  ctx.fillRect(34, 23, 6, 8);
  // Vertical fin rising from the tail.
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  ctx.moveTo(-3.5, 34);
  ctx.lineTo(3.5, 34);
  ctx.lineTo(2, 6);
  ctx.lineTo(-1.5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = paint.trim;
  ctx.beginPath();
  ctx.moveTo(-1.5, 3);
  ctx.lineTo(2, 6);
  ctx.lineTo(2.4, 12);
  ctx.lineTo(-2.2, 10);
  ctx.closePath();
  ctx.fill();
}

function drawWings(ctx, paint, t) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Wing top surface: root at the fuselage, a gentle dihedral up to the tip.
    const g = ctx.createLinearGradient(0, -22, 0, 4);
    g.addColorStop(0, paint.wing);
    g.addColorStop(1, shade(paint.wing, -0.35));
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(12, -16);
    ctx.lineTo(97, -25);
    ctx.quadraticCurveTo(103, -20, 99, -13);
    ctx.lineTo(13, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold leading edge.
    ctx.strokeStyle = paint.trim;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(13, -15);
    ctx.lineTo(96, -24);
    ctx.stroke();
    // Aileron line and a stripe band near the tip.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(55, -4.5);
    ctx.lineTo(95, -12);
    ctx.stroke();
    ctx.fillStyle = paint.stripe;
    ctx.beginPath();
    ctx.moveTo(80, -23);
    ctx.lineTo(86, -23.6);
    ctx.lineTo(87, -10.5);
    ctx.lineTo(81, -9.3);
    ctx.closePath();
    ctx.fill();
    // Roundel: gold ring around a dark core with a cream dot.
    ctx.fillStyle = paint.trim;
    ctx.beginPath();
    ctx.ellipse(52, -11.5, 8, 5.6, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16151A';
    ctx.beginPath();
    ctx.ellipse(52, -11.5, 5, 3.4, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.ellipse(52, -11.5, 1.8, 1.3, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Navigation light: red to port (left), green to starboard, blinking softly.
    const on = 0.55 + 0.45 * Math.sin(t * 6 + side);
    ctx.fillStyle = side < 0 ? `rgba(255,70,70,${on})` : `rgba(90,255,150,${on})`;
    ctx.beginPath();
    ctx.arc(99, -19, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFuselage(ctx, paint, ny) {
  // Teardrop from the cowling forward to the narrow tail nearest the camera.
  const g = ctx.createLinearGradient(-16, 0, 16, 0);
  g.addColorStop(0, shade(paint.body, 0.25));
  g.addColorStop(0.45, paint.body);
  g.addColorStop(1, shade(paint.body, -0.45));
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, ny - 13);
  ctx.bezierCurveTo(19, ny - 12, 17, -2, 12, 10);
  ctx.bezierCurveTo(8, 22, 5, 34, 0, 38);
  ctx.bezierCurveTo(-5, 34, -8, 22, -12, 10);
  ctx.bezierCurveTo(-17, -2, -19, ny - 12, 0, ny - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Centre stripe running back along the spine.
  ctx.strokeStyle = paint.stripe;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 34);
  ctx.stroke();
  // Gold cowling ring around the nose and hub spinner.
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, ny - 2, 13, 9, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(0, ny - 9, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlames(ctx, ny, t) {
  for (const side of [-1, 1]) {
    const len = 16 + Math.sin(t * 50 + side) * 4;
    const g = ctx.createLinearGradient(0, ny + 6, 0, ny + 6 + len);
    g.addColorStop(0, 'rgba(255,245,200,0.95)');
    g.addColorStop(0.4, 'rgba(255,170,60,0.85)');
    g.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 12, ny + 4);
    ctx.lineTo(side * 16.5, ny + 6);
    ctx.lineTo(side * 15, ny + 6 + len);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPilot(ctx, paint, t, opts) {
  const hx = 0;
  const hy = -10;
  // Windscreen behind the head.
  ctx.fillStyle = 'rgba(200,235,245,0.35)';
  ctx.strokeStyle = 'rgba(245,240,230,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, hy - 7);
  ctx.quadraticCurveTo(0, hy - 18, 10, hy - 7);
  ctx.lineTo(8, hy - 3);
  ctx.lineTo(-8, hy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Scarf: two ribbons trailing back toward the camera, rippling.
  const flutter = opts.idle ? 0.35 : 1;
  for (const [off, w, ph] of [[2.5, 4.2, 0], [-1.5, 3.2, 1.3]]) {
    ctx.fillStyle = paint.scarf;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 0.8;
    const pts = [];
    for (let i = 0; i <= 7; i += 1) {
      const yy = hy + 5 + i * 5.2;
      const xx = off + i * 2.6 + Math.sin(t * 13 * flutter - i * 0.9 + ph) * i * 0.75 * flutter;
      pts.push([xx, yy]);
    }
    ctx.beginPath();
    pts.forEach(([xx, yy], i) => {
      const half = w * (1 - i / 9);
      if (i === 0) ctx.moveTo(xx - half, yy);
      else ctx.lineTo(xx - half, yy);
    });
    for (let i = pts.length - 1; i >= 0; i -= 1) ctx.lineTo(pts[i][0] + w * (1 - i / 9), pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Collar of the scarf around the neck.
  ctx.fillStyle = paint.scarf;
  ctx.beginPath();
  ctx.ellipse(hx, hy + 5, 8.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Beak tip peeking over the head, then the head itself: black crown, white cheek edges.
  ctx.fillStyle = '#F2A33A';
  ctx.beginPath();
  ctx.moveTo(-2.4, hy - 7);
  ctx.lineTo(2.4, hy - 7);
  ctx.lineTo(0, hy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 9.6, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#101014';
  ctx.beginPath();
  ctx.ellipse(hx, hy - 0.6, 8.2, 8.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Leather flying cap seam and goggles strap.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, hy - 8.5);
  ctx.lineTo(0, hy + 7);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 2.5, 8.9, 2.4, 0, 0, Math.PI);
  ctx.stroke();
  // Goggle lenses poking out each side with a glint.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#C8962E';
    ctx.beginPath();
    ctx.arc(side * 8.6, hy - 3.4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7FD6E0';
    ctx.beginPath();
    ctx.arc(side * 9.1, hy - 3.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(side * 9.6, hy - 4.4, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
export function shade(hex, amt) {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}
