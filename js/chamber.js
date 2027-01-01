/* The chamber (α0.6): runs the light in chamber-glsl.js. The interface (ui.js) says where every lamp stands and what is open;
   this decides how the light gets there. It draws only while something moves and then holds still: nothing moves at rest, and
   nothing here runs while a line is down.

   Contents
   1. numbers
   2. what moves: a soft value, a spring
   3. waking the graphics
   4. the scene: what the interface asks for
   5. what a touch does: the leap, a press, a pluck
   6. the clock
   7. drawing
   8. going dark for a line, and lighting up again
   9. the home, and the way from it into the chamber */

import * as LIGHT from './chamber-glsl.js';
import { DB } from './db.js';

/* ---------- 1. numbers ---------- */

const SHARP = 2;            /* drawn points per screen point while it moves, at most */
const FINE = 3;             /* and once it holds still */
const LEAST = 0.5;          /* the share of that it may come down to while moving */
const SLOW = 1 / 40;        /* a frame longer than this counts as slow */
const EASY = 1 / 50;        /* and shorter than this as easy */
const FRONT = 620;          /* how fast a new colour runs out from the Core, points a second */
const FRONT_END = 470;
const WAKE = 0.5;           /* seconds for the chamber to light up again after a line */
const PAUSE = 0.09;         /* the hand may already be starting the next line */
const LEAP = 0.3;           /* seconds for the light to reach a lamp */
const PASS = 1.35;          /* from the home into the chamber */
const LIT_AT = 0.86;        /* how far into that the chamber starts to light: the light is just reaching its seat */
const HOLD = 0.24;          /* a picked colour falls back into the Core before the chamber takes it on */

const KINDS = {
  pencil: 0, glow: 1, blend: 2, mesh: 3, shadow: 4, eraser: 5, undo: 6, redo: 7, layers: 8, finger: 9, nib: 10,
  guide: 11, tone: 12, save: 13, link: 14, photo: 15
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = x => x * x * (3 - 2 * x);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---------- 2. what moves ---------- */

/* a value that eases to where it is asked to be; rate: how eager, per second */
class Soft {
  constructor(v, rate) {
    this.v = v;
    this.to = v;
    this.rate = rate;
  }
  step(dt) {
    const d = this.to - this.v;
    if (Math.abs(d) < 0.002) {
      this.v = this.to;
      return false;
    }
    this.v += d * (1 - Math.exp(-this.rate * dt));
    return true;
  }
  end() { this.v = this.to; }
}

/* a value on a spring: it can be kicked, and swings back */
class Spring {
  constructor(v, stiff = 190, damp = 15) {
    this.v = v;
    this.to = v;
    this.speed = 0;
    this.stiff = stiff;
    this.damp = damp;
  }
  step(dt) {
    /* small steps, so it swings the same at 20 frames a second and at 120 */
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.speed += ((this.to - this.v) * this.stiff - this.speed * this.damp) * h;
      this.v += this.speed * h;
    }
    if (Math.abs(this.to - this.v) < 0.002 && Math.abs(this.speed) < 0.02) {
      this.end();
      return false;
    }
    return true;
  }
  end() {
    this.v = this.to;
    this.speed = 0;
  }
}

