/* Pen mode: what a pen on the glass needs that a finger does not (α0.2, from the pen proof of 19 Dec 2026).
   Contents:
   1. the palm: which contacts may draw
   2. steady: calms the line, keeps its hills and its corners */

import { DB } from './db.js';

/* ---------- 1. the palm ---------- */

/* a contact this big is a hand resting, never a pen tip or a finger (the phone reports sizes in steps; see DB.pen.palmR) */
export function isPalm(e) {
  const r = (e.width || 0) / 2;
  return r > DB.pen.palmR;
}

/* ---------- 2. steady ---------- */

/* The glass feels touch on a grid of lines and pulls a thin pen tip toward them, so a slow slant comes in as a wave (his words,
   30 Dec 2026: "i can't even draw a 2cm line without a wave … i have troubles doing hills/slopes )(").

   What it does (rebuilt in α0.8): for every point it looks at stretches of the line round it, long ones and short ones, some
   reaching back, some ahead. Through each it lays a straight line, or a gentle curve where the line really bends, and listens
   to the longest ones the line stays close to. So a hill stays as high as he drew it (an average, as before, cuts every hill
   lower), a wave is on no gentle curve and goes, and no stretch reaches across a corner, so the corner stays. Small round
   strokes turn far more sharply than the glass's waves, and are left as he drew them. To see a little of the line ahead, it
   trails the tip by the furthest `fore` while moving (and the gap to the next touch, which grows with speed); on a pause or
   the lift the rest lands at once, ending exactly at the tip. After the lift the whole line is known, and it settles once
   more, by a hair. */
export class Steady {
  /* value: the steady string, 0..1; scale: story pixels per screen point at this moment */
  constructor(value, scale) {
    const P = DB.pen.steady;
    this.scale = scale;
    this.value = value;                                /* zero: steady does nothing at all */
    this.wave = value * P.wave * scale;                /* how far the line may stray from a curve through it */
    this.fore = P.fore.map(v => v * Math.min(1, value * 2) * scale);
    this.back = P.back.map(v => v * scale);
    this.ahead = this.fore[this.fore.length - 1];      /* how far past a point the line must reach before it is laid */
    this.slow = P.slow * scale / 1000;                 /* story pixels per millisecond */
    this.fast = P.fast * scale / 1000;
    this.turn = P.turn * Math.PI / 180;                /* a corner turns at least this much */
    this.corners = new Map();
    this.crests = new Map();
    this.x = [];
    this.y = [];
    this.t = [];
    this.s = [];                                        /* arc length along the raw line, in story pixels */
    this.next = 0;                                     /* the next point waiting to be settled */
    this.first = null;                                  /* how far the exact start stands from the calmed line */
    this.from = 0;                                       /* where that start is: the line's own, or where the pen last paused */
    this.most = value * P.settle * scale;
    this.laid = [];                                     /* every point as it was laid, with its place on the raw line */
    this.even = null;                                   /* the whole line read at even steps, once it is known */
  }

  /* true when steady does nothing at all: every point goes straight through, untouched */
  get off() { return this.value <= 0; }

  /* a new raw point; returns the points that are now settled, in order, as [x, y, t] */
  push(x, y, t) {
    const n = this.x.length;
    const s = n ? this.s[n - 1] + Math.hypot(x - this.x[n - 1], y - this.y[n - 1]) : 0;
    this.x.push(x);
    this.y.push(y);
    this.t.push(t);
    this.s.push(s);
    const out = [];
    if (!n) {
      out.push([x, y, t]);                              /* the start lands at once, exact */
      this.next = 1;
    }
    while (this.next < this.x.length && s - this.s[this.next] >= this.ahead) out.push(this.settle(this.next++));
    this.laid.push(...out);
    return out;
  }

  /* the lift, or a pause: every point still waiting, the last one exactly where the tip was */
  flush() {
    const out = [];
    while (this.next < this.x.length) out.push(this.settle(this.next++));
    this.from = this.s[this.s.length - 1];              /* should the pen go on, the line leaves this spot as it left its start */
    this.first = null;
    const n = this.x.length - 1;
    if (out.length) this.landAt(out, this.x[n], this.y[n]);
    this.laid.push(...out);
    return out;
  }

