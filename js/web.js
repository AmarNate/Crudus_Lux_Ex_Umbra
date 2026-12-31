/* The mesh marker's web. Your finger lays the spine exactly where it went; strands sprout off it as you draw:
   silk spanning the band, strands that reach out and snap onto lines already there (any visible layer,
   and this stroke's own older path), and the odd wild one shooting free. Every strand is stored on the
   stroke when it is made, so undo, redo and reloading draw the very same web. */

import { outline } from './shapes.js';

const CELL = 48;

export function rng(seed) {
  let a = (Math.floor(seed * 4294967296) >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* how thick the strands run for a band of half-width R */
export function weight(R) { return Math.max(0.4, Math.min(5, R / 9)); }
/* the spine your finger lays */
export function spineRadius(R) { return weight(R) * 1.1; }
/* how far a strand can reach to snap */
export function reach(R) { return 2.4 * R + 20; }

/* a grid of points on the lines already there, to snap onto */
export function anchorsFrom(ops, layers, skipIdx) {
  const vis = new Set(layers.filter(l => l.visible && !l.locked).map(l => l.id));   /* a locked layer is seen, never caught (α0.4.1) */
  const grid = new Map();
  ops.forEach((op, i) => {
    if (i === skipIdx || op.k !== 'stroke' || !vis.has(op.layer)) return;
    if (!['pencil', 'glow', 'heat', 'mesh'].includes(op.tool)) return;
    /* a shape is caught by its edge (α0.5); where heat was held there are many points on one spot, and one is enough (α1.0) */
    const p = op.tip && op.rad ? outline(op, CELL / 4) : op.tool === 'heat' ? apart(op.pts) : op.pts;
    const stepPts = Math.max(1, Math.floor(p.length / 2 / 400));
    for (let j = 0; j < p.length; j += 2 * stepPts) add(grid, p[j], p[j + 1]);
    if (op.strands) {
      const s = op.strands, every = 8 * Math.max(1, Math.floor(s.length / 8 / 300));
      for (let j = 0; j < s.length; j += every) {
        add(grid, s[j], s[j + 1]); add(grid, s[j + 4], s[j + 5]);
        add(grid, 0.25 * s[j] + 0.5 * s[j + 2] + 0.25 * s[j + 4], 0.25 * s[j + 1] + 0.5 * s[j + 3] + 0.25 * s[j + 5]);
      }
    }
  });
  return grid;
}

/* the points of a line without the ones that lie where the one before lies */
function apart(pts) {
  return pts.filter((v, i) => i < 2 || pts[i - (i % 2)] !== pts[i - (i % 2) - 2] || pts[i - (i % 2) + 1] !== pts[i - (i % 2) - 1]);
}

function add(grid, x, y) {
  const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  let c = grid.get(k); if (!c) grid.set(k, c = []);
  c.push(x, y);
}

function near(grid, x, y, r) {
  const out = [];
  const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
  const r0 = Math.floor((y - r) / CELL), r1 = Math.floor((y + r) / CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) {
    const c = grid.get(cx + ',' + cy); if (!c) continue;
    for (let i = 0; i < c.length; i += 2) {
      const dx = c[i] - x, dy = c[i + 1] - y, d2 = dx * dx + dy * dy;
      if (d2 <= r * r && d2 > 16) out.push(c[i], c[i + 1]);
    }
  }
  return out;
}

/* the state a live mesh stroke carries */
export function begin(stroke, R, grid) {
  stroke.strands = [];
  stroke.web = { R, k: weight(R), grid: grid || new Map(), rand: rng(stroke.seed), arc: [0], next: Math.max(3, R * 0.28), self: 0 };
}

/* called after every new point: lays strands for every step of path walked since last time */
export function advance(stroke) {
  const W = stroke.web; if (!W) return;
  const p = stroke.pts, n = p.length / 2;
  while (W.arc.length < n) {
    const i = W.arc.length;
    W.arc.push(W.arc[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
  }
  const total = W.arc[n - 1], step = Math.max(3, W.R * 0.28);
  /* this stroke's own path, far enough behind, becomes something to snap onto */
  while (W.self < n && W.arc[W.self] < total - 3 * W.R) { add(W.grid, p[W.self * 2], p[W.self * 2 + 1]); W.self++; }
  while (W.next <= total) {
    lay(stroke, W, W.next);
    W.next += step;
  }
}

function at(stroke, W, s) {
  const p = stroke.pts, a = W.arc;
  let i = 1; while (i < a.length - 1 && a[i] < s) i++;
  const seg = Math.max(1e-6, a[i] - a[i - 1]), t = Math.max(0, Math.min(1, (s - a[i - 1]) / seg));
  const x0 = p[i * 2 - 2], y0 = p[i * 2 - 1], x1 = p[i * 2], y1 = p[i * 2 + 1];
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  return { x: x0 + dx * t, y: y0 + dy * t, ux: dx / L, uy: dy / L };
}

function push(stroke, ax, ay, cx, cy, bx, by, ra, rb) {
  stroke.strands.push(ax, ay, cx, cy, bx, by, ra, rb);
}

function lay(stroke, W, s) {
  const r = W.rand, R = W.R, k = W.k;
  const P = at(stroke, W, s);
  const px = -P.uy, py = P.ux;
  const wgt = () => (0.3 + r() * r() * 1.9) * k;
  const inBand = (Q, spread) => {
    const o = (r() * 2 - 1) * R * spread, f = (r() - 0.5) * R * 0.4;
    return [Q.x + px * o + P.ux * f, Q.y + py * o + P.uy * f];
  };
  /* silk spanning the band, back to somewhere already walked: one, sometimes two */
  for (let m = 0; m < 2; m++) {
    if (s <= R * 0.6 || r() > (m ? 0.45 : 0.9)) continue;
    const back = Math.max(0, s - R * (0.6 + r() * 2.4));
    const Q = at(stroke, W, back);
    const [ax, ay] = inBand(P, 0.95), [bx, by] = inBand(Q, 0.95);
    const L = Math.hypot(bx - ax, by - ay);
    const sag = (r() - 0.5) * L * 0.35;
    const mx = (ax + bx) / 2 + (-(by - ay) / (L || 1)) * sag, my = (ay + by) / 2 + ((bx - ax) / (L || 1)) * sag;
    const w = wgt();
    push(stroke, ax, ay, mx, my, bx, by, w * (0.6 + r() * 0.4), w * (0.6 + r() * 0.4));
  }
  /* a strand reaching out and snapping onto a line already there, pulled tight */
  const cand = near(W.grid, P.x, P.y, reach(R));
  if (cand.length && r() < 0.5) {
    const j = Math.floor(r() * cand.length / 2) * 2;
    const [ax, ay] = inBand(P, 0.7), bx = cand[j], by = cand[j + 1];
    const L = Math.hypot(bx - ax, by - ay);
    const sag = (r() - 0.5) * L * 0.12;
    const mx = (ax + bx) / 2 + (-(by - ay) / (L || 1)) * sag, my = (ay + by) / 2 + ((bx - ax) / (L || 1)) * sag;
    const w = wgt();
    push(stroke, ax, ay, mx, my, bx, by, w, w * 0.55);
  }
  /* now and then one shoots free, thinning to nothing */
  if (r() < 0.16) {
    const ang = Math.atan2(py, px) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 1.6;
    const len = R * (1 + r() * 1.3);
    const bx = P.x + Math.cos(ang) * len, by = P.y + Math.sin(ang) * len;
    const bend = (r() - 0.5) * len * 0.5;
    const mx = (P.x + bx) / 2 - Math.sin(ang) * bend, my = (P.y + by) / 2 + Math.cos(ang) * bend;
    const w = wgt();
    push(stroke, P.x, P.y, mx, my, bx, by, w, w * 0.12);
  }
}

/* the farthest a strand can lie from the path, for the area a stroke touches */
export function padFor(R) { return reach(R) + R * 0.6 + weight(R) * 4 + 6; }
