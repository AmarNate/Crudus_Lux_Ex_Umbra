/* Grades steady (js/pen.js) against lines whose true course is known (α0.8): hills, slopes, brackets, rounds, corners and teeth,
   with the wobble of his own slow recorded lines (pen_proof_2026-12-19.json) laid on them. Used by tools/pen_check.py. */

const TAU = Math.PI * 2;
const polyline = (...P) => u => {
  const long = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1]));
  let r = u * long.reduce((a, b) => a + b, 0), k = 0;
  while (k < long.length - 1 && r > long[k]) r -= long[k++];
  const f = Math.min(1, r / long[k]);
  return [P[k][0] + (P[k + 1][0] - P[k][0]) * f, P[k][1] + (P[k + 1][1] - P[k][1]) * f];
};
const slope = (deg, long) => polyline([0, 0], [long * Math.cos(deg * TAU / 360), -long * Math.sin(deg * TAU / 360)]);
const arc = (r, a, b) => u => [r * Math.cos(a + (b - a) * u), r * Math.sin(a + (b - a) * u)];

export const SHAPES = {
  'slope 20': slope(20, 120), 'slope 45': slope(45, 120), 'slope 70': slope(70, 120),
  hill: u => [140 * u, -32 * Math.sin(Math.PI * u)], ')': arc(70, -0.9, 0.9), '(': arc(70, 2.24, 4.04),
  'steep hill': u => [80 * u, -60 * Math.sin(Math.PI * u)], S: u => [100 * u, -22 * Math.sin(TAU * u)],
  round: arc(30, 0, TAU), 'small round': arc(14, 0, TAU), corner: polyline([0, 60], [50, 0], [100, 60]),
  'small waves': u => [100 * u, -4 * Math.sin(TAU * u * 5)], 'little m': u => [84 * u, -10 * Math.abs(Math.sin(Math.PI * u * 6))],
  bump: u => [116 * u, u > 0.4 && u < 0.6 ? -4 * (1 - Math.cos(TAU * (u - 0.4) / 0.2)) : 0], curl: arc(6, 0, TAU),
  teeth: polyline([0, 24], [10, 0], [20, 24], [30, 0], [40, 24], [50, 0], [60, 24])
};

const length = f => {
  let s = 0, p = f(0);
  for (let i = 1; i <= 400; i++) {
    const q = f(i / 400);
    s += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  return s;
};

/* a line read every point along its length */
function evenly(p) {
  const out = [];
  let need = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    let at = need;
    for (; at < d; at += 1) out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * at / d, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * at / d]);
    need = at - d;
  }
  return out;
}

/* its gentle course: a parabola fitted over h points each way */
function course(q, h) {
  const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  return q.map((_, i) => {
    const S = [0, 0, 0, 0, 0], V = [[0, 0, 0], [0, 0, 0]];
    for (let j = Math.max(0, i - h); j <= Math.min(q.length - 1, i + h); j++) {
      const u = (j - i) / h, w = (1 - Math.abs(u) ** 3) ** 3 + 1e-3;
      for (let d = 0; d < 5; d++) S[d] += w * u ** d;
      for (let d = 0; d < 3; d++) V.forEach((v, k) => (v[d] += w * u ** d * q[j][k]));
    }
    const all = det([S[0], S[1], S[2], S[1], S[2], S[3], S[2], S[3], S[4]]);
    return V.map(v => det([v[0], S[1], S[2], v[1], S[2], S[3], v[2], S[3], S[4]]) / all);
  });
}

/* what stood between his two slow slants and their course */
export function wobbles(proof) {
  return [0, 2].map(k => {
    const q = evenly(proof.lines[k].raw.slice(2).map(p => [p[0] / 10, p[1] / 10])), c = course(q, 60);
    return q.map((p, i) => [p[0] - c[i][0], p[1] - c[i][1]]);
  });
}

/* a shape drawn at a slow hand's speed through that wobble, from several places of it, mirrored and turned */
function drawn(f, wobble) {
  const long = length(f), n = Math.ceil(long / 115 * 200), out = [];
  const ways = [[1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1]];
  wobble.forEach(w => ways.forEach((m, b) => {
    for (let o = 20 + b * 13; o + long < w.length - 20 && o < 220; o += 90) {
      out.push(Array.from({ length: n + 1 }, (_, i) => {
        const [x, y] = f(i / n), e = w[Math.min(w.length - 1, Math.round(o + long * i / n))];
        return [x + m[0] * e[0] + m[1] * e[1], y + m[2] * e[0] + m[3] * e[1], i * 5];
      }));
    }
  }));
  return out;
}

function off(p, T) {
  let best = 1e9;
  for (let i = 1; i < T.length; i++) {
    const a = T[i - 1], dx = T[i][0] - a[0], dy = T[i][1] - a[1];
    const f = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - dx * f, p[1] - a[1] - dy * f));
  }
  return best;
}

/* for each shape: how far the laid line is from the true one, in screen points (rms), for a way of laying it */
export function grade(lay, proof) {
  const wobble = wobbles(proof), out = {};
  for (const [name, f] of Object.entries(SHAPES)) {
    const T = Array.from({ length: 201 }, (_, i) => f(i / 200));
    let e = 0, n = 0;
    for (const p of drawn(f, wobble)) {
      lay(p).forEach((q, i) => {
        if (i % 3) return;
        e += off(q, T) ** 2;
        n++;
      });
    }
    out[name] = Math.sqrt(e / n);
  }
  return out;
}

/* one line through steady: as it stands under the pen, and as it lies after the lift */
export function laid(Steady, value, points, scale = 1) {
  const k = new Steady(value, scale), under = [];
  for (const p of points) under.push(...k.push(p[0] * scale, p[1] * scale, p[2]));
  under.push(...k.flush());
  const back = q => [q[0] / scale, q[1] / scale, q[2]];
  return { under: under.map(back), after: k.whole().map(back) };
}
