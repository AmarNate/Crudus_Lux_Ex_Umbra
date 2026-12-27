/* Crudus Lux <> Ex Umbra: the home (α0.1.2, 7 Dec 2026; his yes on the storyboard).
   Contents:
     1. the timeline: what happens when, in seconds
     2. drawing the diamond plain, for a screen without the chamber's light (js/chamber.js draws it since α0.6)
     3. the home itself: shown on every open, gone on "draw", a quiet loop while it waits

   The chamber before a piece: the one light, the Core, lights in the Shadow; the light half of the diamond is drawn
   out of it like a stroke of the glow pen (top to left to bottom, red into pink, the needle of light at its tip); the
   dark half unfolds beside it as cloth made of Shadow, and the mesh weaves over its folds (α0.6); then the name and "draw".
   "draw" parts the two halves like a curtain, and the light falls between them to its seat in the chamber.
   While it waits: the Core breathes, a spark runs the light edge and cools, mesh strands catch the light unevenly.
   The colours are the icon's (A, the diamond), fixed: there is no pen in hand yet. No white anywhere. */

const C = { red: '#ac3827', pink: '#ff4f8a', tip: '#ffb4cc', teal: '#63b8be', seam: '#3f6b70', field: '#000000' };

/* ---------- 1. the timeline ---------- */
const T = { core: 0.5, light: 1.35, shade: 1.0, mesh: 2.3, words: 1.9, wordsIn: 0.4, sparkEvery: 5.2, sparkFor: 1.3, breath: 4.2 };

const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => 1 - Math.pow(1 - clamp(x), 3);

/* where every moving part is at time t (seconds since the home appeared); rest = the still for reduced motion */
function at(t, rest) {
  if (rest) return { core: 1, light: 1, shade: 1, mesh: 1, seam: 1, words: 1, breath: 0, spark: -1, shimmer: 1.2 };
  const idle = Math.max(0, t - T.mesh), sp = idle % T.sparkEvery;
  return {
    core: ease(t / T.core),
    light: clamp((t - T.core) / (T.light - T.core)),
    shade: ease((t - T.shade) / 1.1),
    mesh: ease((t - 1.45) / (T.mesh - 1.45)),
    seam: ease((t - T.mesh + 0.25) / 0.25),
    words: ease((t - T.words) / T.wordsIn),
    breath: idle > 0 ? Math.sin((idle / T.breath) * Math.PI * 2) : 0,
    spark: idle > 0.6 && sp < T.sparkFor ? sp / T.sparkFor : -1,
    shimmer: 1.2 + t * 0.35
  };
}

/* ---------- 2. drawing the diamond ---------- */