  /* after the lift: every point once more, now that the line is known on both sides of it, and none moved further than `settle` */
  whole() {
    const P = DB.pen.steady, n = this.x.length, wide = P.wide.map(v => v * this.scale), end = this.s[n - 1];
    const long = end / this.scale;
    /* past a certain length the stops would stand too far apart to follow a wave: such a line stays as it lies */
    if (this.off || n < 4 || long < P.least || long / P.stops > P.apart) return this.laid;
    this.back = this.fore = wide;
    this.ahead = wide[wide.length - 1];
    this.first = null;
    this.readEvenly();
    /* worked out at even steps and read between them, so a long line costs no more than its length */
    const step = Math.max(P.every * this.scale, end / P.stops), stops = [];
    for (let s = 0; s < end + step; s += step) stops.push(this.moved(Math.min(s, end)));
    const out = this.laid.map((q, i) => {
      if (!i || i === n - 1) return q;
      const s = this.s[i] / step, a = Math.floor(s), f = s - a, u = stops[a], v = stops[Math.min(a + 1, stops.length - 1)];
      const dx = this.x[i] + u[0] + (v[0] - u[0]) * f - q[0], dy = this.y[i] + u[1] + (v[1] - u[1]) * f - q[1];
      const d = Math.hypot(dx, dy), k = d > this.most ? this.most / d : 1;
      return [q[0] + dx * k, q[1] + dy * k, q[2]];
    });
    return out;
  }

  /* how far the line is moved from the raw one at arc length s; nothing at its two ends */
  moved(s) {
    const S = this.s, end = S[S.length - 1], reach = DB.pen.steady.ends * this.scale, raw = this.at(s), at = this.calm(s);
    if (!at) return [0, 0];
    const part = [0, end].map(c => {
      const q = this.at(c), p = this.calm(c) || q, k = clamp01(1 - Math.abs(s - c) / reach) ** 2;
      return [(q[0] - p[0]) * k, (q[1] - p[1]) * k];
    });
    const slow = this.slowness(s) * this.loose(s);
    return [0, 1].map(d => (at[d] + part[0][d] + part[1][d] - raw[d]) * slow);
  }

  /* the raw line at steps of half a point, for reading it quickly */
  readEvenly() {
    const end = this.s[this.s.length - 1], step = Math.max(this.scale / 2, end / 6000), even = [];
    for (let s = 0; s <= end + step; s += step) even.push(this.at(Math.min(s, end)));
    this.even = { step, at: even };
  }

