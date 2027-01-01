/* The swash (α0.6): what the pen in hand lays, laid by the pen itself. This only says which strokes; the drawing engine makes
   them (Renderer.sample), so what shows over the strings is the real light and not a drawing of it.
   The dark tools and the blend brush need something to work on, so they get a band of colour to cross. */

import { DB, FEEL } from './db.js';
import { isFlat, tipOf } from './shapes.js';
import { FEEL_HEAT } from './heat.js';
import { heatOf } from './hues.js';

/* a stroke as the piece keeps it, with this pen's settings */
function op(tool, s, color, more) {
  const out = {
    k: 'stroke', tool, color, size: s.size, softness: tool === 'mesh' ? 0 : s.softness || 0, opacity: s.opacity, taper: 0, seed: 0.37, w: null, catch: 0
  };
  return Object.assign(out, more);
}

/* one easy swing of the hand from left to right, inside the margins the line's own width asks for */
function swing(w, h, side, edge) {
  const pts = [], x0 = side, x1 = w - side, high = Math.max(0, Math.min(h * 0.3, h / 2 - edge * 0.8));
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    pts.push(x0 + (x1 - x0) * t, h / 2 + high * Math.sin(t * Math.PI * 1.9 + 0.5) * (1 - 0.35 * t));
  }
  return pts;
}

/* the hand slows down as it goes and rests at the end: the whole climb in one line, from cold to white (α1.0) */
function warmed(line) {
  const n = line.pts.length / 2;
  line.dt = Array.from({ length: n }, (_, i) => (i ? Math.round(2 + 60 * (i / n) ** 2) : 0));
  for (let k = 0; k < 3; k++) {
    line.pts.push(...line.pts.slice(-2));
    line.dt.push(FEEL_HEAT.gap);
  }
  return line;
}

/* the tail as a flick of the hand would thin it */
function tail(pts, taper) {
  const n = pts.length / 2, L = taper * FEEL.taperLen * 2, w = new Array(n).fill(1);
  if (!L) return null;
  let back = 0;
  for (let i = n - 1; i >= 0 && back < L; i--) {
    w[i] = 0.12 + 0.88 * (back / L);
    if (i) back += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
  }
  return w;
}

/* a band across the middle for the tools that need light under them */
function ground(w, h, color, from, to) {
  const s = { size: Math.log(h * 0.24 / DB.sizeRange[0]) / Math.log(DB.sizeRange[1] / DB.sizeRange[0]), opacity: 0.8, softness: 0 };
  s.size = Math.min(1, s.size);
  return op('pencil', s, color, { pts: [w * from, h / 2, w * to, h / 2] });
}

export function preview(tool, s, color, w, h, app) {
  const tip = tipOf(tool, s), size = app.r.radius({ size: s.size }), more = {};
  if (tool === 'heat') more.heat = heatOf(s);
  if (tool === 'glow' && s.core) more.core = s.core;
  if (tip) {
    more.tip = tip;
    more.turn = DB.shape.turn[tip];
    if (isFlat(tip)) more.rim = s.rim === undefined ? FEEL.defaults[tool].rim : s.rim;
    const rad = Math.min(size, h * 0.42), at = (x, y, k) => op(tool, s, color, Object.assign({ pts: [x, y], rad: rad * k }, more));
    const bed = seen(tool, s, color, w, h);
    if (!isFlat(tip)) return [...bed, at(w / 2, h / 2, 1)];
    /* flat light is laid over itself, so three of them show how it adds up */
    const step = Math.min(rad * 1.25, w * 0.3);
    return [...bed, at(w / 2 - step, h / 2 + rad * 0.16, 0.8), at(w / 2 + step, h / 2 - rad * 0.2, 0.62), at(w / 2, h / 2, 1)];
  }
  /* the glow's own reach is kept free at both ends, so a big pen isn't cut off there */
  const reach = app.r.pad({ tool, size: s.size, softness: s.softness || 0 }, size);
  if (tool === 'heat') return [warmed(op(tool, s, color, { ...more, pts: swing(w, h, Math.min(size + 14 + reach * 0.5, w * 0.24), Math.min(size + 14, h * 0.44)) }))];
  const pts = swing(w, h, Math.min(size + 14 + reach * 0.7, w * 0.22), Math.min(size + 14, h * 0.44));
  const line = op(tool, s, color, Object.assign({ pts, w: tail(pts, s.taper || 0) }, more));
  if (tool === 'pencil' || tool === 'glow') return [...seen(tool, s, color, w, h), line];
  const under = color === '#000000' ? DB.lamp.catch : color;
  if (tool === 'blend') {
    line.color = '#000000';
    line.wet = 1;
    line.pts = [w * 0.5, h * 0.12, w * 0.5, h * 0.88];
    const other = DB.lamp.catch === under ? DB.lamp.dim : DB.lamp.catch;
    return [flush(ground(w, h, under, 0.24, 0.5), 0, w, h), flush(ground(w, h, other, 0.5, 0.76), 1, w, h), line];
  }
  if (tool === 'mesh') {
    app.weave(line);
    return [ground(w, h, mixDown(under), 0.2, 0.8), line];
  }
  line.color = '#000000';
  return [ground(w, h, under, 0.2, 0.8), line];
}

/* black matter shows only against something: the black pencil gets a band of teal under it */
function seen(tool, s, color, w, h) {
  return tool === 'pencil' && color === '#000000' ? [ground(w, h, DB.lamp.dim, 0.2, 0.8)] : [];
}

/* two bands that meet flush in the middle, so the melt between them shows: each is a hexagon's worth of flat colour */
function flush(o, right, w, h) {
  const n = 7, pts = [], r = h * 0.24;
  for (let i = 0; i < n; i++) pts.push(w / 2 + (right ? 1 : -1) * (r + (w * 0.22 * i) / n), h / 2);
  return Object.assign(o, { pts });
}

/* a step darker, so a web in the same colour still shows on it */
function mixDown(c) {
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.42).toString(16).padStart(2, '0')).join('');
}