/* a focused lamp: a pale core tinted with its colour, a tight glow, a faint wide halo */
function lamp(g, x, y, r, col, a) {
  g.save();
  g.globalAlpha = a;
  let h = g.createRadialGradient(x, y, 0, x, y, r * 6);
  h.addColorStop(0, rgba(col, 0.26)); h.addColorStop(1, rgba(col, 0));
  g.fillStyle = h; g.beginPath(); g.arc(x, y, r * 6, 0, Math.PI * 2); g.fill();
  h = g.createRadialGradient(x, y, 0, x, y, r * 2.2);
  h.addColorStop(0, rgba(col, 0.9)); h.addColorStop(1, rgba(col, 0));
  g.fillStyle = h; g.beginPath(); g.arc(x, y, r * 2.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = mix(col, '#f2dfe6', 0.6); /* pale, tinted, never white */
  g.beginPath(); g.arc(x, y, r * 0.75, 0, Math.PI * 2); g.fill();
  g.restore();
}

/* a stroke of light: a wide soft glow, the lit line, a pale core inside it */
function glow(g, path, col, w, a) {
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.shadowColor = col;
  g.globalAlpha = 0.35 * a; g.shadowBlur = w * 9; g.lineWidth = w * 2.4; path(); g.stroke();
  g.globalAlpha = 0.85 * a; g.shadowBlur = w * 3; g.lineWidth = w; path(); g.stroke();
  g.globalAlpha = 0.9 * a; g.shadowBlur = 0; g.lineWidth = Math.max(0.6, w * 0.35);
  g.strokeStyle = mix(col, '#f2dfe6', 0.55); path(); g.stroke();
  g.restore();
}

/* a point along the light half (u from 0 at the top, through the left corner at 0.5, to the bottom at 1) */
function along(d, u) {
  const { x, y, r } = d;
  return u <= 0.5 ? [x - r * u * 2, y - r + r * u * 2] : [x - r + r * (u - 0.5) * 2, y + r * (u - 0.5) * 2];
}

/* the light half, drawn up to u, red at its left corner running into pink at its ends */
function lightHalf(g, d, u) {
  if (u <= 0) return;
  const path = () => {
    g.beginPath(); g.moveTo(d.x, d.y - d.r);
    const steps = u <= 0.5 ? [u] : [0.5, u];
    for (const s of steps) g.lineTo(...along(d, s));
  };
  const grad = g.createLinearGradient(d.x, d.y - d.r, d.x - d.r, d.y);
  grad.addColorStop(0, C.pink); grad.addColorStop(1, '#ff6a52');
  glow(g, path, C.pink, d.r * 0.028, 1);
  g.save(); g.strokeStyle = grad; g.globalAlpha = 0.55; g.lineWidth = d.r * 0.018; g.lineCap = 'round'; path(); g.stroke(); g.restore();
  if (u < 1) lamp(g, ...along(d, u), d.r * 0.03, C.tip, 1); /* the needle of light at the tip of the stroke */
}

/* the mesh: strands woven over the dark half, shown up to m, each catching the light by its own phase */
function mesh(g, d, m, shimmer) {
  if (m <= 0) return;
  const { x, y, r } = d, n = 14, shown = Math.ceil(n * m);
  g.save();
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.closePath(); g.clip();
  g.strokeStyle = C.teal; g.lineWidth = Math.max(0.6, r * 0.005);
  for (let i = 0; i < shown; i++) {
    const t = (i + 1) / (n + 1);
    g.globalAlpha = 0.18 + 0.42 * Math.abs(Math.sin(i * 1.7 + shimmer));
    g.beginPath(); g.moveTo(x + r * t, y - r * 1.1); g.quadraticCurveTo(x + r * t * 0.85, y, x + r * t, y + r * 1.1); g.stroke();
    g.globalAlpha = 0.18 + 0.42 * Math.abs(Math.sin(i * 2.3 - shimmer * 0.8));
    const yy = y - r + r * 2 * t;
    g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + r * 0.5, yy + r * 0.06, x + r, yy); g.stroke();
  }
  g.restore();
  const edge = () => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); };
  glow(g, edge, C.teal, r * 0.01, Math.min(1, m * 1.2));
}

/* the whole diamond at one moment */
function diamond(g, d, s) {
  lightHalf(g, d, s.light);
  mesh(g, d, s.mesh, s.shimmer);
  if (s.seam > 0) {
    g.save(); g.globalAlpha = s.seam; g.strokeStyle = C.seam; g.lineWidth = d.r * 0.008;
    g.beginPath(); g.moveTo(d.x, d.y - d.r); g.lineTo(d.x, d.y + d.r); g.stroke(); g.restore();
  }
  if (s.spark >= 0) {
    /* the spark runs the light edge and cools: bright at its head, a short fading trail behind it */
    for (let k = 0; k < 6; k++) {
      const u = s.spark - k * 0.025;
      if (u < 0) break;
      lamp(g, ...along(d, u), d.r * (0.022 - k * 0.003), C.tip, (1 - s.spark * 0.6) * (1 - k / 6));
    }
  }
  if (s.core > 0) lamp(g, d.x, d.y, d.r * (0.05 + s.breath * 0.004), C.pink, s.core * (0.92 + s.breath * 0.08));
}