  /* the last stretch leans over to the tip, so the line ends there without a step */
  landAt(out, x, y) {
    const end = out[out.length - 1], dx = x - end[0], dy = y - end[1], reach = DB.pen.steady.ends * this.scale;
    let left = 0;
    for (let i = out.length - 1; i >= 0 && left < reach; i--) {
      const q = out[i], k = (1 - left / reach) ** 2;
      if (i) left += Math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1]);
      q[0] += dx * k;
      q[1] += dy * k;
    }
  }

  /* one point, calmed */
  settle(i) {
    const S = this.s, raw = [this.x[i], this.y[i], this.t[i]];
    if (this.off || !i) return raw;
    const at = this.calm(S[i]);
    if (!at) return raw;
    const gone = S[i] - this.from, reach = DB.pen.steady.ends * this.scale;
    if (!this.first) this.first = [raw[0] - at[0], raw[1] - at[1]];
    const k = clamp01(1 - gone / reach) ** 2;           /* the line leaves its exact start without a step */
    const x = at[0] + this.first[0] * k, y = at[1] + this.first[1] * k, slow = this.slowness(S[i]) * this.loose(S[i]);
    return [raw[0] + (x - raw[0]) * slow, raw[1] + (y - raw[1]) * slow, raw[2]];
  }

  /* 1 for a slow pen, 0 for a flick: fast lines barely wave and are let through */
  slowness(s) {
    const h = this.ahead, a = Math.max(this.s[0], s - h), b = Math.min(this.s[this.s.length - 1], s + h);
    const speed = (b - a) / Math.max(this.timeAt(b) - this.timeAt(a), 1);
    return clamp01((this.fast - speed) / (this.fast - this.slow));
  }

  /* a small round stroke of his (a little "mmm", a bump, a curl) turns sharply at its crest; the glass's waves are long and turn
     gently. Round such a crest the line is left as he drew it: 1 is calmed fully, 0 not at all */
  loose(s) {
    const P = DB.pen.steady, step = this.scale * 1.5, [full, none] = P.round.map(v => v * this.scale), last = this.s[this.s.length - 1];
    let held = 0;
    for (let k = Math.ceil((s - none) / step); k * step < s + none; k++) {
      const c = this.crest(k, step, last);
      if (c > held) held = Math.max(held, c * clamp01((none - Math.abs(k * step - s)) / (none - full)));
    }
    return 1 - held;
  }

  /* 0 to 1: how surely the line turns like a small round stroke at step k; a corner is no such stroke */
  crest(k, step, last) {
    if (this.crests.has(k)) return this.crests.get(k);
    const P = DB.pen.steady, s = k * step, near = P.chords[0] * this.scale;
    const c = soft((this.turned(s, P.crest * this.scale, last) * 180 / Math.PI - P.crests[0]) / (P.crests[1] - P.crests[0]));
    let out = c;
    /* (so near an end that it cannot be read from further off, nothing is sure to be a corner) */
    const sure = P.chords[2] * this.scale, a = Math.max(s - near, this.s[0] + sure), b = Math.min(s + near, last - sure);
    for (let j = Math.ceil(a / step); c && j * step <= b; j++) if (this.sharp(j * step, last)) out = 0;
    if (s + near + P.chords[2] * this.scale <= last) this.crests.set(k, out);
    return out;
  }

  /* where the line really goes at arc length s: every stretch that fits has a say, long ones and ones with s well inside most */
  calm(s) {
    const P = DB.pen.steady, seen = new Set(), [from, end] = this.between(s);
    let w = 0, x = 0, y = 0;
    for (const p of this.back) {
      for (const q of this.fore) {
        const a = Math.max(from, s - p), b = Math.min(end, s + q), long = (b - a) / this.scale, key = Math.round(a * 8) + ',' + Math.round(b * 8);
        if (long < P.least || seen.has(key)) continue;
        seen.add(key);
        const f = this.fit(s, a, b), fits = clamp01((this.wave - f[2]) / (this.wave * 0.35));
        if (!fits) continue;
        const k = fits * f[3] * long ** 4 * (P.middle + Math.min(s - a, b - s) / (b - a));
        w += k;
        x += k * f[0];
        y += k * f[1];
      }
    }
    return w ? this.lean([x / w, y / w], s, from, end) : null;
  }

  /* near a corner the line leans over to the corner itself, so its point stands where he put it */
  lean(p, s, from, end) {
    const S = this.s, reach = DB.pen.steady.corner * this.scale, long = reach * 2;
    const on = [[from, from > S[0]], [end, end < S[S.length - 1] || this.sharp(end, S[S.length - 1]) > 0]];
    for (const [c, corner] of on) {
      const far = Math.abs(s - c);
      if (!corner || far >= reach) continue;
      const a = Math.max(from, Math.min(c, c === from ? c : c - long)), b = Math.min(end, c === from ? c + long : c);
      if (b - a < DB.pen.steady.least * this.scale * 0.5) return null;
      const f = this.fit(c, a, b), q = this.at(c), k = (1 - far / reach) ** 2;
      p[0] += (q[0] - f[0]) * k;
      p[1] += (q[1] - f[1]) * k;
      break;
    }
    return p;
  }

  /* the corners he drew on either side of s, or the line's ends: no stretch reaches across one */
  between(s) {
    const S = this.s, P = DB.pen.steady, step = this.scale * 1.5, last = S[S.length - 1], near = P.chords[0] * this.scale;
    const from = Math.max(S[0], s - this.back[this.back.length - 1] - near), to = Math.min(last, s + this.ahead);
    let a = S[0], b = last, at = null, best = 0, flat = 0;
    /* each corner stands where it is sharpest: past that the turn falls again */
    const found = () => {
      if (at === null) return;
      const l = this.sharp(at - step, last), r = this.sharp(at + step, last), c = step * 0.5 * (r - l) / Math.max(2 * best - l - r, 0.02);
      /* there and back on the same line turns as much for a few steps running: the corner is the middle one */
      const spot = flat ? at + flat / 2 : at + Math.min(step, Math.max(-step, c));
      if (spot <= s) a = spot;
      else if (b === last) b = spot;
      at = null;
      best = 0;
    };
    for (let k = Math.ceil(from / step); k * step <= to; k++) {
      const t = this.sharp(k * step, last);
      if (at !== null && (!t || k * step - at > near)) found();
      if (t > best + 0.01) {
        best = t;
        at = k * step;
        flat = 0;
      } else if (t && t > best - 0.01) flat = k * step - at;
    }
    found();
    return [a, b];
  }

  /* how sharp a corner stands at arc length s (radians), 0 for none: it has to turn as much read from close by as from further
     off. A wave and a small round thing turn little from close by */
  sharp(s, last) {
    const key = Math.round(s * 4), done = s + DB.pen.steady.chords[2] * this.scale <= last;
    if (this.corners.has(key)) return this.corners.get(key);
    const S = this.s, short = DB.pen.steady.chords[0] * this.scale * 0.8;
    let least = Math.min(s - S[0], last - s) < short ? 0 : Math.PI;
    for (const c of DB.pen.steady.chords) {
      if (least && Math.min(c * this.scale, s - S[0], last - s) >= short) least = Math.min(least, this.turned(s, c * this.scale, last));
    }
    const out = least >= this.turn ? least : 0;
    if (done) this.corners.set(key, out);                 /* the line has gone on far enough: this will not change */
    return out;
  }

  /* how much the line turns at arc length s, read over this much of it on either side (radians) */
  turned(s, chord, last) {
    const [x, y] = this.at(s), [bx, by] = this.at(Math.max(this.s[0], s - chord)), [fx, fy] = this.at(Math.min(last, s + chord));
    const d = Math.abs(Math.atan2(fy - y, fx - x) - Math.atan2(y - by, x - bx));
    return d > Math.PI ? 2 * Math.PI - d : d;
  }

  /* the stretch from a to b read as a straight line and as a parabola, the parabola believed as far as it earns it: the point
     it gives at s, and how far the line strays from it at most */
  fit(s, a, b) {
    const n = DB.pen.steady.samples, m = (a + b) / 2, h = (b - a) / 2, P = [], X = [0, 0, 0], Y = [0, 0, 0];
    let u2 = 0, u4 = 0;
    for (let k = 0; k < n; k++) {
      const u = 2 * k / (n - 1) - 1, uu = u * u, q = this.at(m + u * h);
      P.push([u, q[0], q[1]]);
      u2 += uu;
      u4 += uu * uu;
      X[0] += q[0];
      X[1] += q[0] * u;
      X[2] += q[0] * uu;
      Y[0] += q[1];
      Y[1] += q[1] * u;
      Y[2] += q[1] * uu;
    }
    const straight = V => [V[0] / n, V[1] / u2, 0];
    const bent = V => {
      const c = (n * V[2] - u2 * V[0]) / (n * u4 - u2 * u2);
      return [(V[0] - c * u2) / n, V[1] / u2, c];
    };
    const one = strays(P, straight(X), straight(Y)), two = strays(P, bent(X), bent(Y)), u = (s - m) / h;
    /* two hundredths of a point is as well as anything needs to fit */
    const better = one.sum / Math.max(two.sum, n * 0.02 * this.scale * this.scale);
    const k = soft((better - 1) / (DB.pen.steady.bend - 1)), l = 1 - k;
    /* one wave, in samples */
    const wave = DB.pen.steady.length * this.scale / (2 * h) * (n - 1);
    const lean = leans(one.off, wave) * l + leans(two.off, wave) * k;
    return [on(one.x, u) * l + on(two.x, u) * k, on(one.y, u) * l + on(two.y, u) * k, one.far * l + two.far * k, this.trusted(lean)];
  }

  /* a wave crosses its course again and again; a bend the curve missed stays on one side of it. What is left of the straying once
     it is averaged over one wave says how much was missed: 1 when next to nothing, 0 when it is a hill of his */
  trusted(lean) {
    const P = DB.pen.steady;
    return clamp01((P.missed[1] * this.scale - lean) / ((P.missed[1] - P.missed[0]) * this.scale));
  }

  /* the time the tip passed arc length s */
  timeAt(s) {
    const [lo, hi, f] = this.find(s);
    return this.t[lo] + (this.t[hi] - this.t[lo]) * f;
  }

  /* the point on the raw line at arc length s */
  at(s) {
    if (this.even) {
      const u = Math.max(0, s / this.even.step), i = Math.min(Math.floor(u), this.even.at.length - 2), f = Math.min(1, u - i);
      const p = this.even.at[i], q = this.even.at[i + 1];
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    }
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

/* 0 to 1, leaving and arriving gently */
function soft(v) {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
}

/* a curve's value at u */
function on(c, u) {
  return c[0] + c[1] * u + c[2] * u * u;
}

/* how far points stray from the curve x(u), y(u): all together, and the furthest one */
function strays(points, x, y) {
  const off = [];
  let sum = 0, far = 0;
  for (const [u, px, py] of points) {
    const dx = px - on(x, u), dy = py - on(y, u), d = dx * dx + dy * dy;
    sum += d;
    far = Math.max(far, d);
    off.push([dx, dy]);
  }
  return { x, y, sum, off, far: Math.sqrt(far) };
}

/* the most a line leans to one side when it is averaged over `wide` samples */
function leans(off, wide) {
  const w = Math.min(off.length, Math.max(1, Math.round(wide)));
  let x = 0, y = 0, most = 0;
  for (let i = 0; i < off.length; i++) {
    x += off[i][0];
    y += off[i][1];
    if (i >= w) {
      x -= off[i - w][0];
      y -= off[i - w][1];
    }
    if (i >= w - 1) most = Math.max(most, (x * x + y * y) / (w * w));
  }
  return Math.sqrt(most);
}
