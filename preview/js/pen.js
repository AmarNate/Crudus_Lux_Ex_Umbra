/* Pen mode: what a pen on the glass needs that a finger does not (α0.2, from the pen proof of 19 Dec 2026).
   Contents:
   1. the palm: which contacts may draw
   2. steady: calms the touch grid's waves on slow lines, lets fast moves and corners through */

import { DB } from './db.js';

/* ---------- 1. the palm ---------- */

/* a contact this big is a hand resting, never a pen tip or a finger (the phone reports sizes in steps; see DB.pen.palmR) */
export function isPalm(e) {
  const r = (e.width || 0) / 2;
  return r > DB.pen.palmR;
}

/* ---------- 2. steady ---------- */

/* The waves: on a slant, a pen tip snaps from one line of the touch grid to the next, so a slow diagonal comes in
   as a ripple about 37 points long (6 mm on his iPhone 16 Pro, measured 19 Dec 2026). Averaging the line over one
   whole wave cancels it. Steady sets how much of a wave is averaged: 0 = the raw line, 1 = one whole wave.
   Two things stop it: speed (fast lines barely wave and are let through) and turning (a corner is never rounded).
   To know whether a point sits on a corner, steady has to see a little of the line ahead of it, so at high steady
   the line trails the tip by up to one wave while drawing; on lift the rest lands at once, ending exactly at the tip. */
export class Steady {
  /* value: the steady string, 0..1; scale: story pixels per screen point at this moment */
  constructor(value, scale) {
    const P = DB.pen.steady;
    this.half = value * P.reach / 2 * scale;          /* half the averaged stretch, in story pixels */
    this.ahead = P.ahead * this.half;                  /* how far past a point the line must reach before it is laid */
    this.slow = P.slow * scale / 1000;                 /* story pixels per millisecond */
    this.fast = P.fast * scale / 1000;
    this.turnFrom = P.turnFrom * Math.PI / 180;
    this.turnTo = P.turnTo * Math.PI / 180;
    this.x = [];
    this.y = [];
    this.t = [];
    this.s = [];                                        /* arc length along the raw line, in story pixels */
    this.next = 0;                                     /* the next point waiting to be settled */
  }

  /* true when steady does nothing at all: every point goes straight through, untouched */
  get off() { return this.half <= 0; }

  /* a new raw point; returns the points that are now settled, in order, as [x, y, t] */
  push(x, y, t) {
    const n = this.x.length;
    const s = n ? this.s[n - 1] + Math.hypot(x - this.x[n - 1], y - this.y[n - 1]) : 0;
    this.x.push(x);
    this.y.push(y);
    this.t.push(t);
    this.s.push(s);
    const out = [];
    while (this.next < this.x.length && s - this.s[this.next] >= this.ahead) out.push(this.settle(this.next++));
    if (this.next === 0 && this.x.length === 1) out.push(this.settle(this.next++));   /* the start lands at once, exact */
    return out;
  }

  /* the lift: every point still waiting, the last one exactly where the tip was */
  flush() {
    const out = [];
    while (this.next < this.x.length) out.push(this.settle(this.next++));
    return out;
  }

  /* one point, calmed: moved toward the average of its stretch, by how slow and how straight the line is there */
  settle(i) {
    const S = this.s, last = S.length - 1;
    const h = Math.min(this.half, S[i] - S[0], S[last] - S[i]);
    if (h <= 0.01) return [this.x[i], this.y[i], this.t[i]];
    const [ax, ay] = this.average(S[i], h);
    const speed = 2 * h / Math.max(this.timeAt(S[i] + h) - this.timeAt(S[i] - h), 1);
    const slowness = clamp01((this.fast - speed) / (this.fast - this.slow));
    const straight = clamp01((this.turnTo - this.turn(S[i], h)) / (this.turnTo - this.turnFrom));
    const k = slowness * straight;
    return [this.x[i] + (ax - this.x[i]) * k, this.y[i] + (ay - this.y[i]) * k, this.t[i]];
  }

  /* the average of the line over the stretch h either side of arc length s, read at even steps along the line,
     so a stretch where the phone sent many points counts no more than one where it sent few */
  average(s, h) {
    const n = DB.pen.steady.samples, s0 = s - h;
    let sx = 0, sy = 0;
    for (let k = 0; k < n; k++) {
      const [x, y] = this.at(s0 + 2 * h * k / (n - 1));
      sx += x;
      sy += y;
    }
    return [sx / n, sy / n];
  }

  /* the time the tip passed arc length s */
  timeAt(s) {
    const [lo, hi, f] = this.find(s);
    return this.t[lo] + (this.t[hi] - this.t[lo]) * f;
  }

  /* how sharply the line turns at arc length s (radians): read on the raw line over three chords (2h, 1.5h, h) before
     and after it, keeping the sharpest; one chord alone can land on a wave's crest and miss a corner, three cannot */
  turn(s, h) {
    const room = Math.min(s - this.s[0], this.s[this.s.length - 1] - s);
    const [x, y] = this.at(s);
    let most = 0;
    for (const m of DB.pen.steady.chords) {
      const c = Math.min(m * h, room);
      if (c <= 0.01) continue;
      const [bx, by] = this.at(s - c), [fx, fy] = this.at(s + c);
      let d = Math.abs(Math.atan2(fy - y, fx - x) - Math.atan2(y - by, x - bx));
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > most) most = d;
    }
    return most;
  }

  /* the point on the raw line at arc length s */
  at(s) {
    const [lo, hi, f] = this.find(s);
    return [this.x[lo] + (this.x[hi] - this.x[lo]) * f, this.y[lo] + (this.y[hi] - this.y[lo]) * f];
  }

  /* where arc length s falls: the two raw points either side of it, and how far between them (0..1); clamped to the line's ends */
  find(s) {
    const S = this.s, last = S.length - 1;
    if (s <= S[0]) return [0, 0, 0];
    if (s >= S[last]) return [last, last, 0];
    let lo = 0, hi = last;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (S[m] <= s) lo = m;
      else hi = m;
    }
    return [lo, hi, (s - S[lo]) / Math.max(S[hi] - S[lo], 1e-9)];
  }
}

/* a number held between 0 and 1 */
function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}