/* ---------- 3. the home ---------- */
export class Home {
  constructor(lux) {
    this.lux = lux;
    document.body.classList.add('home');
    const el = document.createElement('div');
    el.id = 'home';
    el.innerHTML = '<canvas aria-hidden="true"></canvas>' +
      '<p class="home-name">Crudus Lux &lt;&gt; Ex Umbra</p>' +
      '<button class="home-go" data-hit="home-draw" aria-label="draw: start drawing">draw</button>';
    document.body.appendChild(el);
    this.el = el;
    this.cv = el.querySelector('canvas');
    this.go = el.querySelector('.home-go');
    this.go.addEventListener('click', () => this.dismiss());
    this.still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t0 = performance.now();
    this.raf = 0;
    this.shown = true;
    this.layout();
    this.onResize = () => this.shown && this.layout();
    this.onVis = () => (document.hidden ? this.stop() : this.run());
    window.addEventListener('resize', this.onResize);
    /* its light taken away or given back while nothing moves: drawn again, whichever way it can be */
    for (const e of ['webglcontextlost', 'webglcontextrestored']) lux.cv.addEventListener(e, () => this.shown && this.still && this.paint(at(0, true)));
    document.addEventListener('visibilitychange', this.onVis);
    this.run();
  }

  /* the diamond on the golden centre of the view, the name and "draw" under it, as on the board */
  layout() {
    const w = window.innerWidth, h = window.innerHeight, k = Math.min(window.devicePixelRatio || 1, 3);
    this.k = k; this.w = w; this.h = h;
    this.cv.width = Math.round(w * k); this.cv.height = Math.round(h * k);
    this.d = { x: w / 2, y: h * 0.42, r: Math.min(w * 0.31, h * 0.16) };
    this.el.style.setProperty('--name-y', Math.round(h * 0.66) + 'px');
    this.el.style.setProperty('--go-y', Math.round(h * 0.73) + 'px');
    if (this.still) this.paint(at(0, true));
  }

  paint(s) {
    this.el.style.setProperty('--words', s.words.toFixed(3));
    if (this.lux.ok) {
      this.el.classList.remove('plain');
      const now = performance.now(), dt = this.at ? Math.min(0.1, (now - this.at) / 1000) : 0;
      this.at = now;
      this.lux.homeFrame(s, this.d, dt);
      return;
    }
    this.el.classList.add('plain');
    const g = this.cv.getContext('2d');
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.fillStyle = C.field; g.fillRect(0, 0, this.w, this.h);
    diamond(g, this.d, s);
  }

  run() {
    if (!this.shown || this.raf || this.still) return;
    const tick = now => {
      this.paint(at((now - this.t0) / 1000));
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  running() { return !!this.raf; }

  /* "draw": the halves part, the light falls and the chamber lights up round it. The canvas is under the finger from the
     first moment: a touch meanwhile simply draws. instant: for the checks */
  dismiss(instant) {
    if (!this.shown) return;
    if (!instant && this.lux.ok && !this.lux.scene) {
      /* the app is still loading: the words go, the diamond lives on, and it parts as soon as there is somewhere to go */
      this.el.classList.add('gone');
      this.lux.whenReady = () => this.dismiss();
      return;
    }
    this.shown = false;
    this.stop();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVis);
    this.el.classList.add('gone');
    const inside = () => document.body.classList.remove('home');
    if (instant) {
      this.lux.quitHome();
      inside();
    } else this.lux.passHome(inside);
    setTimeout(() => this.el.remove(), instant ? 0 : 420);
  }

  /* for the checks and the picture sheets: held at a moment (seconds, or 'rest'), the loop stopped */
  hold(t) { this.stop(); this.paint(at(t === 'rest' ? 0 : t, t === 'rest')); }
}

/* ---------- colour helpers ---------- */
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(a, b, t) {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map(s => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