export class Chamber {
  constructor(canvas) {
    this.cv = canvas;
    this.ok = false;
    this.t = 3;                              /* the light's own clock: it only runs while something moves */
    this.lamps = new Map();
    this.beads = new Map();
    this.strings = new Map();
    this.stringsOpen = new Soft(0, 11);
    this.wheel = { open: new Spring(0, 120, 20) };      /* the colour circle (α0.7) */
    this.veil = new Soft(0, 9);
    this.wake = 1;
    this.drop = new Soft(0, 16);
    this.turn = new Spring(0, 46, 9);
    this.coreSize = new Spring(9, 210, 13);
    this.stir = new Soft(0, 3.2);
    this.pulse = { r: 0, k: 0 };
    this.ink = [0.82, 0.18, 0.41];
    this.was = this.ink;
    this.next = null;
    this.front = FRONT_END;
    this.q = 1;
    this.lag = 0;
    this.home = null;
    this.ask = matchMedia('(prefers-reduced-motion: reduce)');
    this.loop = this.loop.bind(this);
    this.wakeUp();
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.ok = false;
      if (this.home && this.home.go) this.endHome();      /* nobody waits for a way in that can no longer be drawn */
      if (this.onLost) this.onLost();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.wakeUp();
      if (this.onLost) this.onLost();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.stirUp();
    });
  }

  get still() { return this.ask.matches; }

  /* ---------- 3. waking the graphics ---------- */

  wakeUp() {
    const gl = this.cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: !!window.LUX_FILM });
    this.gl = gl;
    if (!gl) return;
    try {
      const make = fs => this.program(LIGHT.VS_QUAD, fs);
      this.p = {
        floor: make(LIGHT.FS_FLOOR), core: make(LIGHT.FS_CORE), leap: make(LIGHT.FS_LEAP), lamp: make(LIGHT.FS_LAMP),
        beads: make(LIGHT.FS_BEADS), strings: make(LIGHT.FS_STRINGS), wheel: make(LIGHT.FS_WHEEL), home: make(LIGHT.FS_HOME)
      };
      this.vao = gl.createVertexArray();
      this.ok = true;
    } catch (err) {
      this.why = String(err);                /* the drawn lamps stand in; the reason is kept for the build */
      this.ok = false;
    }
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  size() {
    const s = Math.min(window.devicePixelRatio || 1, this.fine ? FINE : SHARP) * (this.fine ? 1 : this.q);
    const w = Math.max(1, Math.round(this.vw * s)), h = Math.max(1, Math.round(this.vh * s));
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w;
      this.cv.height = h;
    }
    this.s = s;
  }

  /* ---------- 4. the scene ---------- */

  /* scene: vw, vh, top, core {x,y,r}, seam {rx,ry}, ink (hex), dark, drop, veil, lamps, beads, strings {list, foot, head, pen},
     wheel {x, y, r, slides, head, foot, h, s, v, c}, sliding (a colour is being slid: the chamber follows it at once).
     Whatever is new eases in, whatever is gone eases out */
  set(scene) {
    if (!this.ok) return;
    const first = !this.scene, turned = !first && (this.scene.vw !== scene.vw || this.scene.vh !== scene.vh);
    this.scene = scene;
    this.vw = scene.vw;
    this.vh = scene.vh;
    this.setInk(scene, first);
    this.setLamps(scene.lamps);
    this.setBeads(scene.beads);
    this.setStrings(scene.strings);
    this.wheel.open.to = scene.wheel ? 1 : 0;
    if (scene.wheel) this.wheel.is = scene.wheel;
    if (this.veil.to !== scene.veil) this.turn.speed += scene.veil ? 7 : -7;      /* the cloth turns as it climbs, and back */
    this.veil.to = scene.veil;
    this.drop.to = scene.drop;
    this.coreSize.to = scene.core.r;
    if (first || turned || this.still) this.settle();
    if (this.whenReady) {
      const go = this.whenReady;                 /* "draw" was tapped while the app still loaded */
      this.whenReady = null;
      go();
    }
    this.stirUp();
  }

  setInk(scene, first) {
    const ink = rgb(scene.ink), key = scene.ink + scene.dark;
    if (first) {
      this.ink = this.was = ink;
      this.dark = scene.dark;
    } else if (key !== this.inkKey && scene.sliding) {
      /* slid on the circle (α0.7): no run of light for every step of it, the chamber simply is that colour */
      this.next = null;
      this.ink = this.was = ink;
      this.dark = scene.dark;
      this.front = FRONT_END;
    } else if (key !== this.inkKey) {
      /* a colour picked from the fan falls into the Core first; any other change starts at once */
      this.next = { ink, dark: scene.dark, in: this.beads.size && !scene.beads.length ? HOLD : 0 };
    }
    this.inkKey = key;
  }

  setLamps(list) {
    const seen = new Set();
    for (const l of list) {
      seen.add(l.id);
      let m = this.lamps.get(l.id);
      if (!m) {
        m = {
          on: new Soft(l.on ? 1 : 0, 9), alpha: new Soft(l.alpha, 10), vary: new Spring(l.vary || 0, 130, 14),
          size: new Spring(l.on ? 1.08 : 1, 260, 13),
          over: new Spring(0, 120, 9), round: new Spring(0, 120, 9), spin: new Spring(0, 120, 11),
          late: 0
        };
        this.lamps.set(l.id, m);
      }
      if (m.kind !== undefined && m.kind !== KINDS[l.kind]) m.round.speed += 16;         /* the finger turns into the nib */
      Object.assign(m, { x: l.x, y: l.y, r: l.r, kind: KINDS[l.kind], rides: l.rides });
      if (l.on && !m.on.to && l.lights) this.leapTo(m);
      m.on.to = l.on ? 1 : 0;
      m.alpha.to = l.alpha;
      m.vary.to = l.vary || 0;
      m.size.to = l.on ? 1.08 : 1;
    }
    for (const id of this.lamps.keys()) if (!seen.has(id)) this.lamps.delete(id);
  }

  setBeads(list) {
    const seen = new Set();
    list.forEach((b, i) => {
      seen.add(b.id);
      let m = this.beads.get(b.id);
      if (!m) {
        m = { out: new Spring(0, 150, 17), alpha: new Soft(b.alpha, 10), late: 0.014 * i, fx: b.fx, fy: b.fy };
        this.beads.set(b.id, m);
      }
      Object.assign(m, { x: b.x, y: b.y, r: b.r, c: rgb(b.c), sel: b.sel, gone: false });
      m.out.to = 1;
      m.alpha.to = b.alpha;
    });
    for (const [id, m] of this.beads) {
      if (seen.has(id) || m.gone) continue;
      m.gone = true;
      m.late = 0;
      m.out.to = 0;
      m.out.stiff = 210;
      m.out.damp = 27;
    }
  }

  setStrings(S) {
    this.stringsOpen.to = S ? 1 : 0;
    if (!S) return;
    if (this.stringsOpen.v < 0.02) this.strings.clear();
    const seen = new Set();
    S.list.forEach((s, i) => {
      seen.add(s.id);
      let m = this.strings.get(s.id);
      if (!m) {
        m = { v: new Soft(s.v, 26), hum: 0, up: new Spring(0, 120, 15), late: 0.045 * i };
        m.up.to = 1;
        this.strings.set(s.id, m);
      }
      m.x = s.x;
      m.v.to = s.v;
    });
    for (const id of this.strings.keys()) if (!seen.has(id)) this.strings.delete(id);
    this.span = [S.foot, S.head];
    this.pen = S.pen;
  }

  /* everything at its end at once */
  settle() {
    for (const m of this.lamps.values()) for (const k of ['on', 'alpha', 'vary', 'size', 'over', 'round', 'spin']) m[k].end();
    for (const [id, m] of this.beads) {
      m.late = 0;
      m.out.end();
      m.alpha.end();
      if (m.gone) this.beads.delete(id);
    }
    for (const m of this.strings.values()) {
      m.late = 0;
      m.hum = 0;
      m.v.end();
      m.up.end();
    }
    this.takeInk(0);
    for (const v of [this.stringsOpen, this.wheel.open, this.veil, this.drop, this.turn, this.coreSize, this.stir]) v.end();
    this.front = FRONT_END;
    this.was = this.ink;
    this.leap = null;
    this.pulse.k = 0;
    this.wake = 1;
  }

  /* ---------- 5. what a touch does ---------- */

  /* the light runs from the Core to the lamp it lights; the lamp catches when it lands */
  leapTo(m) {
    if (this.still) return;
    this.leap = { m, t: 0 };
    m.late = LEAP * 0.85;
    m.landed = false;
    this.stir.v = 1;
  }

  /* a lamp pressed: it gives, and does its own small thing */
  press(id) {
    const m = this.lamps.get(id);
    if (!m || this.still || !this.ok) return;
    m.size.speed -= 5;
    if (id === 'undo') m.spin.speed -= 26;
    else if (id === 'redo') m.spin.speed += 26;
    else if (id === 'save') m.vary.speed += 16;
    else m.over.speed += 7;
    this.stirUp();
  }

  /* the lever: the basin slides away, or back */
  slide(to) {
    this.drop.to = to;
    this.stirUp();
  }

  /* a string let go after a slide hums for a moment */
  pluck(id, much) {
    const m = this.strings.get(id);
    if (!m || this.still) return;
    m.hum = clamp(much, 1.5, 5);
    this.stirUp();
  }

  /* a ring of light through the whole basin */
  ring(k) {
    if (this.still || !this.ok) return;
    this.pulse = { r: 10, k };
    this.turn.speed += 3;
    this.stirUp();
  }

  /* ---------- 6. the clock ---------- */

  stirUp() {
    if (!this.ok || this.dark_ || this.raf || !this.scene || window.LUX_FILM) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.loop);
  }

  loop(now) {
    this.raf = 0;
    if (!this.ok || this.dark_) return;
    const real = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    this.watch(real);
    const more = this.step(Math.min(real, 0.1));
    this.fine = !more;                         /* at rest it is always drawn at its best */
    this.draw();
    if (more) this.raf = requestAnimationFrame(this.loop);
  }

  /* frames running late: fewer points while it moves */
  watch(dt) {
    this.lag = dt > SLOW && dt < 0.5 ? this.lag + 1 : Math.max(0, this.lag - 0.5);
    if (this.lag >= 4 && this.q > LEAST) {
      this.q = Math.max(LEAST, this.q * 0.75);
      this.lag = this.well = 0;
    }
    /* and back up once it has run easily for a second or so */
    this.well = dt < EASY ? (this.well || 0) + 1 : 0;
    if (this.well > 70 && this.q < 1) {
      this.q = Math.min(1, this.q / 0.75);
      this.well = 0;
    }
  }

  takeInk(dt) {
    const n = this.next;
    if (!n) return;
    n.in -= dt;
    if (n.in > 0 && dt) return;
    this.next = null;
    this.was = this.ink;
    this.ink = n.ink;
    this.dark = n.dark;
    this.front = 1;
    this.stir.v = 1;
    this.coreSize.speed += 60;
  }

  /* one step of everything; true while anything still moves */
  step(dt) {
    let busy = false;
    this.t += dt;
    if (this.home) busy = this.stepHome(dt) || busy;
    if (this.next) {
      this.takeInk(dt);
      busy = true;
    }
    if (this.front < FRONT_END) {
      this.front = Math.min(FRONT_END, this.front + FRONT * dt);
      if (this.front >= FRONT_END) this.was = this.ink;
      busy = true;
    }
    if (this.wake < 1) {
      this.wake = Math.min(1, this.wake + dt / WAKE);
      busy = true;
    }
    if (this.pulse.k > 0) {
      this.pulse.r += 520 * dt;
      this.pulse.k = Math.max(0, this.pulse.k - 1.7 * dt);
      busy = true;
    }
    if (this.leap) busy = this.stepLeap(dt) || busy;
    const soft = [this.stringsOpen, this.wheel.open, this.veil, this.drop, this.turn, this.coreSize, this.stir];
    for (const v of soft) busy = v.step(dt) || busy;
    busy = this.stepLamps(dt) || busy;
    busy = this.stepBeads(dt) || busy;
    return this.stepStrings(dt) || busy;
  }

  stepLeap(dt) {
    const L = this.leap;
    L.t += dt / LEAP;
    if (L.t >= 1 && !L.m.landed) {
      L.m.landed = true;
      L.m.size.speed += 5.5;
      L.m.round.speed += 11;
    }
    if (L.t >= 1.35) this.leap = null;
    return true;
  }

  stepLamps(dt) {
    let busy = false;
    for (const m of this.lamps.values()) {
      if (m.late > 0) {
        m.late -= dt;
        busy = true;
      } else busy = m.on.step(dt) || busy;
      for (const k of ['alpha', 'vary', 'size', 'over', 'round', 'spin']) busy = m[k].step(dt) || busy;
    }
    return busy;
  }

  stepBeads(dt) {
    let busy = false;
    for (const [id, m] of this.beads) {
      busy = m.alpha.step(dt) || busy;
      if (m.late > 0) {
        m.late -= dt;
        busy = true;
        continue;
      }
      busy = m.out.step(dt) || busy;
      if (m.gone && m.out.v < 0.03) this.beads.delete(id);
    }
    return busy;
  }

  stepStrings(dt) {
    let busy = false;
    for (const m of this.strings.values()) {
      busy = m.v.step(dt) || busy;
      if (m.hum > 0.05) {
        m.hum *= Math.exp(-5.5 * dt);
        busy = true;
      } else m.hum = 0;
      if (m.late > 0) {
        m.late -= dt;
        busy = true;
      } else busy = m.up.step(dt) || busy;
    }
    return busy;
  }

  /* ---------- 7. drawing ---------- */

  use(name, x, y, w, h) {
    const gl = this.gl, { p, u } = this.p[name];
    gl.useProgram(p);
    gl.uniform4f(u.uRect, x, y, w, h);
    gl.uniform2f(u.uView, this.vw, this.vh);
    gl.uniform1f(u.uPx, 1 / this.s);
    gl.uniform1f(u.uT, this.t);
    return u;
  }
  quad() { this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); }

  draw() {
    const gl = this.gl, S = this.scene;
    if (!S) return;
    this.size();
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    if (!this.home || this.home.open > LIT_AT) this.drawBasin();
    if (this.home) this.drawHome();
  }

  drawBasin() {
    const gl = this.gl, S = this.scene, y = S.core.y + this.drop.v, lit = smooth(this.wake);
    if (this.drop.v < 0.5 * this.vh) {
      const top = this.veil.v > 0.004 ? 0 : y - S.seam.ry - 14;
      const u = this.use('floor', 0, top, this.vw, this.vh - top);
      gl.uniform1f(u.uOver, S.photo ? 1 : 0);
      gl.uniform2f(u.uCore, S.core.x, y);
      gl.uniform2f(u.uSeam, S.seam.rx, S.seam.ry);
      gl.uniform3fv(u.uInk, this.ink);
      gl.uniform3fv(u.uWas, this.was);
      gl.uniform1f(u.uFront, this.front);
      gl.uniform1f(u.uTurn, this.turn.v);
      gl.uniform1f(u.uWake, lit);
      gl.uniform1f(u.uVeil, this.veil.v);
      gl.uniform1f(u.uTop, S.top);
      gl.uniform2f(u.uPulse, this.pulse.r, this.pulse.k);
      this.quad();
    }
    if (this.stringsOpen.v > 0.01 && this.strings.size) this.drawStrings();
    for (const m of this.lamps.values()) this.drawLamp(m);
    if (this.wheel.is && this.wheel.open.v > 0.01) this.drawWheel();
    if (this.beads.size) this.drawBeads();
    if (this.leap) this.drawLeap();
    if (!this.home) this.drawCore(S.core.x, y);        /* there is only one light, and it is still on its way */
  }

  drawCore(x, y) {
    const gl = this.gl, R = 60, u = this.use('core', x - R, y - R, 2 * R, 2 * R);
    gl.uniform2f(u.uAt, x, y);
    gl.uniform1f(u.uR, Math.max(1, this.coreSize.v));
    gl.uniform1f(u.uAlpha, clamp(this.wake * 3, 0, 1));
    gl.uniform1f(u.uStir, this.stir.v);
    gl.uniform3fv(u.uInk, this.ink);
    gl.uniform1f(u.uDark, this.dark ? 1 : 0);
    this.quad();
  }

  /* how much of the light has reached a place yet, as the chamber lights up from the Core outward */
  reached(m) {
    if (this.wake >= 1) return 1;
    const far = Math.hypot(m.x - this.scene.core.x, m.y - this.scene.core.y) / Math.max(this.scene.core.y, 1);
    return smooth(clamp((this.wake - far * 0.62) / 0.34, 0, 1));
  }

  drawLamp(m) {
    const there = this.reached(m), alpha = m.alpha.v * there;
    if (alpha < 0.004) return;
    const gl = this.gl, S = this.scene, y = m.y + (m.rides ? this.drop.v : 0);
    const R = m.r * m.size.v * (0.8 + 0.2 * there), w = R * (m.on.v > 0.01 ? 2.2 : 1.35);      /* one that glows needs more room */
    if (y - w > this.vh) return;
    const far = Math.hypot(m.x - S.core.x, m.y - S.core.y);
    const u = this.use('lamp', m.x - w, y - w, 2 * w, 2 * w);
    gl.uniform2f(u.uAt, m.x, y);
    gl.uniform1f(u.uR, R);
    gl.uniform1i(u.uKind, m.kind);
    gl.uniform2f(u.uCore, S.core.x, S.core.y + (m.rides ? this.drop.v : 0));
    gl.uniform3fv(u.uInk, far < this.front ? this.ink : this.was);
    gl.uniform1f(u.uOn, m.on.v);
    /* the ring of light passes over it */
    const by = at => Math.exp(-Math.pow((far - at) / 40, 2));
    const wash = this.pulse.k * by(this.pulse.r) + (this.front < FRONT_END ? 0.8 * by(this.front) : 0);
    gl.uniform1f(u.uLit, there * (1 + 1.1 * wash));
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform3f(u.uTilt, m.over.v + 0.9 * (1 - there), m.round.v - 1.1 * (1 - there), m.spin.v);
    gl.uniform1f(u.uVar, m.vary.v);
    this.quad();
  }

  drawLeap() {
    const gl = this.gl, L = this.leap, S = this.scene, a = [S.core.x, S.core.y + this.drop.v], b = [L.m.x, L.m.y + this.drop.v];
    const side = Math.sign(b[0] - a[0] || 1);
    const via = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.28 * side, (a[1] + b[1]) / 2 - Math.abs(b[0] - a[0]) * 0.3];
    const x0 = Math.min(a[0], b[0], via[0]) - 30, x1 = Math.max(a[0], b[0], via[0]) + 30;
    const y0 = Math.min(a[1], b[1], via[1]) - 30, y1 = Math.max(a[1], b[1]) + 30;
    const u = this.use('leap', x0, y0, x1 - x0, y1 - y0);
    gl.uniform2f(u.uFrom, ...a);
    gl.uniform2f(u.uVia, ...via);
    gl.uniform2f(u.uTo, ...b);
    gl.uniform1f(u.uGo, L.t);
    gl.uniform3fv(u.uInk, this.dark ? [0.56, 0.79, 0.807] : this.ink);
    this.quad();
  }

  drawBeads() {
    const gl = this.gl, S = this.scene, at = [], hue = [];
    let x0 = 1e5, y0 = 1e5, x1 = -1e5, y1 = -1e5;
    for (const m of this.beads.values()) {
      if (m.late > 0 || at.length >= LIGHT.BEADS * 4) continue;
      const fx = m.fx === undefined ? S.core.x : m.fx, fy = m.fy === undefined ? S.core.y : m.fy, e = m.out.v;
      /* it leaves along a curve, as if thrown */
      const x = fx + (m.x - fx) * e, y = fy + (m.y - fy) * (2 - e) * e, r = m.r * clamp(0.35 + 0.65 * e, 0.1, 1.1);
      at.push(x, y, r, m.alpha.v * clamp(e * 5, 0, 1));
      hue.push(...m.c, m.sel ? clamp(e * 3 - 2, 0, 1) : 0);
      x0 = Math.min(x0, x - 54);
      x1 = Math.max(x1, x + 54);
      y0 = Math.min(y0, y - 54);
      y1 = Math.max(y1, y + 54);
    }
    if (!at.length) return;
    const u = this.use('beads', x0, y0, x1 - x0, y1 - y0);
    gl.uniform1i(u.uN, at.length / 4);
    gl.uniform4fv(u.uBead, at);
    gl.uniform4fv(u.uHue, hue);
    gl.uniform2f(u.uCore, S.core.x, S.core.y);
    this.quad();
  }

  drawStrings() {
    const gl = this.gl, list = [], shut = this.stringsOpen.to ? 1 : this.stringsOpen.v;
    let x0 = this.pen.x, x1 = this.pen.x;
    for (const m of this.strings.values()) {
      list.push(m.x, m.v.v, m.hum, m.late > 0 ? 0 : m.up.v * shut);
      x0 = Math.min(x0, m.x);
      x1 = Math.max(x1, m.x);
    }
    const [foot, head] = this.span, top = head - 40;
    const u = this.use('strings', x0 - 30, top, x1 - x0 + 60, Math.max(this.pen.y, foot + 24) - top);
    gl.uniform1i(u.uN, list.length / 4);
    gl.uniform4fv(u.uStr, list);
    gl.uniform2f(u.uSpan, foot, head);
    gl.uniform2f(u.uPen, this.pen.x, this.pen.y);
    gl.uniform3fv(u.uInk, this.scene.strings && this.scene.strings.c ? rgb(this.scene.strings.c) : this.ink);
    this.quad();
  }

  /* the colour circle and its two slides (α0.7) */
  drawWheel() {
    const gl = this.gl, w = this.wheel.is, room = 44, [a, b] = w.slides;
    const x0 = Math.max(0, Math.min(w.x - w.r, a) - room), x1 = Math.min(this.vw, Math.max(w.x + w.r, b) + room);
    const y0 = Math.max(0, Math.min(w.y - w.r, w.head) - room), y1 = Math.max(w.y + w.r, w.foot) + room;
    const u = this.use('wheel', x0, y0, x1 - x0, y1 - y0);
    gl.uniform3f(u.uAt, w.x, w.y, w.r);
    gl.uniform3f(u.uSize, DB.wheel.tube, DB.wheel.knob, DB.wheel.drop * w.r);
    gl.uniform4f(u.uSlide, a, b, w.head, w.foot);
    gl.uniform3f(u.uHsv, w.h, w.s, w.v);
    gl.uniform3fv(u.uCol, rgb(w.c));
    gl.uniform2f(u.uPart, w.rods ? 1 : 0, w.aim ? 1 : 0);
    gl.uniform1f(u.uOpen, clamp(this.wheel.open.v, 0, 1));
    gl.uniform2f(u.uCore, this.scene.core.x, this.scene.core.y);
    this.quad();
  }

  /* ---------- 8. going dark for a line, and lighting up again ---------- */

  /* a line starts: every lamp is out at once and nothing here runs under it */
  hush() {
    clearTimeout(this.wakeT);
    this.dark_ = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (!this.ok || this.blank) return;
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    this.blank = true;
  }

  /* the hand is off: the light comes back from the Core outward, unless the next line is already starting */
  lightUp() {
    clearTimeout(this.wakeT);
    this.wakeT = setTimeout(() => {
      this.dark_ = false;
      this.blank = false;
      this.wake = this.still ? 1 : 0;
      this.stirUp();
    }, this.still ? 0 : PAUSE * 1000);
  }

  /* ---------- 9. the home, and the way from it into the chamber ---------- */

  /* one moment of the home, drawn: is = how much there is of the Core, the light half, the shadow half and its mesh */
  homeFrame(is, at, dt) {
    if (!this.ok) return;
    this.home = this.home || { open: 0 };
    Object.assign(this.home, { is: [is.core, is.light, is.shade, is.mesh], spark: is.spark, at });
    this.t += dt;
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.watch(dt);
    this.fine = false;
    if (!this.scene) this.scene = { vw: this.vw, vh: this.vh, core: { x: this.vw / 2, y: this.vh - 56, r: 9 }, waiting: true };
    this.draw();
    if (this.scene.waiting) this.scene = null;
  }

  /* "draw": the halves part, the light falls to its seat and the chamber lights up round it */
  passHome(done) {
    if (!this.home) return done();
    if (this.still || !this.ok || !this.scene) {
      this.home = null;
      this.wake = 1;
      this.stirUp();
      return done();
    }
    this.home.go = true;
    this.home.done = done;
    this.wake = 0;
    this.stirUp();
    return undefined;
  }

  /* the home goes at once: a touch came before the light had landed */
  endHome() {
    const h = this.home;
    if (!h) return;
    this.home = null;
    this.wake = Math.max(this.wake, 0.6);
    if (h.done) h.done();
    this.stirUp();
  }

  /* no home and no way in: the chamber is simply there, or nothing yet */
  quitHome() {
    this.home = null;
    this.wake = 1;
    this.whenReady = null;
    if (this.scene) this.stirUp();
    else if (this.ok) {
      this.gl.clearColor(0, 0, 0, 0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }
  }

  stepHome(dt) {
    const h = this.home;
    if (!h.go) return false;
    h.open = Math.min(1, h.open + dt / PASS);
    if (h.open < LIT_AT) this.wake = 0;
    if (h.open >= 1) {
      this.home = null;
      this.coreSize.speed += 90;
      this.pulse = { r: 10, k: 0.8 };
      this.turn.speed += 4;
      h.done();
    }
    return true;
  }

  drawHome() {
    /* at rest its light ends well inside this square; on the way in it needs the whole screen */
    const gl = this.gl, h = this.home, S = this.scene, q = h.at.r * 2.15, whole = h.open > 0 || !h.at;
    if (!whole) this.gl.clearColor(0, 0, 0, 1);
    if (!whole) this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    const u = whole ? this.use('home', 0, 0, this.vw, this.vh) : this.use('home', Math.max(0, h.at.x - q), h.at.y - q, Math.min(this.vw, 2 * q), 2 * q);
    gl.uniform2f(u.uAt, h.at.x, h.at.y);
    gl.uniform2f(u.uSeat, S.core.x, S.core.y);
    gl.uniform1f(u.uR, h.at.r);
    gl.uniform4fv(u.uIs, h.is);
    gl.uniform1f(u.uOpen, h.open);
    gl.uniform1f(u.uSpark, h.go ? -1 : h.spark);
    gl.uniform3fv(u.uInk, this.dark ? [0.25, 0.42, 0.44] : this.ink);
    this.quad();
  }
}
