/* The colours of heat (α1.2). His words, 1 Jan 2027: "I wanted the whole spectrum, though. You know, the heat doesn't have to be
   orange only", and "make it have colors". Heat runs along a way of nine colours, from cold to white:
     - all: the whole spectrum, like a heat camera: black, deep blue, violet, magenta, red, orange, yellow, white
     - a colour: black, its own dark, the colour, pale, white
     - ember: black, red, orange, yellow, white: the only one the heat pen had in α1.0
   Every line says which one it is. A line from before α1.2 says nothing, and is laid by the very same light as then (js/heat.js):
   that one only ever adds, and over the spectrum it would have turned green

   Contents: 1. which heat is in his hand  2. the way of a heat  3. a heat drawn small, for the menus */

import { DB } from './db.js';

const H = DB.heat, parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- 1. which ---------- */

/* what a heat is called: 'all', 'ember' or a colour. settings: the heat pen's own */
export const heatOf = settings => (settings && settings.of) || 'all';

/* a heat there is: anything else in a kept piece is damage */
export const isHeat = v => v === 'all' || v === 'ember' || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v));

/* a colour with next to no light in it */
export const dark = of => of[0] === '#' && Math.max(...parts(of)) < 0.06;

/* the colour the chamber is lit in, and the one a line says it has, for whoever asks for just one */
export const inkOfHeat = of => ({ all: H.all.ink, ember: H.ember }[of] || of);

/* ---------- 2. the way ---------- */

/* one of the screen's three lights, rising from one place on the way to another (the shader's smoothstep) */
function rise([from, to], h) {
  const t = Math.min(1, Math.max(0, (h - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/* a picked colour at its full strength: heat begins in the dark by itself, so a dark pick gives its hue, not a dim heat */
function strong(c) {
  const top = Math.max(...c);
  return top < 0.02 ? [0.75, 0.75, 0.75] : c.map(v => v * Math.max(1, 0.86 / top));
}

/* any colour's way: the dark of it is deeper than it is itself, as embers are, and its white heat keeps a breath of it */
function wayOfColour(c) {
  const black = [0, 0, 0], top = Math.max(...c), hot = mix([1.3, 1.3, 1.3], c, 0.12);
  if (top - Math.min(...c) < 0.1) return Array.from({ length: 9 }, (_, i) => [1, 1, 1].map(v => v * 1.28 * (i / 8) ** 1.4));
  const deep = c.map(v => top * (v / top) ** 2.1);
  const dark = [0.2, 0.52].map(t => mix(black, deep, t)), pale = [0.12, 0.34, 0.66].map(t => mix(c, hot, t));
  return [black, ...dark, mix(mix(black, deep, 0.9), c, 0.25), c, ...pale, hot];
}

/* the nine colours of a heat, 0 to 1 and a little past it at the hot end, so white heat outshines the rest */
const made = new Map();
export function wayOf(of) {
  if (made.has(of)) return made.get(of);
  let way;
  if (of === 'all') way = H.all.way.map(parts);
  else if (of === 'ember') {
    way = Array.from({ length: 9 }, (_, i) => [H.climb.red, H.climb.green, H.climb.blue].map((r, k) => H.top[k] * rise(r, i / 8)));
  } else way = wayOfColour(strong(parts(of)));
  if (of === 'all') way = way.map((c, i) => c.map((v, k) => v * (1 + (H.top[k] - 1) * Math.max(0, (i - 5) / 3))));
  if (made.size > 200) made.clear();          /* a circle slid round makes a new one each time */
  made.set(of, way);
  return way;
}

/* how hot a way is, as a colour for the screen: h from 0 to 1 */
export function shade(of, h) {
  const way = wayOf(of), at = Math.min(7.999, Math.max(0, h * 8)), i = Math.floor(at);
  return '#' + mix(way[i], way[i + 1], at - i).map(v => Math.round(Math.min(0.94, v) * 255).toString(16).padStart(2, '0')).join('');
}

/* ---------- 3. small ---------- */

/* from the outside in, for the pen's sign: three warmths */
export const signOf = of => (of === 'ember' ? H.mark : of === 'all' ? H.all.mark : [shade(of, 0.34), shade(of, 0.58), shade(of, 0.9)]);

/* the hues a heat lights with, for the key colour that has to stay clear of them */
export const huesOf = of => (of === 'all' ? [H.all.way[2], H.all.way[3], H.all.way[4], H.all.way[5], H.all.way[7]] : of === 'ember' ? [H.ember, H.mark[0]] : [of]);
