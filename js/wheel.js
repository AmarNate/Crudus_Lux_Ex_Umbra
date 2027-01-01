/* The colour circle (α0.7). His words, 30 Dec 2026: "how can i make red more red", "make it even a circle if you can", "i don't
   know codes and don't wanna always interrupt the flow". It opens with the colours, over the dots: the Core's light, split.

   Contents
   1. a colour as three things he can slide: its place on the circle, how vivid, how light
   2. where the circle stands, for every size of screen
   3. the circle drawn plain, for a screen without the chamber's light (js/chamber-glsl.js draws it otherwise) */

import { DB } from './db.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 1. a colour as three things ---------- */

/* '#rrggbb' as { h, s, v }, each from 0 to 1; a grey has no place on the circle, so it keeps the one it had (was) */
export function partsOf(hex, was) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(r, g, b), d = top - Math.min(r, g, b);
  if (!d) return { h: was ? was.h : 0, s: 0, v: top };
  const h = top === r ? (g - b) / d : top === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return { h: ((h / 6) % 1 + 1) % 1, s: d / top, v: top };
}

/* and back again */
export function hexOf({ h, s, v }) {
  const part = n => {
    const k = (n + h * 6) % 6;
    return v * (1 - s * clamp(Math.min(k, 4 - k), 0, 1));
  };
  return '#' + [part(5), part(3), part(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

/* the place on the circle under a point: red at the very top, then on the way a clock goes */
export function placeAt(seat, x, y) {
  return (Math.atan2(x - seat.x, seat.y - y) / TAU + 1) % 1;
}

/* the point on the circle where a colour stands */
export function pointOf(seat, h) {
  return { x: seat.x + seat.r * Math.sin(h * TAU), y: seat.y - seat.r * Math.cos(h * TAU) };
}

/* ---------- 2. where it stands ---------- */

/* over the dots, close to the hand: arcTop is the highest dot, right its outermost one. Sideways the circle stands left of
   the dots and its two slides right of them */
export function seatOf(ui, arcTop, right) {
  const W = DB.wheel, hint = arcTop - W.hint, reach = W.touch / 2;
  if (ui.land) {
    const left = 2 * ui.core.x - right, x0 = ui.sl + 8, x1 = left - W.dot, top = ui.vt + W.top, low = ui.vb - 16;
    const r = Math.min(W.r, (x1 - x0) / 2 - reach, (low - top) / 2 - reach), y = top + reach + r;
    const from = right + W.dot, mid = (from + ui.vw - ui.sr - 8) / 2;
    return { x: (x0 + x1) / 2, y, r, hint, slides: [mid - 36, mid + 36], head: top + 26, foot: Math.max(top + 120, y + r - 6) };
  }
  const low = hint - W.air, top = ui.vt + W.top;
  const r = Math.min(W.r, (low - top) / 2 - reach, ui.vw / 2 - W.side - W.touch - reach + 8), y = low - reach - r;
  return { x: ui.core.x, y, r, hint, slides: [W.side + 22, ui.vw - W.side - 22], head: y - r + 6, foot: y + r - 6 };
}

/* ---------- 3. drawn plain ---------- */

const pure = h => hexOf({ h, s: 1, v: 1 });

/* the circle in short pieces, the two slides in steps, the knob and the drop */
export function drawPlain(el, to, seat, m, soft) {
  const n = 72, step = 1 / n;
  for (let i = 0; i < n; i++) {
    const a = pointOf(seat, i * step), b = pointOf(seat, (i + 1.15) * step);
    el('path', { d: `M${a.x} ${a.y} A${seat.r} ${seat.r} 0 0 1 ${b.x} ${b.y}`, stroke: soft(pure((i + 0.5) * step)), 'stroke-width': DB.wheel.tube * 2, fill: 'none' }, to);
  }
  const at = pointOf(seat, m.h), long = (seat.foot - seat.head) / 12;
  if (seat.aim !== false) el('circle', { cx: at.x, cy: at.y, r: DB.wheel.knob, fill: soft(pure(m.h)), stroke: '#000', 'stroke-width': 3 }, to);
  el('circle', { cx: seat.x, cy: seat.y, r: seat.r * DB.wheel.drop, fill: soft(hexOf(m)), stroke: DB.lamp.dim, 'stroke-width': 1 }, to);
  if (seat.rods === false) return;             /* heat has no rods (α1.2) */
  seat.slides.forEach((x, side) => {
    for (let i = 0; i < 12; i++) {
      const u = (i + 0.5) / 12, c = side ? { h: m.h, s: m.s, v: u } : { h: m.h, s: u, v: Math.max(0.3, m.v) };
      el('rect', { x: x - 5, y: seat.foot - long * (i + 1), width: 10, height: long + 0.5, fill: soft(hexOf(c)) }, to);
    }
    const y = seat.foot - (seat.foot - seat.head) * (side ? m.v : m.s);
    el('circle', { cx: x, cy: y, r: 9, fill: soft(hexOf(m)), stroke: DB.lamp.catch, 'stroke-width': 1.6 }, to);
  });
}
