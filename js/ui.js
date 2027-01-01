/* The chamber: every control is a lamp lit by the one light, the Core (DESIGN.md). */

import { DB, FEEL } from './db.js';
import { Steady, isPalm } from './pen.js';
import { Guide } from './guide.js';
import { askMotion } from './link.js';
import { scanCode, unlockDirect } from './scan.js';
import { PATCHES } from './patches.js';
import { inkOf, isFlat, lampFor, stringsOf, tipOf, tipsFor, wordOf } from './shapes.js';
import { dark, heatOf, shade, signOf } from './hues.js';
import { preview } from './swash.js';
import { FEEL_HEAT } from './heat.js';
import { drawPlain, hexOf, partsOf, placeAt, seatOf } from './wheel.js';

const NS = 'http://www.w3.org/2000/svg';
const W = DB.story.w;

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function h(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
/* black, or so near it that nothing would show (α0.7: the dark slide makes these easy to reach) */
const darkest = c => [1, 3, 5].every(i => parseInt(c.slice(i, i + 2), 16) < 26);
/* the chrome never shows white, even when the pen is white */
export function lampOf(c) {
  c = full(c);
  const v = [1, 3, 5].map(i => Math.min(228, parseInt(c.slice(i, i + 2), 16)));
  return '#' + v.map(x => x.toString(16).padStart(2, '0')).join('');
}
function full(x) { return x.length === 4 ? '#' + x[1] + x[1] + x[2] + x[2] + x[3] + x[3] : x; }
export function mix(a, b, t) {
  a = full(a); b = full(b);
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
/* black → the colour → white, seven steps; the teal keeps the ramp measured off his crop */
export function rampOf(c) {
  const own = DB.own.find(o => o.c === c);
  if (own && own.ramp) return own.ramp;
  return [mix('#000000', c, 0.2), mix('#000000', c, 0.45), mix('#000000', c, 0.72), c, mix(c, '#ffffff', 0.3), mix(c, '#ffffff', 0.55), mix(c, '#ffffff', 0.8)];
}

export class UI {
  constructor(app, opts) {
    this.app = app;
    this.opts = opts;
    this.lux = opts.lux;                          /* the chamber's light (α0.6): it draws the lamps, this places them */
    this.lux.onLost = () => this.render();        /* the graphics went or came back: the drawn lamps stand in meanwhile */
    this.tone = opts.tone;
    this.mode = 'rest';          /* rest | strings | colours | ramp | layers | save | guide | picture */
    this.rampBase = null;
    this.showReadout = opts.getSetting('readout', false);
    this.pen = !!opts.getSetting('pen', false);   /* pen mode (α0.2): remembered on this phone; never guessed */
    this.view = { z: 1, x: 0, y: 0 };             /* the zoom (α0.4.2): how far in, and the piece point at the view's top left */
    this.lowered = !!opts.getSetting('lowered', false);   /* the lever (α0.4.2): the basin pulled down, remembered on this phone */
    this.touches = new Map();                     /* fingers on the canvas, for the pinch */
    this.steadyUp();
    this.svg = document.getElementById('chrome');
    this.panel = document.getElementById('panel');
    this.canvas = document.getElementById('art');
    this.swash = document.getElementById('swash');
    this.readoutEl = document.getElementById('readout');
    this.app.r.bright = opts.getSetting('bright', 1);
    this.applyTone();
    this.layout();
    window.addEventListener('resize', () => {
      this.turnEnds();
      this.layout();
      this.render();
    });
    /* turned from one side to the other: the same size, so no resize; the piece turns the other way (α0.4) */
    if (window.screen.orientation) {
      window.screen.orientation.addEventListener('change', () => {
        this.turnEnds(true);
        this.layout();
        this.render();
      });
    }
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { this.layout(); this.render(); });
    this.guide = new Guide(this);
    this.page = null;            /* inside the book: null is the rooms; feedback or build opens that page */
    this.bindCanvas();
    this.palmProof(this.panel);
    ['touchstart', 'touchmove'].forEach(t => this.svg.addEventListener(t, e => e.preventDefault(), { passive: false }));
    this.render();
  }

  /* the phone is turned while a line is down (α0.4.4): the line ends where it was, instead of shooting across the piece */
  turnEnds(turned) {
    if (this.app.photo && (turned || window.innerWidth !== this.vw)) this.app.photo.letGo();
    if (this.pid === undefined || !(turned || window.innerWidth !== this.vw)) return;
    const id = this.pid;
    if (this.calm) this.settleLine();
    this.calm = null;
    this.pid = undefined;            /* first, so the lost capture never ends it twice */
    try {
      this.canvas.releasePointerCapture(id);
    } catch (err) { /* already gone */ }
    this.touches.delete(id);
    this.app.endStroke(false);
    this.dark(false);
  }

  /* a line is down: every lamp is out at once. It lifts: the light comes back from the Core outward (α0.6) */
  dark(on) {
    document.body.classList.toggle('drawing', on);
    if (on) this.lux.hush();
    else this.lux.lightUp();
  }

  /* ---------- where everything sits ---------- */
  layout() {
    const probe = document.getElementById('safe');
    const cs = getComputedStyle(probe);
    const st = parseFloat(cs.paddingTop) || 0, sb = parseFloat(cs.paddingBottom) || 0;
    const vw = window.innerWidth, vh = window.innerHeight;
    this.vw = vw; this.vh = vh;
    this.vt = st; this.vb = vh - sb;
    /* sideways (α0.4): the safe sides count, the piece lies across the screen, the basin flattens */
    this.land = vw > vh;
    this.sl = this.land ? parseFloat(cs.paddingLeft) || 0 : 0;
    this.sr = this.land ? parseFloat(cs.paddingRight) || 0 : 0;
    if (this.land) this.layoutTurned();
    else this.layoutUpright();
    this.back = null;
    this.svg.setAttribute('width', vw); this.svg.setAttribute('height', vh);
    this.svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    this.core = { x: vw / 2, y: this.vb - (this.land ? DB.land.coreUp : 56) };
    this.layoutRim();
    this.layoutShelf();
    this.layoutSeam();
    if (this.app.link) this.app.link.setTurn(this.frame.turn);
  }

  /* upright: the story frame stands in the view, as before */
  layoutUpright() {
    const vw = this.vw, viewH = this.vb - this.vt;
    let fh = viewH, fw = fh * 9 / 16;
    if (fw > vw) {
      fw = vw;
      fh = fw * 16 / 9;
    }
    this.frame = { x: (vw - fw) / 2, y: this.vt + (viewH - fh) / 2, w: fw, h: fh, sw: fw, turn: 0 };
    Object.assign(this.canvas.style, { left: this.frame.x + 'px', top: this.frame.y + 'px', width: fw + 'px', height: fh + 'px', transform: '' });
  }

  /* sideways: the 9:16 piece lies across the screen, its top toward the side the phone's top points to.
     frame is the box it covers on the screen; sw is the piece's own width on the screen (for sizes and steady) */
  layoutTurned() {
    const viewW = this.vw - this.sl - this.sr, viewH = this.vb - this.vt;
    let bw = viewW, bh = bw * 9 / 16;
    if (bh > viewH) {
      bh = viewH;
      bw = bh * 16 / 9;
    }
    const so = window.screen.orientation;
    const a = so && typeof so.angle === 'number' ? so.angle : window.orientation;
    const turn = a === 90 ? -90 : 90;
    const cx = this.sl + viewW / 2, cy = this.vt + viewH / 2;
    this.frame = { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, sw: bh, turn };
    Object.assign(this.canvas.style, {
      left: (cx - bh / 2) + 'px', top: (cy - bw / 2) + 'px', width: bh + 'px', height: bw + 'px', transform: `rotate(${turn}deg)`
    });
  }

  /* the pens on the basin's slope (α0.3): the db's ellipse, drawn in just enough on a narrower phone that no pen's
     touch circle reaches into a rim lamp's touch square or another pen's circle */
  layoutShelf() {
    const S = DB.shelf, half = S.target / 2, E = this.land ? DB.land : S;
    const place = rx => DB.tools.map(id => {
      const a = (E.angles || S.angles)[id] * Math.PI / 180;
      return { id, x: this.core.x + rx * Math.cos(a), y: this.core.y - E.ry * Math.sin(a) };
    });
    const clear = tools => tools.every((t, i) =>
      this.rim.every(r => Math.hypot(Math.max(0, Math.abs(t.x - r.x) - half), Math.max(0, Math.abs(t.y - r.y) - half)) >= half) &&
      tools.slice(i + 1).every(q => Math.hypot(t.x - q.x, t.y - q.y) >= S.target));
    let rx = E.rx;
    while (rx > E.rx * 0.6 && !clear(place(rx))) rx -= 1;
    this.tools = place(rx);
  }

  /* the basin (α0.3): the rim lamps up its two walls. The seam (layoutSeam) is an arc round the Core, just tall enough
     to clear every lamp's touch reach (DB.basinClear). */
  layoutRim() {
    const R = DB.rim, vw = this.vw;
    const at = (side, i) => ({ x: side === 'left' ? this.sl + R.inset : vw - this.sr - R.inset, y: this.vb - (i ? R.high : R.low) });
    this.rim = [...R.left.map((id, i) => ({ id, ...at('left', i) })), ...R.right.map((id, i) => ({ id, ...at('right', i) }))];
  }

  /* the seam round the whole basin */
  layoutSeam() {
    const vw = this.vw;
    /* wider than the view (DB.basinWide), so the seam still clears the wall lamps' outer corners where it meets the walls */
    const rx = vw * (this.land ? DB.land.wide : DB.basinWide), half = DB.shelf.target / 2, reach = half + DB.basinClear;
    let ry = 0;
    for (const t of [...this.tools, ...this.rim, this.core]) {
      for (const x of [t.x - half, t.x + half]) {
        const k = Math.min(0.999, Math.abs(x - this.core.x) / rx);
        ry = Math.max(ry, (this.core.y - (t.y - reach)) / Math.sqrt(1 - k * k));
      }
    }
    this.basin = { rx, ry, x: this.core.x, y: this.core.y };
  }

  /* the basin's seam at a given x: the highest point a touch can be and still reach a lamp below it */
  basinY(x) {
    const B = this.basin, k = Math.min(1, Math.abs(x - B.x) / B.rx);
    return B.y - B.ry * Math.sqrt(1 - k * k);
  }

  applyTone() {
    const T = DB.tones[this.tone];
    const r = document.documentElement.style;
    r.setProperty('--face', T.face); r.setProperty('--alpha', T.alpha);
    r.setProperty('--edge', T.edge); r.setProperty('--text', T.text); r.setProperty('--head', T.head);
    r.setProperty('--face-rgba', hexA(T.face, T.alpha));
    r.setProperty('--face-lift', hexA(mix(T.face, T.edge, 0.18), T.alpha));
  }
  T() { return DB.tones[this.tone]; }

  setMode(m, extra) {
    this.mode = m;
    if (m !== 'photo' && this.app.photo) this.app.photo.letGo();
    if (m === 'scoop') this.stepBack(false, true);
    if (m !== 'colours') this.mix = null;                         /* the circle starts from the colour in hand each time (α0.7) */
    if (m !== 'colours' && m !== 'ramp') this.coreMode = false;   /* the core's colours close with the fan (α0.4) */
    if (extra) Object.assign(this, extra);
    this.render();
  }

  /* ---------- the canvas: the finger, or the pen ---------- */
  /* Finger mode is untouched since α0.1.2. Pen mode (α0.2) adds three things on top: a resting hand never draws,
     a line begun by a contact that turns out to be a hand is taken back, and steady (if raised) calms the touch grid's waves. */
  bindCanvas() {
    const c = this.canvas, app = this.app;
    const raw = e => {
      const r = c.getBoundingClientRect();
      if (this.frame.turn) return this.mapTurned(e, r);
      const k = W / r.width;
      const off = this.pen ? DB.pen.offset : [0, 0];
      return [(e.clientX + off[0] - r.left) * k, (e.clientY + off[1] - r.top) * k];
    };
    /* zoomed in (α0.4.2), the point under the finger is the piece point shown there */
    const map = e => {
      const [x, y] = raw(e), v = this.view;
      return v.z > 1 ? [v.x + x / v.z, v.y + y / v.z] : [x, y];
    };
    this.rawMap = raw;
    /* beside a drawing that stepped back there is only dark: a tap there closes the menu, as a tap on the drawing does (α0.6) */
    window.addEventListener('pointerdown', e => {
      const dark = e.target === document.body || e.target === document.documentElement;
      if (dark && this.back && !(this.pen && isPalm(e))) this.setMode('rest');
    });
    /* a finger lifted anywhere is no longer on the canvas: the pinch never counts a finger that is gone */
    const gone = e => {
      this.touches.delete(e.pointerId);
      if (this.restId === e.pointerId) this.restId = undefined;
      if (this.pinchRest === e.pointerId) this.pinchRest = undefined;
    };
    window.addEventListener('pointerup', gone);
    window.addEventListener('pointercancel', gone);
    const stop = e => e.preventDefault();
    ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu', 'selectstart'].forEach(t => c.addEventListener(t, stop, { passive: false }));
    document.addEventListener('gesturestart', stop, { passive: false });
    this.map = map;
    c.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.lux.endHome();
      /* a resting hand: nothing happens, the lamps stay on; nor for a second finger while a colour is slid (α0.7) */
      if (this.mixing || (this.pen && isPalm(e))) return;
      if (this.mode === 'photo') {                          /* its menu open, the hand places the photo (α1.1) */
        app.photo.down(e);
        return;
      }
      if (this.pen && this.handGivesWay(e)) return;         /* α0.4.3: a hand resting since before never holds the pen up */
      if (e.pointerType === 'touch' && this.pinchDown(e)) return;   /* a second finger: the pinch (α0.4.2) */
      if (this.mode === 'scoop') { this.scoopDown(e, map); return; }
      if (this.mode !== 'rest') { this.setMode('rest'); return; }
      this.beginLine(e);
    });
    c.addEventListener('pointermove', e => {
      if (app.photo && app.photo.move(e)) return;
      if (this.heldMove(e)) return;
      if (this.pinch) {
        e.preventDefault();
        this.pinchMove();
        return;
      }
      if (this.scooping === e.pointerId) { e.preventDefault(); this.scoopMove(e, map); return; }
      if (this.pen && e.pointerId === this.restId) {
        e.preventDefault();
        this.wake(e);
        return;
      }
      if (e.pointerId !== this.pid) return;
      e.preventDefault();
      if (this.from) this.travel = Math.max(this.travel, Math.hypot(e.clientX - this.from[0], e.clientY - this.from[1]));
      if (this.pen && isPalm(e)) { this.takeBack(); return; }   /* the contact grew into a hand: the line it began goes */
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) { const [x, y] = map(ev); this.lay(x, y, ev.timeStamp); }
      if (!app.lastEventTime) app.lastEventTime = (evs[0] || e).timeStamp;
      app.request();
    });
    const end = lifted => e => {
      if (app.photo && app.photo.up(e, lifted)) return;
      this.touches.delete(e.pointerId);
      if (this.pinch || this.pinchRest === e.pointerId) {
        this.pinchUp(e);
        return;
      }
      if (this.scooping === e.pointerId) { this.scoopUp(e, lifted); return; }
      if (e.pointerId !== this.pid) return;
      if (lifted && this.pen && isPalm(e)) { this.takeBack(); return; }   /* it read as a hand only as it lifted */
      if (lifted) { const [x, y] = map(e); this.lay(x, y, e.timeStamp); }
      if (this.calm) this.settleLine();
      this.calm = null;
      this.pid = undefined;
      app.endStroke(lifted);
      this.dark(false);
    };
    c.addEventListener('pointerup', end(true));
    c.addEventListener('pointercancel', end(false));
    c.addEventListener('lostpointercapture', e => { if (this.scooping === e.pointerId) this.scoopUp(e, false); else if (e.pointerId === this.pid) end(false)(e); });
  }

  /* ---------- the zoom (α0.4.2, his ask: "zoom in on a layer … in order to get the character right"; his pick: two-finger
     pinch). Two fingers pinch to zoom and drag to move; one finger still draws. A line just begun by the first finger
     (younger than DB.zoom.grace ms) is taken back when the second lands; a longer line ignores a second finger, as before. */
  pinchDown(e) {
    if (this.pinch || this.pinchRest !== undefined) return true;   /* more fingers during a pinch, or the one left after it: nothing */
    const now = e.timeStamp;          /* when the finger landed, not when a busy phone got to it (α0.4.4) */
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now });
    const grace = this.pen ? DB.zoom.penGrace : DB.zoom.grace;      /* writing with a pen, a hand lands soon after: less grace */
    /* pen mode (α0.4.3): a pinch is two touches landing together; a hand resting since before is never one of the two */
    const ids = this.pen ? [...this.touches.keys()].filter(id => now - this.touches.get(id).t <= grace) : [...this.touches.keys()];
    if (ids.length !== 2 || this.mode !== 'rest') return false;
    const live = this.app.live;
    if (live && now - this.lineAt > grace) return false;   /* a line well under way keeps going */
    if (this.pid !== undefined) this.takeBack();
    /* both fingers are held by the canvas, so their lifts always come back here, whatever lies under them */
    for (const id of ids) {
      try {
        this.canvas.setPointerCapture(id);
      } catch (err) { /* already gone */ }
    }
    this.pinchIds = ids;
    const [a, b] = ids.map(id => this.touches.get(id));
    const mid = this.rawMap({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), v = this.view;
    this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: v.z, vx: v.x, vy: v.y, px: v.x + mid[0] / v.z, py: v.y + mid[1] / v.z };
    return true;
  }
  pinchMove() {
    const P = this.pinch, [a, b] = this.pinchIds.map(id => this.touches.get(id));   /* the pinch's own two, never a resting hand */
    if (!a || !b) return;
    const z = Math.max(1, Math.min(DB.zoom.max, P.z * Math.hypot(a.x - b.x, a.y - b.y) / P.d));
    const mid = this.rawMap({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
    this.setView(z, P.px - mid[0] / z, P.py - mid[1] / z);
  }
  pinchUp(e) {
    if (this.pinch) {
      if (!this.pinchIds.includes(e.pointerId)) return;
      this.pinch = null;
      const left = this.pinchIds.find(id => id !== e.pointerId && this.touches.has(id));   /* the pinch's other finger */
      this.pinchRest = left;                    /* the finger still down after a pinch never starts a line */
      this.render();
    } else if (this.pinchRest === e.pointerId) this.pinchRest = undefined;
  }
  /* the view: z from 1 (the whole piece) to DB.zoom.max, kept inside the piece; near 1 it snaps to the whole piece */
  setView(z, x, y) {
    const H = DB.story.h;
    if (z < DB.zoom.snap) [z, x, y] = [1, 0, 0];
    x = Math.max(0, Math.min(W - W / z, x));
    y = Math.max(0, Math.min(H - H / z, y));
    this.view = { z, x, y };
    if (this.app.photo) this.app.photo.letGo();
    this.app.zoom = z;
    this.app.r.view = this.view;
    this.app.request();
    if (!this.pinch) this.render();
    else this.zoomWord();
  }
  /* the zoom, said over the drawing while zoomed: how far in; a tap brings the whole piece back */
  zoomWord() {
    if (this.mode === 'colours' || this.mode === 'ramp') return;      /* the circle and its words stand there (α0.7) */
    let g = this.svg.querySelector('[data-hit="zoom-out"]');
    if (this.view.z <= 1) {
      if (g) g.remove();
      return;
    }
    if (!g) {
      g = el('g', { 'data-hit': 'zoom-out', cursor: 'pointer' }, this.svg);
      el('rect', { x: -70, y: -16, width: 140, height: 32, rx: 16, fill: 'var(--face-rgba)', stroke: 'var(--edge)', 'stroke-width': 1 }, g);
      el('text', { x: 0, y: 4.5, 'font-size': 13, fill: 'var(--pen-text)', 'text-anchor': 'middle' }, g);
      this.press(g, () => this.setView(1, 0, 0));
    }
    g.setAttribute('transform', `translate(${this.vw / 2} ${this.vt + 64})`);
    g.querySelector('text').textContent = `${this.view.z.toFixed(1)}× · whole piece`;
  }

  /* the piece isn't being kept, or something was left out of it (α0.4.4): two short lines under the top row, in the menus'
     smoke. They stay until it is dealt with; a tap does what the second line says */
  keepLine() {
    const old = this.svg.querySelector('[data-hit="keep-line"]');
    if (old) old.remove();
    const words = this.app.keep ? this.app.keep.words() : null;
    if (!words || !['rest', 'layers'].includes(this.mode)) return;
    const [what, way, act] = words, w = Math.min(330, this.vw - 24);
    const g = el('g', { 'data-hit': 'keep-line', cursor: 'pointer', role: 'button', 'aria-label': what + '. ' + way }, this.svg);
    g.setAttribute('transform', `translate(${this.vw / 2} ${this.vt + (this.view.z > 1 ? 112 : 78)})`);
    el('rect', { x: -w / 2, y: -24, width: w, height: 48, rx: 14, fill: 'var(--face-rgba)', stroke: 'var(--edge)', 'stroke-width': 1 }, g);
    el('text', { x: 0, y: -4, 'font-size': 13, fill: DB.lamp.catch, 'text-anchor': 'middle' }, g).textContent = what;
    el('text', { x: 0, y: 14, 'font-size': 12, fill: 'var(--pen-text)', 'text-anchor': 'middle' }, g).textContent = way;
    this.press(g, () => {
      if (act === 'save') this.openSave();
      else if (act === 'reload') location.reload();
      else this.app.keep.say(null);
    });
  }

  /* two fingertips drawing apart, in the middle of the drawing: only while the guide's tour is on */
  pinchSign(m) {
    if (m !== 'rest') return;
    const f = this.frame, x = f.x + f.w / 2, y = f.y + f.h * 0.42, c = DB.lamp.catch;
    const g = el('g', { 'data-tour': 'zoom', 'pointer-events': 'none' }, this.svg);
    for (const s of [-1, 1]) {
      el('circle', { cx: x + s * 13, cy: y + s * 9, r: 6, fill: 'none', stroke: c, 'stroke-width': 1.3, filter: 'url(#gSoft)' }, g);
      el('path', { d: `M${x + s * 21} ${y + s * 15} L${x + s * 30} ${y + s * 21} M${x + s * 30} ${y + s * 15} L${x + s * 30} ${y + s * 21} L${x + s * 24} ${y + s * 21}`, stroke: c, 'stroke-width': 1.3, fill: 'none', 'stroke-linecap': 'round' }, g);
    }
  }

  /* sideways (α0.4): a touch on the turned piece, back into the piece's own upright coordinates */
  mapTurned(e, r) {
    const k = W / r.height, off = this.pen ? DB.pen.offset : [0, 0];
    const cx = e.clientX + off[0], cy = e.clientY + off[1];
    if (this.frame.turn < 0) return [(r.bottom - cy) * k, (cx - r.left) * k];
    return [(cy - r.top) * k, (r.right - cx) * k];
  }

  /* the drawing steps back beside an open menu instead of lying under it (α0.6), and comes forward again. at once: a line
     is starting, so it must already be where the finger is */
  stepBack(on, atOnce) {
    const c = this.canvas.style, want = on && !this.land;
    if (this.back === want && !atOnce) return;
    this.back = want;
    this.canvas.classList.toggle('back', want);
    c.transition = atOnce || this.lux.still ? 'none' : '';
    if (this.land) return;
    const f = this.frame, room = this.vw - 204 - 12 - 26, k = Math.min(1, room / f.w);
    const x = 13 + room / 2 - (f.x + f.w / 2), y = (this.vt + 56 + this.edgeY()) / 2 - (f.y + f.h / 2);
    c.transform = want ? `translate(${x}px, ${y}px) scale(${k})` : '';
  }

  /* a line begins under the pointer: from the canvas, or handed over from a lamp the pen slid off (pen mode) */
  beginLine(e) {
    const c = this.canvas, app = this.app;
    if (this.pid !== undefined) return;
    this.lux.endHome();
    this.stepBack(false, true);
    this.pid = e.pointerId;
    try { c.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ }
    const [x, y] = this.map(e);
    this.calm = this.steadyFor(app.piece.tool);
    const first = this.calm ? this.calm.push(x, y, e.timeStamp)[0] : [x, y, e.timeStamp];
    app.startStroke(first[0], first[1], first[2]);
    this.stood = [x, y];
    this.wide = e.width || 0;
    this.lineAt = e.timeStamp;
    this.from = [e.clientX, e.clientY];
    this.travel = 0;
    app.lastEventTime = e.timeStamp;
    this.dark(true);
    app.request();
  }

  /* a finger held for the pinch moves; true when the move is used up here. In pen mode a held contact that spreads into a
     palm is a hand: it leaves the count (α0.4.3: before, it stayed and every pen touch after it turned into a pinch or was
     ignored until the hand lifted), and a pinch it was part of is undone, the view back where it was */
  heldMove(e) {
    const held = this.touches.get(e.pointerId);
    if (!held) return false;
    held.x = e.clientX;
    held.y = e.clientY;
    if (!this.pen || !isPalm(e)) return false;
    this.touches.delete(e.pointerId);
    if (!this.pinch || !this.pinchIds.includes(e.pointerId)) return false;
    const P = this.pinch;
    this.pinch = null;
    this.pinchRest = this.pinchIds.find(id => id !== e.pointerId && this.touches.has(id));   /* the other waits for its lift */
    this.setView(P.z, P.vx, P.vy);
    return true;
  }

  /* pen mode (α0.4.3, his test, 21 Dec: "half the time it doesn't register the pen"): a contact that has sat still since
     it landed is the hand resting, not the pen. When another contact lands, the resting one's dot is taken back, it is
     never counted for a pinch, and the new contact draws. It is kept in mind: if it was the pen after all, it wakes. */
  /* With the heat pen, holding still is drawing (α1.0): the one that lands is set aside instead, unless it is the smaller of the two.
     Whichever moves is still the pen (wake). True when the one that landed is set aside */
  handGivesWay(e) {
    if (this.pid === undefined || this.pid === e.pointerId || !this.resting(e.timeStamp)) return false;
    if (this.app.live && this.app.live.tool === 'heat' && (e.width || 0) >= this.wide) {
      this.restId = e.pointerId;
      this.restFrom = [e.clientX, e.clientY];
      return true;
    }
    const id = this.pid, from = this.from;
    this.touches.delete(id);
    this.takeBack();
    this.restId = id;
    this.restFrom = from;
    return false;
  }

  /* the contact set aside as a hand starts to move (pen mode, α0.4.3): it was the pen pausing, and the new contact is the
     hand. Whichever moves is the pen: if the line now drawn has not moved, it goes, and the moving one draws from where it
     first landed. If the line now drawn is really moving, the set-aside contact stays a hand. */
  wake(e) {
    const R = DB.pen.rest, f = this.restFrom;
    /* only the swap: a line is down and has not moved, nothing else is going on, and the waking contact is no palm.
       Otherwise it stays a hand: a hand shifting between lines never draws (cold review, α0.4.3) */
    if (isPalm(e) || this.pid === undefined || (this.travel || 0) >= R.move) {
      if (isPalm(e) || this.pid === undefined || Math.hypot(e.clientX - f[0], e.clientY - f[1]) >= R.move) this.restId = undefined;
      return;
    }
    if (this.mode !== 'rest' || this.pinch || this.pinchRest !== undefined || this.scooping !== undefined) return;
    const moved = Math.hypot(e.clientX - f[0], e.clientY - f[1]);
    if (moved < R.move) return;
    const id = e.pointerId, hand = this.pid, from = this.from;
    this.touches.delete(hand);
    this.takeBack();
    this.restId = hand;
    this.restFrom = from;
    this.beginLine({ pointerId: id, clientX: f[0], clientY: f[1], timeStamp: e.timeStamp });
    this.travel = moved;                         /* it has moved: the hand set aside cannot swap straight back */
    const [x, y] = this.map(e);
    this.lay(x, y, e.timeStamp);
    this.app.request();
  }

  /* the line under way is a hand resting (pen mode, α0.4.3): down a while and barely moved since it landed */
  resting(now) {
    const R = DB.pen.rest;
    return now - this.lineAt > R.ms && (this.travel || 0) < R.move;
  }

  /* steady used to start at zero, where nobody found it: once, every pen still there goes up (α0.8, his yes, 30 Dec) */
  steadyUp() {
    if (this.opts.getSetting('steadyUp', false)) return;
    this.opts.setSetting('steadyUp', true);
    if (!this.opts.getSetting('steadyUp', false)) return;      /* a phone that cannot remember it would raise his zero every time */
    for (const s of Object.values(this.app.piece.tools)) if (!s.steady) s.steady = 1;
    this.app.scheduleSave();
  }

  /* steady for this stroke: only in pen mode, only when raised above zero; null means every point goes straight through */
  steadyFor(tool) {
    if (!this.pen || tipOf(tool, this.app.settings(tool))) return null;      /* a shape has no waves to calm (α0.5) */
    const v = (this.app.settings(tool).steady) || 0;
    if (v <= 0) return null;
    return new Steady(v, W / this.frame.sw / this.view.z);   /* zoomed in, a screen point is fewer story pixels (α0.4.2) */
  }

  /* where the hand is and since when (α1.0): the heat pen climbs while it is still. A held finger is never quite still, so it has moved
     only once it is further than FEEL_HEAT.move from where it last was */
  feel(x, y, t) {
    const per = W / this.frame.sw / this.view.z, at = this.stood;
    if (at && Math.hypot(x - at[0], y - at[1]) < FEEL_HEAT.move * per) return;
    if (at) this.app.heatMoves(t);
    this.stood = [x, y];
  }

  /* one point of the line: straight to the stroke, or through steady first */
  lay(x, y, t) {
    this.feel(x, y, t);
    const pts = this.calm ? this.calm.push(x, y, t) : [[x, y, t]];
    for (const q of pts) this.app.addPoint(q[0], q[1], q[2]);
    if (this.calm) this.waitForPause();
  }

  /* the pen stops but stays down: what steady was holding back lands at the tip, so he always sees what he drew */
  waitForPause() {
    clearTimeout(this.pauseT);
    this.pauseT = setTimeout(() => this.catchUp(), FEEL.steadyPauseMs);
  }
  catchUp() {
    if (!this.calm || this.pid === undefined) return;
    for (const q of this.calm.flush()) this.app.addPoint(q[0], q[1], q[2]);
    this.app.request();
  }

  /* the lift (α0.8): what was held back lands at the tip, and with the whole line known it settles, by a quarter of a
     millimetre at most (DB.pen.steady.settle). The mesh keeps its path: its strands are already hung on it;
     so does heat: it is already warm where it lies (α1.0) */
  settleLine() {
    const app = this.app;
    for (const q of this.calm.flush()) app.addPoint(q[0], q[1], q[2]);
    if (app.live && !['mesh', 'heat'].includes(app.live.tool)) app.relay(this.calm.whole());
  }

  /* a line begun by a hand is taken back, as if it never started */
  takeBack() {
    const id = this.pid;
    this.pid = undefined;            /* first, so a lost-capture event for this pointer can never lay the line after all */
    this.calm = null;
    try {
      this.canvas.releasePointerCapture(id);
    } catch (err) { /* already gone */ }
    this.app.cancelStroke();
    this.dark(false);
  }

  /* the short word under the switch goes again */
  clearNote() {
    this.note = null;
    this.render();
  }

  /* pen mode on or off: remembered on this phone; a short word says which, then goes */
  togglePen() {
    this.pen = !this.pen;
    this.opts.setSetting('pen', this.pen);
    this.showNote(this.pen ? 'pen mode' : 'finger mode', 'switch');
  }

  /* ---------- the colour scoop: touch the picture, the drop above your finger shows the colour, lift to take it ---------- */
  scoopDown(e, map) {
    if (this.scooping !== undefined) return;
    this.scooping = e.pointerId;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* already gone */ }
    this.app.scoopBegin();     /* nothing changes the picture while scooping: put it together once */
    this.scoopMove(e, map);
  }
  scoopMove(e, map) {
    const [x, y] = map(e), r = this.svg.getBoundingClientRect();
    this.scoopPt = { x: e.clientX - r.left, y: e.clientY - r.top, c: this.app.scoop(x, y) };
    this.soon();
  }
  scoopUp(e, lifted) {
    this.scooping = undefined;
    const pt = this.scoopPt; this.scoopPt = null;
    if (lifted && pt) {
      this.takeColour(pt.c);
      this.scooped = pt.c;
      this.app.scheduleSave();
    }
    this.setMode('rest');
    this.app.request();
  }
  scoopLayer() {
    const pt = this.scoopPt, T = this.T();
    if (!pt) {
      const t = el('text', { x: this.vw / 2, y: this.vt + 92, 'font-size': 13, fill: T.text, 'text-anchor': 'middle' }, this.svg);
      t.textContent = 'touch the colour you want';
      return;
    }
    const g = el('g', { 'pointer-events': 'none' }, this.svg);
    const lift = 74, R = 30, x = pt.x, y = Math.max(this.vt + lift + R + 8, pt.y) - lift;
    const ring = lampOf(mix(pt.c === '#000000' ? DB.lamp.catch : pt.c, '#ffffff', 0.35));
    /* the drop hangs over the finger, its point aimed at the spot it reads */
    const d = `M${x} ${y + R + 26} C${x - 10} ${y + R + 12} ${x - R} ${y + R * 0.7} ${x - R} ${y} A${R} ${R} 0 1 1 ${x + R} ${y} C${x + R} ${y + R * 0.7} ${x + 10} ${y + R + 12} ${x} ${y + R + 26}Z`;
    el('path', { d, fill: '#000', 'fill-opacity': 0.6, transform: 'translate(0 3)', filter: 'url(#gWide)' }, g);
    el('path', { d, fill: pt.c, stroke: ring, 'stroke-width': 1.6, filter: 'url(#gTight)' }, g);
    el('circle', { cx: pt.x, cy: pt.y, r: 7, fill: 'none', stroke: DB.lamp.catch, 'stroke-width': 1.4, filter: 'url(#gSoft)' }, g);
  }

  /* pen mode (α0.4.4): a resting hand never presses a menu row, whether it lands as a palm or spreads into one */
  palmProof(panel) {
    let palm = false;
    panel.addEventListener('pointerdown', e => {
      palm = this.pen && isPalm(e);
    }, true);
    for (const t of ['pointermove', 'pointerup']) {
      panel.addEventListener(t, e => {
        palm = palm || (this.pen && isPalm(e));
      }, true);
    }
    panel.addEventListener('click', e => {
      if (!palm) return;
      e.stopPropagation();
      e.preventDefault();
    }, true);
  }

  /* a drag that survives the chamber being redrawn under it. In pen mode a resting hand never starts one, and a contact
     that spreads into a hand puts the value back (back, α0.4.4) */
  drag(e, onMove, onEnd, back) {
    e.preventDefault(); e.stopPropagation();
    if (this.pid !== undefined || (this.pen && isPalm(e))) return;
    const id = e.pointerId;
    const stop = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    const mv = ev => {
      if (ev.pointerId !== id) return;
      ev.preventDefault();
      if (this.pen && isPalm(ev)) {
        stop();
        if (back) back();
        return;
      }
      onMove(ev);
    };
    const up = ev => {
      if (ev.pointerId !== id) return;
      stop();
      if (onEnd) onEnd(ev);
    };
    window.addEventListener('pointermove', mv, { passive: false });
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    onMove(e);
  }

  /* a press that tells a tap from a hold. handOff (the shelf's and the rim's lamps, pen mode): a press that slides more than a tap
     would is a line, not a tap. It is handed to the canvas from where it began, so writing over the shelf draws
     instead of silently switching the pen (his test, 19 Dec 2026). */
  press(node, onTap, onHold, handOff, slop) {
    let timer = 0, held = false, down = false, x0 = 0, y0 = 0;
    const lift = e => {
      clearTimeout(timer);
      /* slop (the rim, α0.3): a press that wandered past a tap's reach is not a tap, wherever it lifts */
      const strayed = slop && Math.hypot(e.clientX - x0, e.clientY - y0) > FEEL.tapSlop;
      if (down && !held && onTap && !strayed) onTap(e);
      down = false;
    };
    node.style.pointerEvents = 'all';
    node.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      if (this.pid !== undefined) return;     /* a second finger or a palm while drawing touches nothing */
      if (this.pen && isPalm(e)) return;      /* a resting hand never presses a lamp */
      if (this.mixing) return;                /* nor a second finger while a colour is slid (α0.7) */
      held = false;
      down = true;
      this.lux.endHome();                     /* touched on the way in from the home: the chamber is simply there */
      this.lux.press(node.dataset.hit);
      x0 = e.clientX;
      y0 = e.clientY;
      if (onHold) timer = setTimeout(() => {
        if (this.pid !== undefined) return;      /* a line is under way: a finger resting on a lamp opens nothing under it (α0.5) */
        held = true;
        /* the lift that ends a hold is not a tap, wherever it lands after the chamber is redrawn */
        const id = e.pointerId;
        const eat = ev => { if (ev.pointerId === id) { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener('pointerup', eat, true); } };
        window.addEventListener('pointerup', eat, true);
        onHold(e);
      }, FEEL.holdMs);
      if (handOff && this.pen && this.mode === 'rest') this.watchSlide(e, () => { clearTimeout(timer); down = false; });
      this.watchLift(e.pointerId, node, lift);
    });
    node.addEventListener('pointerup', e => {
      e.stopPropagation(); e.preventDefault();
      lift(e);
    });
    node.addEventListener('pointerleave', () => clearTimeout(timer));
    node.addEventListener('pointercancel', () => clearTimeout(timer));
  }

  /* the chamber can be drawn again between a press and its lift (a pen's name running out does it): the lamp pressed is gone
     by then, its lift was lost and its hold still fired. The lift is watched for from outside too (α0.6) */
  watchLift(id, node, lift) {
    const up = e => {
      if (e.pointerId !== id) return;
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      if (node.isConnected || e.type === 'pointercancel') return;
      e.stopPropagation();
      lift(e);
    };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }

  /* a press on a lamp that slides past a tap's reach becomes a line from where the press began */
  watchSlide(down, cancelPress) {
    const id = down.pointerId, x0 = down.clientX, y0 = down.clientY;
    const stopWatching = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', stopWatching, true);
      window.removeEventListener('pointercancel', stopWatching, true);
    };
    const move = ev => {
      if (ev.pointerId !== id || Math.hypot(ev.clientX - x0, ev.clientY - y0) <= FEEL.tapSlop) return;
      stopWatching();
      cancelPress();
      this.beginLine(down);
      const [x, y] = this.map(ev);
      this.lay(x, y, ev.timeStamp);
      this.app.request();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', stopWatching, true);
    window.addEventListener('pointercancel', stopWatching, true);
  }

  /* a short word that says what just changed, then goes: under the switch, above the Core for the pens, or under the link lamp */
  showNote(text, at, ms) {
    this.note = { text, at };
    clearTimeout(this.noteT);
    this.noteT = setTimeout(() => this.clearNote(), ms || FEEL.noteMs);
    this.render();
  }

  /* ---------- drawing the chamber ---------- */
  render() {
    const svg = this.svg;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    this.gid = 0;
    this.scene = { lamps: [], beads: [], strings: null, wheel: null };
    this.defs = el('defs', {}, svg);
    this.glow('gTight', 2.2, 0.9); this.glow('gWide', 7, 0.55); this.glow('gSoft', 1.2, 0.6);
    this.grainFilter();
    const app = this.app, p = app.piece, c = inkOf(p);
    const penLamp = darkest(c) ? DB.lamp.catch : lampOf(c);
    document.documentElement.style.setProperty('--pen', penLamp);
    document.documentElement.style.setProperty('--pen-text', lampOf(mix(penLamp, '#ffffff', 0.45)));
    this.shade();
    this.top();
    const m = this.mode;
    /* the basin draws into its own group, so the lever can slide all of it away (α0.4.2) */
    const basin = el('g', { class: 'basin', 'data-basin': '1' }, svg);
    /* lowered, the basin still shows for anything opened from it and for the guide's tour */
    const up = !this.lowered || m !== 'rest' || (this.guide && this.guide.tour);
    if (up || this.lux.ok) {
      this.svg = basin;
      try {
        this.drawBasin(basin, c, m);
        if (!up) basin.replaceChildren();        /* its lamps are told to the light, which slides them away; nothing stays to press */
      } finally {
        this.svg = svg;
      }
    }
    if (m === 'rest' && !(this.guide && this.guide.tour && this.lowered)) this.lever(basin);
    if (this.guide && this.guide.tour) this.pinchSign(m);   /* the guide's zoom step points at a sign of the pinch */
    if (this.sliding) basin.style.transform = `translateY(${this.sliding}px)`;   /* a redraw mid-slide keeps the slide */
    if (m === 'scoop') this.scoopLayer();
    if (!up && this.note && this.note.at === 'shelf') this.shelfNote();      /* the basin pulled down: its words still show (α0.7) */
    this.zoomWord();
    this.keepLine();
    this.panels();
    if (this.guide) this.guide.follow();
    this.swash.hidden = m !== 'strings';
    this.stepBack(['layers', 'save', 'link'].includes(m));
    this.light();
    if (app.link) app.link.changed();     /* α0.4: the pen, its colour and its strings follow on the PC */
  }

  /* everything the chamber's light has to show, handed over at the end of every render (α0.6). The veil is the cloth of
     Shadow climbing over the drawing: all the way behind a pen's strings and the guide, just past the outer arc behind the
     colours */
  light() {
    const c = inkOf(this.app.piece), m = this.mode, black = darkest(c), whole = this.core.y - this.vt + 160;
    const over = this.scene.wheel && !this.land ? this.core.y - this.scene.wheel.head + 90 : 330;      /* past the circle (α0.7) */
    const veil = m === 'strings' || m === 'guide' ? 1 : m === 'colours' || m === 'ramp' ? Math.min(1, over / whole) : 0;
    const hidden = this.lowered && m === 'rest' && !(this.guide && this.guide.tour);
    this.lux.set(Object.assign(this.scene, {
      vw: this.vw, vh: this.vh, top: this.vt, seam: this.basin, veil, photo: !!this.app.under(), sliding: !!this.mixing,
      ink: black ? DB.lamp.catch : lampOf(c), dark: black,
      core: { x: this.core.x, y: this.core.y, r: m === 'colours' || m === 'ramp' ? 12 : 9 },
      drop: this.sliding ? this.sliding + 10 : hidden ? this.vh - this.edgeY() + 30 : 0
    }));
  }

  /* one lamp for the chamber's light; true when it takes it, false when this screen has to draw the lamp itself */
  lamp(id, kind, at, r, more) {
    this.scene.lamps.push(Object.assign({ id, kind, x: at.x, y: at.y, r, alpha: 1 }, more));
    return this.lux.ok;
  }

  /* what opens with words in it lets the cloth climb first: its words come up a moment after (α0.6). Only on opening, never
     while he slides something in it */
  entering(into, draw) {
    const root = this.svg;
    this.svg = el('g', { class: this.shown !== this.mode && !this.lux.still ? 'enter' : null }, into);
    draw();
    this.svg = root;
  }

  /* the basin: the pens on its slope, the seam, the rim, the Core and what opens from it */
  drawBasin(basin, c, m) {
    const p = this.app.piece;
    const shelfOp = m === 'rest' ? 1 : m === 'strings' ? 0.16 : m === 'colours' ? 0.18 : m === 'ramp' ? 0.12 : m === 'scoop' ? 0.1 : 0.25;
    const shelf = el('g', { opacity: shelfOp }, basin);
    for (const t of this.tools) this.tool(t, t.id === lampFor(p.tool), c, shelf, m === 'rest' || m === 'layers' || m === 'save' || m === 'guide');
    this.shelfEdge(c, m);
    this.rimLamps(m);
    if (m === 'colours' || m === 'ramp') this.colours();
    this.drawCore(c, m === 'colours' || m === 'ramp');
    if (this.note && this.note.at === 'shelf' && m === 'rest') this.shelfNote();
    if (m === 'strings') this.entering(basin, () => this.strings());
  }

  /* ---------- the lever (α0.4.2, his ask: "a lever to pull down the lower ui … it's very awkward trying to draw over
     it"; his pick: a small handle stays). A short lit bar on the seam's crest: pull it down (or tap it) and the whole
     basin slides off the bottom; the bar waits at the bottom edge, and pulling it up (or a tap) brings the basin back. */
  lever(basin) {
    const low = this.lowered, x = this.core.x;
    /* just under the seam's crest, so the drawing above stays black */
    const y = low ? this.vb - DB.lever.low : this.edgeY() + DB.lever.drop;
    const ink = inkOf(this.app.piece), lampC = ink === '#000000' ? DB.lamp.dim : lampOf(ink);
    const g = el('g', { 'data-hit': 'lever', 'aria-label': low ? 'bring the basin back' : 'pull the basin down' }, this.svg);
    el('rect', { x: x - DB.lever.w / 2, y: y - 1.5, width: DB.lever.w, height: 3, rx: 1.5, fill: lampOf(mix(lampC, '#ffffff', 0.3)), filter: 'url(#gTight)' }, g);
    /* its touch box reaches up over the crest (the drawing's side) and stops where the lamps' reach begins; lowered it
       reaches up from the bottom edge */
    const hy = low ? this.vb - DB.lever.hitH : this.edgeY() + DB.basinClear - DB.lever.hitH;
    const hit = el('rect', { x: x - DB.lever.hitW / 2, y: hy, width: DB.lever.hitW, height: DB.lever.hitH, fill: 'transparent' }, g);
    hit.style.pointerEvents = 'all';
    let y0 = null, x0 = 0, down0 = null, done = false;
    hit.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      if (this.pid !== undefined || (this.pen && isPalm(e))) return;
      y0 = e.clientY;
      x0 = e.clientX;
      down0 = e;
      done = false;
      try {
        hit.setPointerCapture(e.pointerId);
      } catch (err) { /* already gone */ }
    });
    hit.addEventListener('pointermove', e => {
      if (y0 === null || done) return;
      const dy = e.clientY - y0, dx = e.clientX - x0;
      if ((!low && dy > DB.lever.pull) || (low && dy < -DB.lever.pull)) {
        done = true;
        this.setLowered(!low, basin);
      } else if (this.mode === 'rest' && Math.hypot(dx, dy) > FEEL.tapSlop && (low ? dy > -2 : dy < 2)) {
        /* not a pull: a line begun on the box, so the box never eats a stroke */
        done = true;
        try {
          hit.releasePointerCapture(e.pointerId);
        } catch (err) { /* already gone */ }
        this.beginLine(down0);
        const [px, py] = this.map(e);
        this.lay(px, py, e.timeStamp);
        this.app.request();
        this.lineFromLever = e.pointerId;
      }
    });
    hit.addEventListener('pointerup', e => {
      e.stopPropagation(); e.preventDefault();
      if (y0 !== null && !done && Math.abs(e.clientY - y0) <= FEEL.tapSlop) this.setLowered(!low, basin);
      y0 = null;
    });
    hit.addEventListener('pointercancel', () => (y0 = null));
  }
  setLowered(down, basin) {
    const drop = this.vh - this.edgeY() + 20;
    this.lux.slide(down ? drop + 10 : 0);
    const slide = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (down) {
      if (slide && basin) {
        basin.style.transition = `transform ${DB.lever.ms}ms ease-in`;
        basin.style.transform = `translateY(${drop}px)`;
        this.sliding = drop;
      }
      setTimeout(() => {
        this.sliding = 0;
        this.applyLowered(true);
      }, slide ? DB.lever.ms : 0);
    } else {
      this.applyLowered(false);
      const b = this.svg.querySelector('[data-basin]');
      if (slide && b) {
        b.style.transform = `translateY(${drop}px)`;
        void b.getBoundingClientRect();
        b.style.transition = `transform ${DB.lever.ms}ms ease-out`;
        b.style.transform = 'translateY(0)';
      }
    }
  }
  applyLowered(v) {
    this.lowered = v;
    this.opts.setSetting('lowered', v);
    this.render();
  }

  /* the fine grain in a membrane's face: noise turned into specks of the teal, kept faint (REAL LUX, α0.3) */
  grainFilter() {
    const f = el('filter', { id: 'grain', x: 0, y: 0, width: 1, height: 1 }, this.defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.9, numOctaves: 2, seed: 7, stitchTiles: 'stitch', result: 'n' }, f);
    el('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0.39  0 0 0 0 0.72  0 0 0 0 0.75  0 0 0 1.6 -0.75', result: 'g' }, f);
    el('feComposite', { in: 'g', in2: 'SourceGraphic', operator: 'in' }, f);
  }

  soon() { if (!this.soonT) this.soonT = requestAnimationFrame(() => { this.soonT = 0; this.render(); }); }

  glow(id, sd, op) {
    const f = el('filter', { id, filterUnits: 'userSpaceOnUse', x: -100, y: -100, width: this.vw + 200, height: this.vh + 200 }, this.defs);
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: sd, result: 'b' }, f);
    const t = el('feComponentTransfer', { in: 'b', result: 'b2' }, f);
    el('feFuncA', { type: 'linear', slope: op }, t);
    const mg = el('feMerge', {}, f);
    el('feMergeNode', { in: 'b2' }, mg); el('feMergeNode', { in: 'SourceGraphic' }, mg);
  }

  /* Shadow pools where the lamps sit (DESIGN.md rule 5), and REAL LUX's depth (α0.3, rule 15): outside the drawing,
     the floor under the basin falls away from the Core, tinted by the pen's colour at its very lowest, and the ceiling
     over the top row falls away in the deep teal. Both fade to nothing at the canvas's edge, so the drawing keeps its
     pure black, and the chamber relights when the colour changes. */
  shade() {
    const fl = el('linearGradient', { id: 'floor', x1: 0, y1: 0, x2: 0, y2: 1 }, this.defs);
    el('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0 }, fl);
    el('stop', { offset: 0.55, 'stop-color': '#000', 'stop-opacity': 0.72 }, fl);
    el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.9 }, fl);
    if (!this.lowered && !this.lux.ok) el('rect', { x: 0, y: this.vb - 210, width: this.vw, height: this.vh - (this.vb - 210), fill: 'url(#floor)', 'pointer-events': 'none' }, this.svg);
    const tp = el('linearGradient', { id: 'ceil', x1: 0, y1: 1, x2: 0, y2: 0 }, this.defs);
    el('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0 }, tp);
    el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.8 }, tp);
    el('rect', { x: 0, y: this.vt - 10, width: this.vw, height: 86, fill: 'url(#ceil)', 'pointer-events': 'none' }, this.svg);
    this.depth();
  }

  /* the two bands outside the story frame: the basin's floor and the chamber's ceiling */
  depth() {
    const X = DB.realLux, f = this.frame, c = inkOf(this.app.piece);
    const tint = c === '#000000' ? DB.lamp.dim : lampOf(c);
    const lowY = f.y + f.h;
    if (this.vh - lowY > 2 && !this.lowered && !this.lux.ok) {
      const g = el('radialGradient', { id: 'basinFloor', gradientUnits: 'userSpaceOnUse', cx: this.core.x, cy: this.vh, r: this.vw * 0.62 }, this.defs);
      el('stop', { offset: 0, 'stop-color': tint, 'stop-opacity': X.floor }, g);
      el('stop', { offset: 0.45, 'stop-color': mix(tint, X.deep, 0.6), 'stop-opacity': X.floor * 0.45 }, g);
      el('stop', { offset: 1, 'stop-color': X.deep, 'stop-opacity': 0 }, g);
      const fade = el('linearGradient', { id: 'floorFade', x1: 0, y1: 0, x2: 0, y2: 1 }, this.defs);
      el('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0 }, fade);
      el('stop', { offset: 0.5, 'stop-color': '#000', 'stop-opacity': 1 }, fade);
      const m = el('mask', { id: 'floorMask', maskContentUnits: 'userSpaceOnUse', style: 'mask-type: alpha' }, this.defs);
      el('rect', { x: 0, y: lowY, width: this.vw, height: this.vh - lowY, fill: 'url(#floorFade)' }, m);
      el('rect', { x: 0, y: lowY, width: this.vw, height: this.vh - lowY, fill: 'url(#basinFloor)', mask: 'url(#floorMask)', 'pointer-events': 'none', 'data-lux': 'floor' }, this.svg);
    }
    if (f.y > 2) {
      const g = el('linearGradient', { id: 'luxCeil', x1: 0, y1: 0, x2: 0, y2: 1 }, this.defs);
      el('stop', { offset: 0, 'stop-color': X.deep, 'stop-opacity': X.ceiling }, g);
      el('stop', { offset: 1, 'stop-color': X.deep, 'stop-opacity': 0 }, g);
      el('rect', { x: 0, y: 0, width: this.vw, height: f.y, fill: 'url(#luxCeil)', 'pointer-events': 'none', 'data-lux': 'ceiling' }, this.svg);
    }
  }

  /* the shelf's edge (α0.2), now the basin's seam (α0.3): an arc round the Core, lit by it at its middle and cooling
     toward the walls, so he can always tell where the lamps' ground begins. A tap below it reaches a lamp; in pen mode a
     line that starts on a lamp and slides is still a line. */
  shelfEdge(c, m) {
    const B = this.basin, lampC = c === '#000000' ? DB.lamp.dim : lampOf(c);
    const x0 = 6, x1 = this.vw - 6, top = this.basinY(B.x);
    const id = 'edge' + (this.gid++);
    const g = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: x0, y1: top, x2: x1, y2: top }, this.defs);
    el('stop', { offset: 0, 'stop-color': DB.lamp.off, 'stop-opacity': 0 }, g);
    el('stop', { offset: 0.5, 'stop-color': mix(lampC, DB.lamp.off, 0.55) }, g);
    el('stop', { offset: 1, 'stop-color': DB.lamp.off, 'stop-opacity': 0 }, g);
    const op = this.lux.ok ? 0 : m === 'rest' || m === 'strings' ? 0.9 : 0.35;    /* the light draws the lip itself (α0.6) */
    const d = `M${x0} ${this.basinY(x0)} A${B.rx} ${B.ry} 0 0 1 ${x1} ${this.basinY(x1)}`;
    el('path', { d, stroke: `url(#${id})`, 'stroke-width': 1, fill: 'none', 'stroke-opacity': op, filter: 'url(#gSoft)', 'data-edge': '1' }, this.svg);
  }

  /* where the basin's seam is highest: straight above the Core */
  edgeY() {
    return Math.round(this.basinY(this.core.x));
  }

  /* the pen just picked, named for a moment above the Core */
  shelfNote() {
    const t = el('text', { x: this.core.x, y: this.edgeY() - 12, 'font-size': 12, fill: DB.lamp.catch, 'text-anchor': 'middle', 'pointer-events': 'none' }, this.svg);
    t.textContent = this.note.text;
  }

  /* REAL LUX (α0.3): a lamp is black glass with a satin face. Its body is matte, and the side facing the Core
     carries one sharp catch of its light: the paint stays the body's colour across the far side, then turns to the
     catch over a short step (DB.realLux.catchFrom → catchTo of the way across, toward the Core). */
  coreLit(x, y, base, lit) {
    const id = 'cl' + (this.gid++), X = DB.realLux;
    const dx = this.core.x - x, dy = this.core.y - y, L = Math.hypot(dx, dy) || 1;
    const g = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: x - dx / L * 14, y1: y - dy / L * 14, x2: x + dx / L * 14, y2: y + dy / L * 14 }, this.defs);
    el('stop', { offset: 0, 'stop-color': mix(base, '#000000', 0.25) }, g);
    el('stop', { offset: X.catchFrom, 'stop-color': base }, g);
    el('stop', { offset: X.catchTo, 'stop-color': lit }, g);
    el('stop', { offset: 1, 'stop-color': lit }, g);
    return `url(#${id})`;
  }

  drawCore(c, big) {
    const g = el('g', {}, this.svg);
    const r = big ? 12 : 9, x = this.core.x, y = this.core.y;
    const lampC = c === '#000000' ? DB.lamp.dim : lampOf(c);
    c = c === '#000000' ? c : lampC;
    if (!this.lux.ok) this.drawnCore(g, x, y, r, c, lampC);
    /* its touch reaches down over its word, so the word can be pressed too (α0.7) */
    const hit = el('circle', { cx: x, cy: y + 9, r: 33, fill: 'transparent', 'data-hit': 'core' }, g);
    this.press(hit, () => this.setMode(this.mode === 'colours' || this.mode === 'ramp' ? 'rest' : 'colours'), null, true);
    /* what it opens, in a word (α0.7: "how was i supposed to know"): lit with the lamps, gone while anything is open */
    if (this.mode === 'rest') el('text', { x, y: y + 37, 'font-size': 12, fill: this.T().text, 'text-anchor': 'middle', 'pointer-events': 'none', 'data-word': 'colours' }, g).textContent = 'colours';
  }

  /* the Core drawn plain, for a screen without the chamber's light */
  drawnCore(g, x, y, r, c, lampC) {
    el('circle', { cx: x, cy: y, r: r + 9, fill: 'none', stroke: lampC, 'stroke-opacity': 0.22, 'stroke-width': 1, filter: 'url(#gSoft)' }, g);
    el('circle', { cx: x, cy: y, r: r + 2, fill: lampC, 'fill-opacity': 0.35, filter: 'url(#gWide)' }, g);
    el('circle', { cx: x, cy: y, r, fill: c, stroke: c === '#000000' ? DB.lamp.dim : 'none', filter: 'url(#gTight)' }, g);
    el('circle', { cx: x, cy: y, r: r * 0.45, fill: c === '#000000' ? '#000000' : lampOf(mix(c, '#ffffff', 0.62)) }, g);
  }

  tool(t, active, c, parent, live) {
    const g = el('g', { transform: `translate(${t.x} ${t.y}) scale(${DB.shelf.scale}) translate(${-t.x} ${-t.y})` }, parent);
    const lampC = c === '#000000' ? DB.lamp.catch : lampOf(c);
    const base = active ? mix(lampC, '#000000', 0.25) : DB.lamp.off;
    const lit = active ? lampOf(mix(lampC, '#ffffff', 0.35)) : DB.lamp.catch;
    const paint = this.coreLit(t.x, t.y, base, lit);
    const f = active ? 'url(#gTight)' : 'url(#gSoft)';
    const x = t.x, y = t.y, op = this.mode === 'strings' && active && !this.land ? 1 : Number(parent.getAttribute('opacity'));
    if (this.lamp('tool-' + t.id, t.id, t, 18, { on: active, lights: true, rides: true, alpha: op, vary: t.id === 'blend' && active ? 1 : 0 })) {
      /* the chamber's light draws it (α0.6); what follows is the plain drawing for a screen without it */
    } else if (t.id === 'pencil') {
      el('path', { d: `M${x - 9} ${y + 9} L${x + 7} ${y - 7} L${x + 10} ${y - 4} L${x - 6} ${y + 12} Z`, fill: paint, filter: f }, g);
    } else if (t.id === 'glow') {
      el('path', { d: `M${x - 10} ${y + 10} L${x + 10} ${y - 10}`, stroke: paint, 'stroke-width': 3, 'stroke-linecap': 'round', filter: active ? 'url(#gWide)' : 'url(#gSoft)' }, g);
      el('path', { d: `M${x - 10} ${y + 10} L${x + 10} ${y - 10}`, stroke: active ? lampOf(mix(lampC, '#ffffff', 0.6)) : DB.lamp.dim, 'stroke-width': 1, 'stroke-linecap': 'round' }, g);
    } else if (t.id === 'mesh') {
      const d = [];
      for (let i = -2; i <= 2; i++) d.push(`M${x - 11} ${y + i * 4 - 3} Q${x} ${y + i * 4 + 4} ${x + 11} ${y + i * 4 - 2}`);
      for (let i = -2; i <= 2; i++) d.push(`M${x + i * 4 - 2} ${y - 11} Q${x + i * 4 + 3} ${y} ${x + i * 4 - 1} ${y + 11}`);
      el('path', { d: d.join(' '), stroke: paint, 'stroke-width': 1.1, fill: 'none', filter: f }, g);
    } else if (t.id === 'blend') {
      /* the blend brush (α0.4.2): two drops of light running into each other */
      const id = 'bl' + (this.gid++), gr = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: x - 11, y1: y, x2: x + 11, y2: y }, this.defs);
      el('stop', { offset: 0, 'stop-color': active ? lampOf(mix(lampC, '#ffffff', 0.2)) : DB.lamp.catch, 'stop-opacity': 0.95 }, gr);
      el('stop', { offset: 1, 'stop-color': active ? DB.lamp.catch : DB.lamp.off, 'stop-opacity': 0.95 }, gr);
      el('circle', { cx: x - 4, cy: y, r: 7, fill: `url(#${id})`, filter: f, opacity: 0.75 }, g);
      el('circle', { cx: x + 4, cy: y, r: 7, fill: 'none', stroke: paint, 'stroke-width': 1.3, filter: f }, g);
    } else if (t.id === 'shadow') {
      /* the crescent as its own shape (α0.3): a disc's worth of moon, thick at its back, thinning to two tips. It was a
         ring with a black disc laid over it, which showed as a black ball over the teal background (his test, 20 Dec). */
      const moon = `M${x + 8.07} ${y + 5.9} A10 10 0 1 1 ${x - 3.41} ${y - 9.4} A9.6 9.6 0 1 0 ${x + 8.07} ${y + 5.9} Z`;
      el('path', { d: moon, fill: paint, filter: f }, g);
    } else {
      el('circle', { cx: x, cy: y, r: 9, fill: 'none', stroke: paint, 'stroke-width': 1.4, 'stroke-dasharray': '2.5 3', filter: f }, g);
    }
    const own = this.app.settings(t.id), tip = own.guest || tipOf(t.id, own);
    if (tip) this.tipMark(tip, x + 9, y - 10, 4.6, paint, g);       /* the lamp shows it holds a shape (α0.5) */
    if (live) {
      const hit = el('circle', { cx: x, cy: y, r: DB.shelf.target / 2 / DB.shelf.scale, fill: 'transparent', 'data-hit': 'tool-' + t.id }, g);
      this.press(hit,
        () => {
          this.takePen(t.id);
          this.mode = 'rest';
          this.showNote(penName(this.app.piece), 'shelf');
        },
        () => {
          this.takePen(t.id);
          this.setMode('strings');
        },
        true);
    }
  }

  /* the pen on a lamp into his hand: the guest that was last used there, or the lamp's own (α1.0) */
  takePen(lamp) {
    this.app.piece.tool = this.app.settings(lamp).guest || lamp;
    this.app.scheduleSave();
  }

  /* a colour for the pen in hand. The heat pen has its own, apart from the other pens': heat in that colour (α1.2; until then asking
     for one put the glow pen back in his hand: "If I choose anything other than orange, it goes off") */
  takeColour(c) {
    const p = this.app.piece;
    if (p.tool !== 'heat') p.color = c;
    else if (!dark(c)) p.tools.heat.of = c;      /* black is no heat: scooped, he keeps the one he had */
  }

  icon(d, x, y, colour, opts = {}, parent = this.svg) {
    el('path', Object.assign({ d, stroke: colour, 'stroke-width': 1.6, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: 'url(#gSoft)' }, opts), parent);
  }

  /* the top row (α0.3): only what is rare stays up here: the guide, the menu tone, save */
  top() {
    const ty = this.vt + 30, vw = this.vw, off = DB.lamp.dim;
    const b = { x: this.sl + 30, y: ty }, M = { x: vw / 2, y: ty };
    const S = { x: vw - this.sr - 30, y: ty }, K = { x: vw - this.sr - 82, y: ty }, F = { x: this.sl + 82, y: ty };
    const calm = this.mode === 'strings' || this.mode === 'colours' || this.mode === 'ramp' ? 0.4 : 1;
    this.lamp('guide', 'guide', b, 13, { vary: this.mode === 'guide' ? 1 : 0, alpha: calm });
    this.lamp('save', 'save', S, 13, { vary: this.mode === 'save' ? 0.6 : 0, alpha: calm });
    if (!this.lamp('tone', 'tone', M, 13, { vary: this.tone === 'dusk' ? 1 : 0, alpha: calm })) this.drawnTop(b, M, S, off);
    this.linkLamp(K);
    this.photoLamp(F, calm);
    const hits = [
      [K, 'link', () => this.setMode(this.mode === 'link' ? 'rest' : 'link')],
      [b, 'guide', () => {
        this.page = null;
        this.setMode(this.mode === 'guide' ? 'rest' : 'guide');
      }],
      [M, 'tone', () => { this.tone = this.tone === 'deep' ? 'dusk' : 'deep'; this.opts.setSetting('tone', this.tone); this.applyTone(); this.render(); }],
      [S, 'save', () => this.openSave()],
      [F, 'photo', () => this.setMode(this.mode === 'photo' ? 'rest' : 'photo'), () => this.app.photo.toggle()]
    ];
    for (const [pt, name, fn, held] of hits) {
      const hit = el('rect', { x: pt.x - 22, y: pt.y - 22, width: 44, height: 44, fill: 'transparent', 'data-hit': name }, this.svg);
      this.press(hit, fn, held);
    }
    if (this.mode !== 'rest' && this.lux.ok) return;     /* an open menu or a pen's room has the left edge to itself (α0.6) */
    /* view brightness: one seam on the left edge, dims his screen and never the file */
    const viewH = this.vb - this.vt;
    const bx = this.sl + 9, b1 = this.vt + viewH * 0.36, b2 = this.vt + viewH * 0.56;
    const bv = b2 - (b2 - b1) * ((this.app.r.bright - 0.25) / 0.75);
    el('path', { d: `M${bx} ${b1} V${b2}`, stroke: DB.lamp.off, 'stroke-width': 1.5, 'stroke-linecap': 'round' }, this.svg);
    el('path', { d: `M${bx} ${bv} V${b2}`, stroke: DB.lamp.dim, 'stroke-width': 1.5, 'stroke-linecap': 'round' }, this.svg);
    el('circle', { cx: bx, cy: bv, r: 3, fill: DB.lamp.catch, 'fill-opacity': 0.8, filter: 'url(#gSoft)' }, this.svg);
    const seam = el('rect', { x: this.sl, y: b1 - 14, width: 24, height: b2 - b1 + 28, fill: 'transparent', 'data-hit': 'brightness' }, this.svg);
    seam.style.pointerEvents = 'all';
    const set = e => {
      const v = Math.max(0, Math.min(1, (b2 - e.clientY) / (b2 - b1)));
      this.app.r.bright = 0.25 + 0.75 * v;
      this.app.changed(false);
    };
    seam.addEventListener('pointerdown', e => {
      const was = this.app.r.bright;
      const keep = () => {
        this.opts.setSetting('bright', this.app.r.bright);
        this.render();
      };
      this.drag(e, set, keep, () => {
        this.app.r.bright = was;
        this.app.changed(false);
        this.render();
      });
    });
  }

  /* the book, the half moon and the save arrow drawn plain, for a screen without the chamber's light */
  /* the photo's lamp (α1.1), a small frame: lit while the photo shows. Tap it for its menu, hold it to put the photo out and back.
     Until he has used it once, it says what it is */
  photoLamp(F, calm) {
    const photo = this.app.photo, lit = !!(photo && photo.lie());
    if (!this.lamp('photo', 'photo', F, 13, { on: lit, vary: 0, alpha: calm })) {
      const d = `M${F.x - 10} ${F.y - 8} H${F.x + 10} V${F.y + 8} H${F.x - 10} Z M${F.x - 8} ${F.y + 6} L${F.x - 2} ${F.y - 1} L${F.x + 3} ${F.y + 4} M${F.x + 3} ${F.y - 3} h3`;
      this.icon(d, 0, 0, lit ? 'var(--pen)' : this.mode === 'photo' ? DB.lamp.catch : DB.lamp.dim);
    }
    if (this.mode !== 'rest' || this.opts.getSetting('photo-met', false)) return;
    el('text', { x: F.x, y: F.y + 32, 'font-size': 12, fill: this.T().text, 'text-anchor': 'middle', 'pointer-events': 'none', 'data-word': 'photo' }, this.svg).textContent = 'photo';
  }

  drawnTop(b, M, S, off) {
    /* the book: the guide and the feedback box */
    this.icon(`M${b.x} ${b.y - 6} V${b.y + 8} M${b.x} ${b.y - 6} Q${b.x - 5} ${b.y - 9} ${b.x - 10} ${b.y - 7} V${b.y + 7} Q${b.x - 5} ${b.y + 5} ${b.x} ${b.y + 8} M${b.x} ${b.y - 6} Q${b.x + 5} ${b.y - 9} ${b.x + 10} ${b.y - 7} V${b.y + 7} Q${b.x + 5} ${b.y + 5} ${b.x} ${b.y + 8}`, 0, 0, this.mode === 'guide' ? DB.lamp.catch : off);
    /* the half moon: menu tone */
    el('circle', { cx: M.x, cy: M.y, r: 8, fill: 'none', stroke: off, 'stroke-width': 1.4 }, this.svg);
    el('path', { d: `M${M.x} ${M.y - 8} A8 8 0 0 ${this.tone === 'dusk' ? 0 : 1} ${M.x} ${M.y + 8} Z`, fill: this.T().edge, 'fill-opacity': 0.9 }, this.svg);
    this.icon(`M${S.x} ${S.y - 9} V${S.y + 3} M${S.x - 5} ${S.y - 2} L${S.x} ${S.y + 3} L${S.x + 5} ${S.y - 2} M${S.x - 9} ${S.y + 9} H${S.x + 9}`, 0, 0, this.mode === 'save' ? DB.lamp.catch : off);
  }

  /* the basin's rim (α0.3): undo and redo up the left wall, layers and the finger / pen switch up the right wall.
     They stand furthest from the Core, so they catch the least of its light; what is in use catches more. */
  rimLamps(m) {
    const p = this.app.piece, live = m === 'rest' || m === 'layers' || m === 'save' || m === 'guide';
    const shown = live ? 1 : 0;
    const g = el('g', { opacity: shown, 'data-rim': '1' }, this.svg);
    const far = mix(DB.lamp.catch, DB.lamp.off, 0.38);
    const paint = (t, on) => this.coreLit(t.x, t.y, on ? DB.lamp.dim : DB.lamp.off, on ? DB.lamp.catch : far);
    const fns = {
      undo: t => this.icon(arrow(t, -1), 0, 0, paint(t, false), { 'stroke-opacity': p.ops.length ? 1 : 0.4 }, g),
      redo: t => this.icon(arrow(t, 1), 0, 0, paint(t, false), { 'stroke-opacity': p.redo.length ? 1 : 0.4 }, g),
      layers: (t, took) => this.layersLamp(t, paint(t, m === 'layers'), g, took),
      pen: (t, took) => this.penLamp(t, paint(t, this.pen), g, took)
    };
    const taps = {
      undo: () => {
        this.app.undo();
        this.render();
      },
      redo: () => {
        this.app.redo();
        this.render();
      },
      layers: () => this.setMode(m === 'layers' ? 'rest' : 'layers'),
      pen: () => this.togglePen()
    };
    const more = {
      undo: { alpha: p.ops.length ? 1 : 0.35 }, redo: { alpha: p.redo.length ? 1 : 0.35 },
      layers: { vary: m === 'layers' ? 1 : 0 }, pen: {}
    };
    for (const t of this.rim) {
      const spec = Object.assign({ rides: true, alpha: 1 }, more[t.id]);
      spec.alpha *= shown;
      const took = this.lamp(t.id, t.id === 'pen' ? (this.pen ? 'nib' : 'finger') : t.id, t, t.id === 'layers' ? 15 : 12, spec);
      if (!took || t.id === 'layers' || t.id === 'pen') fns[t.id](t, took);
      if (!live) continue;
      const hit = el('rect', { x: t.x - 22, y: t.y - 22, width: 44, height: 44, fill: 'transparent', 'data-hit': t.id }, g);
      this.press(hit, taps[t.id], null, true, true);
    }
  }

  /* the layers lamp: three sheets, the middle one in the pen's colour, the count just above it */
  layersLamp(L, paint, g, took) {
    const p = this.app.piece;
    if (!took) [-6, 0, 6].forEach((dy, i) => this.icon(`M${L.x - 10 + i * 2} ${L.y + dy} H${L.x + 10 - i * 2}`, 0, 0,
      i === 1 ? mix(inkOf(p) === '#000000' ? DB.lamp.dim : lampOf(inkOf(p)), '#000000', 0.15) : paint, {}, g));
    const cnt = el('text', { x: L.x, y: L.y - (took ? 15 : 12), 'font-size': 11, fill: DB.lamp.dim, 'text-anchor': 'middle', 'font-variant-numeric': 'tabular-nums' }, g);
    cnt.textContent = String(p.layers.length);
  }

  /* the finger / pen switch (α0.2): a fingertip in finger mode, a nib in pen mode, lit by the Core like every lamp;
     sits top right with the other things set once and left (the top row keeps what is rare) */
  penLamp(N, lit, g, took) {
    const x = N.x, y = N.y;
    if (took) {
      /* the chamber's light draws it (α0.6) */
    } else if (this.pen) {
      this.icon(`M${x - 3} ${y - 10} L${x + 3} ${y - 10} L${x + 3} ${y + 2} L${x} ${y + 10} L${x - 3} ${y + 2} Z M${x} ${y + 2} V${y + 6}`, 0, 0, lit, {}, g);
    } else {
      this.icon(`M${x - 5} ${y + 10} V${y - 4} A5 5 0 0 1 ${x + 5} ${y - 4} V${y + 10} M${x - 2.5} ${y - 4} A2.5 2.5 0 0 1 ${x + 2.5} ${y - 4}`, 0, 0, lit, {}, g);
    }
    /* which of the two it is, in a word (α0.8): the waves are only calmed in pen mode, so he has to know which he is in */
    const colours = this.mode === 'colours' || this.mode === 'ramp';      /* the dots and the circle stand there */
    if (!colours && (!this.note || this.note.at !== 'switch')) {
      el('text', { x, y: y - 17, 'font-size': 11, fill: this.T().text, 'text-anchor': 'middle', 'pointer-events': 'none', 'data-word': 'hand' }, g).textContent = this.pen ? 'pen' : 'finger';
    }
    if (this.note && this.note.at === 'switch') {
      const t = el('text', { x: x + 16, y: y - 28, 'font-size': 11, fill: DB.lamp.catch, 'text-anchor': 'end' }, g);
      t.textContent = this.note.text;
    }
  }

  /* REAL LUX (α0.3): a smoked membrane drawn in the chamber. A real shadow under it, a face that smokes denser
     toward its foot, a fine grain in it, and its edge lit on the left and top: from the pen's colour where it faces
     the Core, cooling into the teal. Used by the pen strings and the colour ramp. */
  membrane(x, y, w, hh, lampC) {
    const T = this.T(), id = 'mf' + (this.gid++), ed = 'me' + (this.gid++);
    const face = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, this.defs);
    el('stop', { offset: 0, 'stop-color': mix(T.face, T.edge, 0.18), 'stop-opacity': T.alpha }, face);
    el('stop', { offset: 1, 'stop-color': T.face, 'stop-opacity': Math.min(0.96, T.alpha + 0.06) }, face);
    const edge = el('linearGradient', { id: ed, gradientUnits: 'userSpaceOnUse', x1: x, y1: y + hh, x2: x + w, y2: y }, this.defs);
    el('stop', { offset: 0, 'stop-color': mix(lampC, T.edge, 0.5) }, edge);
    el('stop', { offset: 0.45, 'stop-color': T.edge }, edge);
    el('stop', { offset: 1, 'stop-color': T.edge, 'stop-opacity': 0 }, edge);
    el('rect', { x: x + 2, y: y + 8, width: w, height: hh, rx: 14, fill: '#000', 'fill-opacity': 0.55, filter: 'url(#gWide)' }, this.svg);
    el('rect', { x, y, width: w, height: hh, rx: 14, fill: `url(#${id})` }, this.svg);
    el('rect', { x, y, width: w, height: hh, rx: 14, fill: '#000', filter: 'url(#grain)', opacity: DB.realLux.grain }, this.svg);
    el('path', { d: `M${x + 0.5} ${y + hh - 14} V${y + 14} A13.5 13.5 0 0 1 ${x + 14} ${y + 0.5} H${x + w - 14}`, stroke: `url(#${ed})`, 'stroke-width': 1, fill: 'none' }, this.svg);
  }

  /* ---------- a pen's room (α0.6): the pen in hand, what it lays, its tips and its strings ----------
     Nothing stands in a box: the cloth of Shadow climbs over the drawing, and the strings rise out of the pen's own lamp
     across the whole width, each with a drop of light on it. Over them a swash the pen itself makes, at its real size. */

  /* where the room's parts stand. Upright: the swash, the tips, the strings, from the top down. Sideways: the swash and the
     tips on the left, the strings on the right */
  room(cols, tips) {
    const land = this.land, top = this.vt + (land ? 54 : 60), k = this.frame.sw / W;
    if (land) {
      const left = this.sl + 28, wide = 188, foot = this.vb - 90, x0 = left + wide + 50, x1 = this.vw - this.sr - 34;
      const tall = Math.max(46, Math.min(110, foot + 40 - top - (tips ? 108 : 0)));
      return {
        swash: { x: left, y: top, w: Math.min(wide, W * k), h: tall }, tips: { x: left + 23, y: top + tall + 26, gap: 47, row: 4, down: 50 },
        x: this.spread(cols, x0, x1), head: top + 30, foot
      };
    }
    /* eight tips stand in one row from 352 points wide up; on a narrower phone they stand in two (α1.0) */
    const fits = s => (this.vw - 2 * s) / Math.max(1, tips - 1) >= 44, wish = Math.max(26, Math.min(40, this.vw * 0.08));
    const near = fits(wish) ? wish : 22, one = fits(near), row = one ? tips : Math.ceil(tips / 2), side = one ? near : 44, gap = (this.vw - 2 * side) / Math.max(1, row - 1);
    const foot = this.edgeY() - 14, free = foot - top - (tips ? 82 + (one ? 0 : 50) : 14) - 30;
    const len = Math.max(110, Math.min(300, free * 0.66)), tall = Math.max(56, Math.min(230, free - len));
    const w = Math.min(this.vw - 48, this.frame.sw - 6);
    return {
      swash: { x: (this.vw - w) / 2, y: top, w, h: tall }, tips: { x: side, y: top + tall + 22, gap, row, down: one ? 0 : 50 },
      x: this.spread(cols, 48, this.vw - 48), head: foot - len, foot
    };
  }

  /* n places spread over a width, no further apart than they need to be */
  spread(n, x0, x1) {
    const gap = Math.min(82, (x1 - x0) / Math.max(1, n - 1)), from = (x0 + x1) / 2 - gap * (n - 1) / 2;
    return Array.from({ length: n }, (_, i) => from + gap * i);
  }

  strings() {
    const app = this.app, tool = app.piece.tool, s = app.settings(tool), c = inkOf(app.piece);
    const lampC = (tool === 'shadow' || tool === 'eraser' || tool === 'blend' || c === '#000000') ? DB.lamp.catch : lampOf(c);
    const names = stringsOf(tool, s, this.pen), tips = tipsFor(lampFor(tool)), glow = tool === 'glow';
    const t = this.tools.find(x => x.id === lampFor(tool)), R = this.room(names.length + (glow || tool === 'heat' ? 1 : 0), tips.length);
    if (!this.lux.ok) el('rect', { x: 0, y: this.vt + 48, width: this.vw, height: this.edgeY() - this.vt - 48, fill: '#020506', 'fill-opacity': 0.9 }, this.svg);
    this.scene.strings = { list: names.map((n, i) => ({ id: n, x: R.x[i], v: this.level(s, n) })), foot: R.foot, head: R.head, pen: { x: t.x, y: this.land ? R.foot : t.y - 7 }, c: lampC };
    names.forEach((name, i) => this.string(name, R, R.x[i], s, tool, lampC));
    if (glow) this.coreChip(R.x[names.length], R.head + 6, s, lampC);
    if (tool === 'heat') this.heatChip(R.x[names.length], R.head + 6, heatOf(s));
    if (tips.length) this.tips(tips, tool === 'heat' ? 'heat' : s.tip || 'line', R.tips, lampC);
    this.showSwash(R.swash, tool, s);
  }

  /* a string's value; a pen kept from before the rim starts where a new one does */
  level(s, name) { return s[name] === undefined ? FEEL.defaults.glow[name] : s[name]; }

  /* one string: its name over it, and the slide */
  string(name, R, x, s, tool, lampC) {
    const T = this.T(), y0 = R.foot, y1 = R.head;
    if (!this.lux.ok) this.drawnString(x, y0, y1, this.level(s, name), lampC);
    const tight = R.x.length > 1 && R.x[1] - R.x[0] < 50;                      /* the narrowest phones: the long word gives way */
    const word = tight && name === 'softness' ? 'soft' : wordOf(tool, name);
    el('text', { x, y: y1 - 14, 'font-size': 12, fill: T.text, 'text-anchor': 'middle' }, this.svg).textContent = word;
    const hit = el('rect', { x: x - 22, y: y1 - 10, width: 44, height: (y0 - y1) + 20, fill: 'transparent', 'data-hit': 'string-' + name }, this.svg);
    hit.style.pointerEvents = 'all';
    const set = e => {
      const yy = e.clientY - this.svg.getBoundingClientRect().top;
      s[name] = Math.round(Math.max(0, Math.min(1, (y0 - yy) / (y0 - y1))) * 100) / 100;
    };
    hit.addEventListener('pointerdown', e => {
      const was = s[name];
      let near = this.level(s, name), quick = 0;
      const move = ev => {
        set(ev);
        quick = quick * 0.6 + Math.abs(s[name] - near);
        near = s[name];
        this.soon();
      };
      const keep = () => {
        this.render();
        this.lux.pluck(name, 1.5 + quick * 22);          /* let go, the string hums for a moment */
        this.app.scheduleSave();
      };
      this.drag(e, move, keep, () => {
        s[name] = was;
        this.render();
      });
    });
  }

  /* a string drawn plain, for a screen without the chamber's light */
  drawnString(x, y0, y1, v, lampC) {
    const yv = y0 + (y1 - y0) * v;
    el('path', { d: `M${x} ${y0} V${y1}`, stroke: DB.lamp.off, 'stroke-width': 2, 'stroke-linecap': 'round' }, this.svg);
    el('path', { d: `M${x} ${y0} V${yv}`, stroke: lampC, 'stroke-width': 2, 'stroke-linecap': 'round', filter: 'url(#gSoft)' }, this.svg);
    el('circle', { cx: x, cy: yv, r: 8, fill: '#000', stroke: lampC, 'stroke-width': 1.6, filter: 'url(#gTight)' }, this.svg);
    el('circle', { cx: x, cy: yv, r: 2.8, fill: lampOf(mix(lampC, '#ffffff', 0.6)) }, this.svg);
  }

  /* what the pen lays right now, laid by the pen itself, at its real size on the screen (js/swash.js). Made again only when
     something about the pen changes */
  showSwash(at, tool, s) {
    const cv = this.swash, k = this.frame.sw / W, w = Math.min(W, Math.round(at.w / k)), high = Math.round(at.h / k);
    Object.assign(cv.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px' });
    cv.dataset.dab = tipOf(tool, s) || 'line';
    const c = inkOf(this.app.piece), key = JSON.stringify([tool, s, c, w, high]);
    if (this.app.live || cv.dataset.key === key) return;     /* making it borrows the buffers the line is drawn in */
    cv.dataset.key = key;
    cv.width = w;
    cv.height = high;
    const px = this.app.r.sample(preview(tool, s, c, w, high, this.app), w, high);
    cv.getContext('2d').putImageData(new ImageData(px, w, high), 0, 0);
    this.app.request();
  }

  /* ---------- the tips (α0.5): what a light pen lays: a line, a thing with light on it, or a flat shape of light (α0.6) ---------- */
  tips(list, now, at, lampC) {
    const T = this.T(), wide = Math.min(58, at.gap, 2 * at.x);
    list.forEach((tip, i) => {
      const x = at.x + (i % at.row) * at.gap, y = at.y + Math.floor(i / at.row) * at.down, on = tip === now;
      const c = on ? lampOf(mix(lampC, '#ffffff', 0.35)) : T.text;
      const g = el('g', { role: 'button', 'aria-label': `tip: ${isFlat(tip) ? 'flat ' : ''}${DB.tipNames[tip] || tip}`, 'aria-pressed': String(on) }, this.svg);
      if (tip === 'line') {
        el('path', { d: `M${x - 9} ${y + 6} Q${x - 2} ${y - 9} ${x + 9} ${y - 6}`, stroke: c, 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none', filter: on ? 'url(#gTight)' : null }, g);
      } else if (tip === 'heat') this.heatMark(x, y, 10, g, on);
      else this.tipMark(tip, x, y, 10, isFlat(tip) ? (on ? lampC : T.text) : this.tipLight(x, y, on ? lampC : DB.lamp.dim), g, on);
      if (!this.land) el('text', { x, y: y + 25, 'font-size': 11, fill: c, 'text-anchor': 'middle' }, g).textContent = tip === 'eye' ? 'eye' : DB.tipNames[tip] || tip;
      const hit = el('rect', { x: x - wide / 2, y: y - 18, width: wide, height: this.land ? 45 : 48, fill: 'transparent', 'data-hit': 'tip-' + tip }, g);
      this.press(hit, () => this.pickTip(tip));
    });
    if (this.land) return;
    const lay = ' · touch, drag out, go round, lift';
    const say = { line: 'draws where you go', heat: 'slow is hotter · hold still and it climbs' }[now]
      || (isFlat(now) ? 'flat, like light out of focus' : 'a thing with light on it') + lay;
    el('text', { x: this.vw / 2, y: at.y + at.down + 45, 'font-size': 11, fill: T.head, 'text-anchor': 'middle', 'data-tip-say': '1' }, this.svg).textContent = say;
  }

  pickTip(tip) {
    const p = this.app.piece, lamp = lampFor(p.tool), s = p.tools[lamp], guest = DB.guests[tip] === lamp;
    p.tool = guest ? tip : lamp;
    delete s.guest;
    delete s.tip;
    if (guest) s.guest = tip;
    else if (tip !== 'line') s.tip = tip;
    this.app.scheduleSave();
    this.render();
  }

  /* heat, small: three warmths one inside the other, as a thermal picture draws them. On, they are lit; off, they are teal */
  heatMark(x, y, r, g, on) {
    const C = on ? signOf(heatOf(this.app.piece.tools.heat)) : [DB.lamp.off, DB.lamp.dim, DB.lamp.catch];
    const blob = (k, dx, dy) => {
      const a = r * k, cx = x + dx * r, cy = y + dy * r;
      return `M${cx - a} ${cy + a * 0.1} C${cx - a} ${cy - a * 0.75} ${cx - a * 0.2} ${cy - a * 1.15} ${cx + a * 0.35} ${cy - a * 0.9}`
        + ` C${cx + a * 1.1} ${cy - a * 0.55} ${cx + a * 1.1} ${cy + a * 0.45} ${cx + a * 0.4} ${cy + a * 0.85}`
        + ` C${cx - a * 0.2} ${cy + a * 1.2} ${cx - a} ${cy + a * 0.8} ${cx - a} ${cy + a * 0.1} Z`;
    };
    el('path', { d: blob(1.12, 0, 0), fill: C[0], filter: on ? 'url(#gTight)' : 'url(#gSoft)' }, g);
    el('path', { d: blob(0.7, 0.06, 0.12), fill: C[1] }, g);
    el('path', { d: blob(0.34, 0.1, 0.2), fill: C[2] }, g);
  }

  /* a heat as a drop of it (α1.2): white in the middle, out through its colours into the dark */
  heatDrop(x, y, r, of, to = this.svg) {
    const id = 'hd' + (this.gid++), g = el('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx: x, cy: y, r }, this.defs);
    for (let i = 0; i <= 12; i++) el('stop', { offset: i / 12, 'stop-color': shade(of, 0.98 - 0.94 * (i / 12) ** 1.25) }, g);
    return el('circle', { cx: x, cy: y, r, fill: `url(#${id})`, 'pointer-events': 'none' }, to);
  }

  /* beside the heat pen's strings: which heat is in his hand. Tap it for the others */
  heatChip(x, y, of) {
    const g = el('g', { 'data-tour': 'heat-colour' }, this.svg);
    this.heatDrop(x, y, 12, of, g);
    el('text', { x, y: this.lux.ok ? y - 20 : y + 26, 'font-size': 12, fill: this.T().text, 'text-anchor': 'middle' }, g).textContent = 'colour';
    const hit = el('rect', { x: x - 22, y: y - 22, width: 44, height: 44, fill: 'transparent', 'data-hit': 'heat-colour' }, g);
    this.press(hit, () => this.setMode('colours'));
  }

  /* light falling across a small shape from its top left, in one colour */
  tipLight(x, y, c) {
    const id = 'tl' + (this.gid++);
    const g = el('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx: x - 4, cy: y - 4.5, r: 17 }, this.defs);
    el('stop', { offset: 0, 'stop-color': lampOf(mix(c, '#ffffff', 0.4)) }, g);
    el('stop', { offset: 0.4, 'stop-color': c }, g);
    el('stop', { offset: 1, 'stop-color': mix(c, '#000000', 0.85) }, g);
    return `url(#${id})`;
  }

  /* a ball or a hexagon, small: on a tip's place in the strings and on the pen's lamp */
  tipMark(tip, x, y, r, paint, g, lit) {
    if (tip === 'heat') {
      this.heatMark(x, y, r, g, this.app.piece.tool === 'heat');
      return;
    }
    const f = lit ? 'url(#gTight)' : 'url(#gSoft)';
    if (isFlat(tip)) {
      this.flatMark(tip, x, y, r, paint, g, f);
      return;
    }
    if (tip === 'ball') {
      el('circle', { cx: x, cy: y, r, fill: paint, filter: f }, g);
      return;
    }
    const at = (k, i) => `${x + k * r * Math.sin(i * Math.PI / 3)} ${y - k * r * Math.cos(i * Math.PI / 3)}`;
    const ring = k => 'M' + [0, 1, 2, 3, 4, 5].map(i => at(k, i)).join(' L') + ' Z';
    el('path', { d: ring(1.08), fill: paint, filter: f }, g);
    if (r < 8) return;
    const seams = ring(0.56) + [0, 1, 2, 3, 4, 5].map(i => ` M${at(0.56, i)} L${at(1.08, i)}`).join('');
    el('path', { d: seams, stroke: '#000', 'stroke-opacity': 0.45, 'stroke-width': 0.9, fill: 'none' }, g);
  }

  /* a flat shape, small: an even sheet with its light gathered at the rim (α0.6) */
  flatMark(tip, x, y, r, paint, g, f) {
    const hexagon = [0, 1, 2, 3, 4, 5].map(i => `${x + 1.05 * r * Math.sin(i * Math.PI / 3)} ${y - 1.05 * r * Math.cos(i * Math.PI / 3)}`).join(' L');
    const q = r * 0.62, circle = (k, way) => `M${x - k} ${y} a${k} ${k} 0 1 ${way} ${2 * k} 0 a${k} ${k} 0 1 ${way} ${-2 * k} 0 Z`;
    const d = {
      disc: circle(r, 0), ring: circle(r, 0) + ' ' + circle(r * 0.44, 1), plate: `M${hexagon} Z`,
      eye: `M${x - r * 1.1} ${y} Q${x} ${y - 2 * q} ${x + r * 1.1} ${y} Q${x} ${y + 2 * q} ${x - r * 1.1} ${y} Z`
    }[tip];
    el('path', { d, fill: paint, 'fill-opacity': 0.42, 'fill-rule': 'evenodd', stroke: paint, 'stroke-width': r < 8 ? 0.8 : 1.3, 'stroke-linejoin': 'round', filter: f }, g);
  }

  /* the light pen (α0.4, after Instagram's): the glow pen's core colour. White is the neon; black or any colour is a
     light pen whose core covers and still gives off the pen's glow. Tap it and the colours pick the core */
  coreChip(x, y, s, lampC) {
    const g = el('g', { 'data-tour': 'core' }, this.svg);
    const fill = s.core ? (s.core === '#000000' ? '#000' : lampOf(s.core)) : lampOf(mix(DB.lamp.catch, '#ffffff', 0.4));
    el('circle', { cx: x, cy: y, r: 11, fill: 'none', stroke: lampC, 'stroke-width': 1.4, filter: 'url(#gSoft)' }, g);
    el('circle', { cx: x, cy: y, r: 6.5, fill, stroke: s.core === '#000000' ? DB.lamp.dim : 'none' }, g);
    const lab = el('text', { x, y: y + 26, 'font-size': 11, fill: this.T().text, 'text-anchor': 'middle' }, g);
    lab.textContent = 'core';
    if (this.lux.ok) lab.setAttribute('y', y - 20);
    const hit = el('rect', { x: x - 22, y: y - 22, width: 44, height: 44, fill: 'transparent', 'data-hit': 'core-colour' }, g);
    this.press(hit, () => this.setMode('colours', { coreMode: true }));
  }

  /* ---------- colours: yours inside, Instagram's nine outside, a ramp on hold ---------- */
  arc(n, r, a0, a1, up = r) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (a0 + (a1 - a0) * (n === 1 ? 0.5 : i / (n - 1))) * Math.PI / 180;
      out.push({ x: this.core.x + r * Math.cos(a), y: this.core.y - up * Math.sin(a) });
    }
    return out;
  }

  dot(p, c, sel, r, onTap, onHold, name, more) {
    const g = el('g', {}, this.svg);
    const black = c === '#000000', took = this.lux.ok;
    c = lampOf(c);
    this.scene.beads.push(Object.assign({ id: name, x: p.x, y: p.y, r, c: black ? '#05090a' : c, sel, alpha: 1 }, more));
    if (!took) this.drawnDot(g, p, c, sel, r, black);
    const hit = el('circle', { cx: p.x, cy: p.y, r: 22, fill: 'transparent', 'data-hit': name }, g);
    this.press(hit, onTap, onHold);
    return g;
  }

  /* a colour drawn plain, for a screen without the chamber's light */
  drawnDot(g, p, c, sel, r, black) {
    el('circle', { cx: p.x, cy: p.y, r: r + 1, fill: c, 'fill-opacity': black ? 1 : 0.28, filter: black ? null : 'url(#gWide)' }, g);
    el('circle', { cx: p.x, cy: p.y, r, fill: c, stroke: black ? DB.lamp.dim : 'none', 'stroke-width': 1 }, g);
    if (sel) el('circle', { cx: p.x, cy: p.y, r: r + 5, fill: 'none', stroke: lampOf(mix(black ? DB.lamp.dim : c, '#ffffff', 0.3)), 'stroke-width': 1.4, filter: 'url(#gSoft)' }, g);
  }

  /* the dark the colours stand in, for a screen without the chamber's light */
  pool(T) {
    const pool = el('radialGradient', { id: 'pool' }, this.defs);
    el('stop', { offset: 0.72, 'stop-color': T.face, 'stop-opacity': Math.min(0.9, T.alpha + 0.12) }, pool);
    el('stop', { offset: 1, 'stop-color': T.face, 'stop-opacity': 0 }, pool);
    el('circle', { cx: this.core.x, cy: this.core.y, r: 232, fill: 'url(#pool)', 'pointer-events': 'none' }, this.svg);
  }

  colours() {
    const T = this.T(), p = this.app.piece;
    if (!this.lux.ok) {
      /* the circle needs the same dark behind it that the cloth gives (α0.7) */
      el('rect', { x: 0, y: this.vt + 48, width: this.vw, height: this.vh, fill: '#020506', 'fill-opacity': 0.9, 'pointer-events': 'none' }, this.svg);
      this.pool(T);
    }
    const pick = c => () => {
      if (this.coreMode) {
        /* the colour goes to the glow pen's core; white puts the neon back (α0.4) */
        const g = p.tools.glow;
        if (c === '#ffffff') delete g.core;
        else g.core = c;
        this.app.scheduleSave();
        this.setMode('strings');
        return;
      }
      this.takeColour(c);
      this.app.scheduleSave();
      this.setMode('rest');
    };
    /* heat runs from dark to white by itself: a colour has no ramp there, and black no heat (α1.2) */
    const ramp = c => (this.hotWheel() ? null : () => this.setMode('ramp', { rampBase: c }));
    const dim = this.mode === 'ramp', hot = this.hotWheel();
    const held = hot ? heatOf(p.tools.heat) : p.color;
    let from = this.core;                    /* a ramp pours out of its own colour (α0.6) */
    /* α0.4.4: on a narrower phone the outer arc draws in so every dot stays on the screen, and rises so none touch; under
       360 wide the inner one draws in with it */
    const O = DB.outerArc, out = Math.min(O.r, (this.vw / 2 - O.side) / Math.cos(O.to * Math.PI / 180));
    const up = O.r + Math.max(0, O.rise - out) * O.lift;
    this.arc(DB.own.length, Math.min(O.inner, out * O.share), DB.ownArc.from, DB.ownArc.to).forEach((pt, i) => {
      const c = DB.own[i].c;
      const g = this.dot(pt, c, held === c || (dim && this.rampBase === c), 13, pick(c), ramp(c), 'own-' + i, { alpha: dim && this.rampBase !== c ? 0.2 : 1 });
      if (dim && this.rampBase !== c) g.setAttribute('opacity', 0.25);
      if (this.rampBase === c) from = pt;
    });
    const nine = hot ? DB.igNine.filter(c => c !== '#000000') : DB.igNine;
    this.arc(nine.length, out, O.from, O.to, up).forEach((pt, n) => {
      const c = nine[n], i = DB.igNine.indexOf(c);
      const g = this.dot(pt, c, held === c || (dim && this.rampBase === c), 12, pick(c), ramp(c), 'ig-' + i, { alpha: dim && this.rampBase !== c ? 0.2 : 1 });
      if (dim && this.rampBase !== c) g.setAttribute('opacity', 0.25);
      if (this.rampBase === c) from = pt;
    });
    if (this.coreMode) {
      const t = el('text', { x: this.core.x, y: this.core.y - 60, 'font-size': 13, fill: T.text, 'text-anchor': 'middle', 'data-tour': 'core-pick' }, this.svg);
      t.textContent = 'for the core';
    } else this.entering(this.svg, () => this.scoopDrop(dim));
    if (!dim) this.wheel(seatOf(this, this.core.y - up, this.core.x + out * Math.cos(O.to * Math.PI / 180)));
    if (this.mode === 'ramp') {
      const steps = rampOf(this.rampBase);
      const sy = this.land ? Math.max(this.vt + DB.land.rampTop, this.core.y - 272) : this.core.y - 272;
      const sx0 = this.sl + 46, sx1 = this.vw - this.sr - 46;
      if (!this.lux.ok) this.membrane(sx0 - 30, sy - 34, sx1 - sx0 + 60, 82, lampOf(this.rampBase === '#000000' ? DB.lamp.catch : this.rampBase));
      if (!this.lux.ok) el('path', { d: `M${sx0} ${sy} H${sx1}`, stroke: '#263c40', 'stroke-width': 1 }, this.svg);
      steps.forEach((c, i) => {
        const pt = { x: sx0 + (sx1 - sx0) * i / (steps.length - 1), y: sy };
        this.dot(pt, c, held === c, i === 3 ? 16 : 13, pick(c), null, 'ramp-' + i, { fx: from.x, fy: from.y });
      });
      const lab = (x, t, col) => { const e = el('text', { x, y: sy + 36, 'font-size': 11, fill: col, 'text-anchor': 'middle' }, this.svg); e.textContent = t; };
      lab(sx0, 'black', T.text); lab(sx1, 'white', T.text);
    }
  }

  /* ---------- the colour circle (α0.7): slide round it for the colour, the two rods for how vivid and how light ----------
     The pen (or, opened from the glow pen's core, the core) takes the colour while he slides, so there is nothing to confirm:
     the drop in the middle, or a tap on the drawing, goes back to drawing */
  wheel(seat) {
    const p = this.app.piece, g = p.tools.glow, hot = this.hotWheel(), heat = heatOf(p.tools.heat), hue = heat[0] === '#' ? heat : null;
    const now = this.coreMode ? g.core || '#ffffff' : hot ? hue || p.color : p.color;      /* no core of its own: the neon's white */
    if (!this.mix) this.mix = Object.assign(partsOf(now, null), { own: false });
    const m = this.mix, T = this.T(), c = hexOf(m);
    this.scene.wheel = Object.assign({ h: m.h, s: m.s, v: m.v, c: hot ? '#020506' : c, rods: !hot, aim: !hot || !!hue }, seat);
    if (!this.lux.ok) drawPlain(el, this.svg, this.scene.wheel, m, lampOf);
    this.entering(this.svg, () => {
      if (hot) this.hotWords(seat, T, heat);
      else this.wheelWords(seat, T);
    });
    /* the band that takes the finger; on a small circle it gives its inner side to the drop */
    const from = Math.max(23, seat.r - DB.wheel.touch / 2), to = seat.r + DB.wheel.touch / 2;
    const ring = el('circle', { cx: seat.x, cy: seat.y, r: (from + to) / 2, fill: 'none', stroke: 'transparent', 'stroke-width': to - from, 'data-hit': 'wheel-ring' }, this.svg);
    ring.style.pointerEvents = 'stroke';
    const turn = (e, at) => {
      m.h = placeAt(at, e.x, e.y);
      if (!m.own) m.s = m.v = 1;            /* the ring shows full colours, so it gives one, until he has slid a rod himself */
      if (m.s < 0.06) m.s = 1;              /* on white, grey or black no colour would show: the ring never does nothing */
      if (m.v < 0.06) m.v = 1;
    };
    this.slides(ring, turn);
    if (!hot) ['vivid', 'light'].forEach((name, i) => {
      const x = seat.slides[i];
      const hit = el('rect', { x: x - 22, y: seat.head - 12, width: 44, height: seat.foot - seat.head + 24, fill: 'transparent', 'data-hit': 'wheel-' + name }, this.svg);
      hit.style.pointerEvents = 'all';
      this.slides(hit, (e, at) => {
        m[i ? 'v' : 's'] = Math.max(0, Math.min(1, (at.foot - e.y) / (at.foot - at.head)));
        m.own = true;
      });
    });
    const take = el('circle', { cx: seat.x, cy: seat.y, r: from - 1, fill: 'transparent', 'data-hit': 'wheel-take' }, this.svg);
    take.style.pointerEvents = 'all';
    /* pulled out toward the ring, the drop turns it: the beam between them asks for just that */
    this.slides(take, turn, () => {
      this.app.scheduleSave();
      this.setMode(this.coreMode ? 'strings' : 'rest');
    });
    /* what the guide lights: the whole ring, the whole drop */
    [['circle', seat.r + DB.wheel.knob + 4], ['drop', seat.r * DB.wheel.drop + 4]].forEach(([name, r]) => {
      el('circle', { cx: seat.x, cy: seat.y, r, fill: 'none', 'pointer-events': 'none', 'data-tour': 'wheel-' + name }, this.svg);
    });
  }

  /* the circle while he holds heat (α1.2, his: "make a specific wheel for the heat pen"). The drop in the middle is his heat as it
     burns; the ring gives heat in one colour; on its two sides stand the two that are more than one: the whole spectrum, and ember.
     The guide's tour shows the ordinary circle, which its steps are about */
  hotWheel() { return this.app.piece.tool === 'heat' && !this.coreMode && !(this.guide && this.guide.tour); }

  hotWords(seat, T, heat) {
    const word = (x, y, t, size, fill) => {
      el('text', { x, y, 'font-size': size, fill, 'text-anchor': 'middle', 'pointer-events': 'none' }, this.svg).textContent = t;
    };
    const drop = seat.r * DB.wheel.drop, under = (seat.r - DB.wheel.tube - drop) / 2;
    this.heatDrop(seat.x, seat.y, drop, heat);
    if (under > 11) word(seat.x, seat.y + drop + under + 4, 'draw', under > 18 ? 14 : 12, 'var(--pen-text)');
    [['all', 'spectrum'], ['ember', 'ember']].forEach(([of, name], i) => {
      const x = seat.slides[i], y = seat.y - 8, on = heat === of;
      this.heatDrop(x, y, 20, of);
      if (on) el('circle', { cx: x, cy: y, r: 25, fill: 'none', stroke: DB.lamp.catch, 'stroke-width': 1.4, filter: 'url(#gSoft)', 'pointer-events': 'none' }, this.svg);
      word(x, y + 43, name, 12, on ? 'var(--pen-text)' : T.text);
      const hit = el('rect', { x: x - 30, y: y - 30, width: 60, height: 80, fill: 'transparent', 'data-hit': 'heat-' + of, role: 'button', 'aria-label': 'heat: ' + name }, this.svg);
      this.press(hit, () => {
        this.takeColour(of);
        this.app.scheduleSave();
        this.setMode('rest');
      });
    });
    word(this.core.x, seat.hint, 'the ring is heat in one colour', 12, T.text);
  }

  wheelWords(seat, T) {
    const word = (x, y, t, size, fill) => {
      el('text', { x, y, 'font-size': size, fill, 'text-anchor': 'middle', 'pointer-events': 'none' }, this.svg).textContent = t;
    };
    word(seat.slides[0], seat.head - 21, 'vivid', 12, T.text);
    word(seat.slides[0], seat.foot + 27, 'pale', 12, T.text);
    word(seat.slides[1], seat.head - 21, 'light', 12, T.text);
    word(seat.slides[1], seat.foot + 27, 'dark', 12, T.text);
    const drop = seat.r * DB.wheel.drop, under = (seat.r - DB.wheel.tube - drop) / 2;
    if (under > 11) word(seat.x, seat.y + drop + under + 4, this.coreMode ? 'back' : 'draw', under > 18 ? 14 : 12, 'var(--pen-text)');
    if (!this.coreMode) word(this.core.x, seat.hint, 'hold a colour for darker and lighter', 12, T.text);
  }

  /* a finger on the circle, a rod or the drop: the colour follows it, and is kept when it lifts. The circle is read where it
     stands at that moment, so a phone turned under the finger goes on giving the colour he touches. tapped: what a touch that
     never went anywhere does (the drop) */
  slides(hit, set, tapped) {
    hit.addEventListener('pointerdown', e => {
      if (this.mixing) return;                 /* one finger at a time */
      const m = this.mix, was = Object.assign({}, m), p = this.app.piece;
      const before = this.coreMode ? p.tools.glow.core : p.tool === 'heat' ? heatOf(p.tools.heat) : p.color;
      let gone = !tapped;
      const done = () => {
        const tap = !gone;
        this.mixing = false;
        if (tap) tapped();
        else {
          this.app.scheduleSave();
          this.render();
        }
      };
      this.drag(e, ev => {
        this.mixing = true;
        gone = gone || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > FEEL.tapSlop;
        const seat = this.scene.wheel, box = document.getElementById('chrome').getBoundingClientRect();
        if (!gone || !seat || this.mix !== m) return;
        set({ x: ev.clientX - box.left, y: ev.clientY - box.top }, seat);
        this.giveColour(hexOf(m));
        this.app.scheduleSave();               /* put away mid-slide, the colour is still kept */
        this.soon();
      }, done, () => {
        gone = true;
        Object.assign(m, was);
        this.giveColour(before);
        done();
      });
    });
  }

  /* to the pen, or to the glow pen's core, where white is the neon (α0.4) */
  giveColour(c) {
    const p = this.app.piece, g = p.tools.glow;
    if (!this.coreMode) this.takeColour(c);
    else if (!c || c === '#ffffff') delete g.core;
    else g.core = c;
  }

  /* the scoop: a drop sitting in the pool, holding the last colour it scooped */
  scoopDrop(dim) {
    const x = this.core.x, y = this.core.y - 64, held = this.scooped || null;
    const g = el('g', { opacity: dim ? 0.25 : 1 }, this.svg);
    const d = `M${x} ${y + 15} C${x - 4} ${y + 9} ${x - 10} ${y + 5} ${x - 10} ${y - 1} A10 10 0 1 1 ${x + 10} ${y - 1} C${x + 10} ${y + 5} ${x + 4} ${y + 9} ${x} ${y + 15}Z`;
    el('path', { d, fill: held ? lampOf(held) : '#000', 'fill-opacity': held ? 0.9 : 0.6, stroke: DB.lamp.catch, 'stroke-width': 1.3, filter: 'url(#gSoft)' }, g);
    el('circle', { cx: x - 3, cy: y - 4, r: 2.2, fill: lampOf(mix(DB.lamp.catch, '#ffffff', 0.5)), 'fill-opacity': 0.8 }, g);
    const hit = el('circle', { cx: x, cy: y, r: 22, fill: 'transparent', 'data-hit': 'scoop' }, g);
    this.press(hit, () => { if (!dim) this.setMode('scoop'); });
  }

  /* ---------- the membranes: layers, save, guide ---------- */
  panels() {
    const P = this.panel, fresh = this.shown !== this.mode;
    if (fresh) this.foldAway(P);
    this.landed();
    P.innerHTML = '';
    P.className = 'mode-' + this.mode;
    P.classList.toggle('slim', this.land && this.mode === 'photo');
    this.shown = this.mode;
    /* the layers rise from their lamp on the basin's rim (α0.3); save and the guide hang from the top row */
    const fromRim = this.mode === 'layers', low = this.mode === 'photo' && !this.land;      /* the photo's: out of its way (α1.1) */
    const pl = this.vw - 12 - 204, seam = Math.min(this.basinY(pl), this.basinY(this.vw - 12)) - 10;
    P.style.top = fromRim || low ? 'auto' : (this.vt + (this.land ? 52 : 62)) + 'px';
    P.style.right = this.land ? (12 + this.sr) + 'px' : '';
    P.style.left = this.land && P.className.match(/guide|picture/) ? (12 + this.sl) + 'px' : '';
    P.style.bottom = fromRim ? (this.vh - seam) + 'px' : low ? (this.vh - this.edgeY() + 12) + 'px' : 'auto';
    P.style.maxHeight = (fromRim ? seam - this.vt - 62 : this.edgeY() - 12 - this.vt - 62) + 'px';
    if (this.land) {
      /* sideways (α0.4): a menu on the right reaches down to the seam where it stands, not the seam's top in the middle */
      const top = this.vt + 52, x0 = this.vw - this.sr - 12 - 204, wide = /guide|picture/.test(P.className);
      const low = Math.min(this.basinY(x0), this.basinY(this.vw - this.sr - 12)) - 10;
      P.style.bottom = fromRim ? (this.vh - low) + 'px' : 'auto';
      P.style.maxHeight = ((wide ? this.edgeY() - 12 : low) - top) + 'px';
    }
    if (this.mode === 'layers') this.layersPanel(P);
    else if (this.mode === 'save') this.savePanel(P);
    else if (this.mode === 'guide') this.guidePanel(P);
    else if (this.mode === 'link') this.linkPanel(P);
    else if (this.mode === 'picture') this.picturePanel(P);
    else if (this.mode === 'photo') this.app.photo.menu(P);
    if (fromRim) P.scrollTop = P.scrollHeight;   /* the layers open at the end nearest their lamp: new layer, background */
    /* the sheets unfold one after another, the one nearest its lamp first (α0.6) */
    const kids = [...P.children];
    kids.forEach((e, i) => e.style.setProperty('--i', fromRim ? kids.length - 1 - i : i));
    if (fresh) this.unfold(P);
  }

  /* a picture of a menu as it stands, to move about: it holds nothing to press and no name the real one goes by */
  copyOf(P, id) {
    const copy = P.cloneNode(true), at = P.scrollTop, from = P.querySelectorAll('canvas');
    copy.id = id;
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    for (const e of copy.querySelectorAll('[data-hit], [data-tour], [id]')) for (const k of ['data-hit', 'data-tour', 'id']) e.removeAttribute(k);
    copy.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(from[i], 0, 0));     /* a clone comes blank */
    P.after(copy);
    copy.scrollTop = at;
    return copy;
  }

  /* a menu opens: the real one is in place and can be pressed from the first moment, unseen; its copy unfolds over it, and
     goes when it has landed or as soon as he does anything in the menu */
  unfold(P) {
    if (!P.children.length || this.lux.still) return;
    const copy = this.copyOf(P, 'unfolding'), ms = 780 + 42 * P.children.length;
    copy.classList.add('opening');
    P.classList.add('arriving');
    P.addEventListener('scroll', () => this.landed(), { once: true });
    P.addEventListener('focusin', () => this.landed(), { once: true });
    this.landT = setTimeout(() => this.landed(), ms);
  }
  landed() {
    clearTimeout(this.landT);
    const copy = document.getElementById('unfolding');
    if (copy) copy.remove();
    this.panel.classList.remove('arriving');
  }

  /* a menu closes: its copy folds back while the real one is already gone, so nothing waits for it */
  foldAway(P) {
    const old = document.getElementById('folding');
    if (old) old.remove();
    if (!P.children.length || this.lux.still || this.pid !== undefined) return;
    const copy = this.copyOf(P, 'folding');
    copy.classList.remove('arriving');
    setTimeout(() => copy.remove(), 260);
  }

  layersPanel(P) {
    const app = this.app, p = app.piece;
    h('div', 'count', P, `${p.layers.length} of ${app.ceiling} layers`);
    const rows = [...p.layers].reverse();
    for (const L of rows) {
      const row = h('div', 'mem row' + (L.id === p.active ? ' on' : '') + (L.sketch ? ' sketch' : '') + (L.locked ? ' locked' : ''), P);
      row.dataset.hit = 'layer-' + L.id;
      const th = h('canvas', 'thumb', row);
      th.width = 36; th.height = 64;
      app.r.compose(p.layers, null, { only: L.id, ignoreVisibility: true });
      const px = app.r.thumb(36, 64);
      th.getContext('2d').putImageData(new ImageData(px, 36, 64), 0, 0);
      const nm = h('div', 'name', row);
      h('span', null, nm, L.name);
      if (L.sketch) h('small', null, nm, 'never in the piece');
      /* which sheet the pen lands on, said in words (α0.4.1: he could not tell which layer he was drawing on) */
      if (L.id === p.active) h('small', 'here', nm, 'drawing here');
      else if (L.locked) h('small', null, nm, 'locked');
      const acts = h('div', 'acts', row);   /* the eye over the lock, so the name keeps its room */
      const eye = h('button', 'eye' + (L.visible ? '' : ' off'), acts);
      eye.setAttribute('aria-label', L.visible ? 'hide ' + L.name : 'show ' + L.name);
      eye.innerHTML = '<svg width="22" height="14" viewBox="0 0 22 14"><ellipse cx="11" cy="7" rx="9" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="11" cy="7" r="2.4" fill="currentColor"/></svg>';
      eye.addEventListener('click', e => { e.stopPropagation(); app.toggleVisible(L.id); this.render(); });
      const lock = h('button', 'lock' + (L.locked ? ' on' : ''), acts);
      lock.dataset.hit = 'lock-' + L.id;
      lock.setAttribute('aria-label', (L.locked ? 'unlock ' : 'lock ') + L.name);
      lock.innerHTML = L.locked
        ? '<svg width="14" height="16" viewBox="0 0 14 16"><path d="M3.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="1.5" y="7" width="11" height="8" rx="1.6" fill="currentColor"/></svg>'
        : '<svg width="14" height="16" viewBox="0 0 14 16"><path d="M3.5 7V5a3.5 3.5 0 0 1 6.6-1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="1.5" y="7" width="11" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
      if (!L.locked && !p.layers.some(l => !l.locked && l.id !== L.id)) lock.disabled = true;   /* the last open sheet stays open */
      lock.addEventListener('click', e => {
        e.stopPropagation();
        app.toggleLocked(L.id);
        this.render();
      });
      const last = p.layers.length < 2;        /* the only layer stays, so it offers no remove (α0.4.4) */
      if (!last) {
        const rm = h('button', 'remove', row, 'remove');
        rm.addEventListener('click', e => {
          e.stopPropagation();
          app.removeLayer(L.id);
          this.render();
        });
      }
      let timer = 0, held = false;
      row.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; held = false; if (last) return; timer = setTimeout(() => { held = true; row.classList.add('arm'); }, 500); });
      /* a tap picks the sheet (α0.4.1: on a click, which a finger that slides a hair still gives; a lifted pointerup
         could be taken by the list's scroll); a hold arms remove instead */
      row.addEventListener('pointerup', () => clearTimeout(timer));
      row.addEventListener('pointercancel', () => clearTimeout(timer));
      row.addEventListener('pointerleave', () => clearTimeout(timer));
      row.addEventListener('click', e => {
        if (e.target.closest('button') || held) return;
        if (app.setActive(L.id)) this.render();
        else { /* a locked row: its lock lights for a beat, so he sees why the pen stayed */
          lock.classList.remove('nudge');
          void lock.offsetWidth;
          lock.classList.add('nudge');
        }
      });
    }
    app.changed(false);
    const full = p.layers.length >= app.ceiling;
    const adds = h('div', 'mem adds', P);
    const add = h('button', 'add', adds, full ? `full at ${app.ceiling}` : '+  new layer');
    add.dataset.hit = 'new-layer';
    add.disabled = full;
    add.addEventListener('click', () => { if (app.addLayer(false)) this.render(); });
    if (!p.layers.some(l => l.sketch) && !full) {
      const sk = h('button', 'add', adds, '+  new sketch layer');
      sk.dataset.hit = 'new-sketch';
      sk.addEventListener('click', () => { if (app.addLayer(true)) this.render(); });
    }
    const bg = h('div', 'mem bg', P);
    bg.dataset.tour = 'background';
    h('div', 'head', bg, 'background');
    const sw = h('div', 'swatches', bg);
    for (const b of DB.backgrounds) {
      const s = h('button', 'sw' + (p.bg === b.id ? ' on' : '') + (b.c ? '' : ' none'), sw);
      s.dataset.hit = 'bg-' + b.id;
      s.setAttribute('aria-label', 'background ' + b.id);
      if (b.c) s.style.background = b.c;
      s.addEventListener('click', () => { app.setBackground(b.id); this.render(); });
    }
  }

  savePanel(P) {
    const app = this.app, hasSketch = app.piece.layers.some(l => l.sketch);
    this.saveWhat = this.saveWhat || 'whole piece';
    this.saveBg = this.saveBg || 'as drawn';
    if (this.saveWhat === 'sketch layer' && !hasSketch) this.saveWhat = 'whole piece';
    const group = (title, opts, key) => {
      const g = h('div', 'mem group', P);
      g.dataset.tour = title;
      h('div', 'head', g, title);
      for (const o of opts) {
        const b = h('button', 'opt' + (this[key] === o ? ' on' : ''), g);
        h('i', null, b); h('span', null, b, o);
        b.dataset.hit = 'save-' + o.replace(/\s/g, '-');
        b.addEventListener('click', () => { this[key] = o; this.render(); });
      }
    };
    group('what', hasSketch ? ['whole piece', 'this layer', 'sketch layer'] : ['whole piece', 'this layer'], 'saveWhat');
    const photo = app.photo.here;                /* drawn over a photo, the two can be saved together (α1.1) */
    if (this.saveBg === 'on the photo' && !photo) this.saveBg = 'as drawn';
    group('background', ['as drawn', 'see-through', 'on black', 'key colour', ...(photo ? ['on the photo'] : [])], 'saveBg');
    if (this.saveBg === 'key colour') this.keyGroup(P);
    const sz = h('div', 'mem group', P);
    h('div', 'head', sz, 'size');
    h('div', 'plain', sz, 'story 9:16');
    const go = h('button', 'go', P);
    go.dataset.hit = 'save-go';
    h('span', null, go, 'save to photos');
    go.addEventListener('click', () => this.savePicture());
    /* the picture is made now, so the tap only has to open the share sheet (Safari allows that only straight from a tap) */
    const key = [this.saveWhat, this.saveBg, this.keyId(), this.app.keep.changes, this.app.photo.mark(), this.app.piece.bg, this.app.piece.active, this.app.piece.layers.map(l => l.id + (l.visible ? 'v' : 'h')).join('.')].join('|');
    if (this.prepared !== key) { this.prepared = key; this.preparePicture(); }
  }

  /* the key colour in use: his pick if he made one, otherwise the one furthest from the piece's colours */
  keyId() { return this.saveKey || this.app.proposeKey(); }

  /* key colour (α0.2): green, blue or magenta, each a swatch of its own colour; the suggested one is named */
  keyGroup(P) {
    const g = h('div', 'mem group keys', P);
    h('div', 'head', g, 'key');
    const pick = this.keyId(), sugg = this.app.proposeKey();
    h('div', 'hint', g, `${sugg} is furthest from your colours`);
    for (const k of DB.keys) {
      const b = h('button', 'opt' + (pick === k.id ? ' on' : ''), g);
      const dot = h('i', 'key', b);
      dot.style.setProperty('--key', k.c);
      h('span', null, b, k.id);
      b.dataset.hit = 'key-' + k.id;
      b.addEventListener('click', () => this.pickKey(k.id));
    }
  }

  /* the save opens with the key suggested afresh: his pick holds only while that save is open */
  openSave() {
    if (this.mode !== 'save') this.saveKey = null;
    this.setMode(this.mode === 'save' ? 'rest' : 'save');
  }

  /* his own key colour pick, kept for this save */
  pickKey(id) {
    this.saveKey = id;
    this.render();
  }

  preparePicture() {
    const c = this.app.picture(this.saveWhat, this.saveBg, this.keyId());
    if (!c) { this.ready = null; return; }
    const url = c.toDataURL('image/png');
    const name = 'CuL-ExU-' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.png';
    const bin = atob(url.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    this.ready = { url, name, file: new File([bytes], name, { type: 'image/png' }) };
  }

  savePicture() {
    if (!this.ready) this.preparePicture();
    if (!this.ready) return;
    const { file } = this.ready;
    this.lastPicture = this.ready;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(err => { if (!err || err.name !== 'AbortError') this.showPicture(); });
    } else this.showPicture();
  }

  /* the fallback: the picture itself, so a long press saves it */
  showPicture() { this.setMode('picture'); }

  picturePanel(P) {
    if (!this.lastPicture) return;
    const wrap = h('div', 'mem picture', P);
    h('div', 'head', wrap, 'press and hold the picture to save it');
    const img = h('img', null, wrap);
    img.src = this.lastPicture.url;
    img.alt = 'your piece';
    const a = h('a', 'opt', wrap, 'or download it');
    a.href = this.lastPicture.url;
    a.download = this.lastPicture.name;
  }

  /* the book (α0.3): the guide's rooms, and from its foot the feedback box and the build page */
  guidePanel(P) {
    if (!this.page) {
      this.guide.panel(P);
      return;
    }
    const nav = h('div', 'pages', P);
    const back = h('button', 'chip', nav, '‹ the guide');
    back.dataset.hit = 'guide-back';
    back.addEventListener('click', () => {
      this.page = null;
      this.render();
    });
    for (const [id, title] of [['feedback', 'feedback'], ['build', 'the build']]) {
      const c = h('button', 'chip' + (this.page === id ? ' on' : ''), nav, title);
      c.addEventListener('click', () => {
        this.page = id;
        this.render();
      });
    }
    const pg = guidePages(this.app, this.opts.version).find(x => x.id === this.page);
    const body = h('div', 'mem page', P);
    h('div', 'head', body, pg.title);
    for (const para of pg.body) h('p', null, body, para);
    if (pg.id === 'build') {
      const lab = h('label', 'toggle', body);
      const cb = h('input', null, lab); cb.type = 'checkbox'; cb.checked = this.showReadout;
      h('span', null, lab, 'show the readout on the screen');
      cb.addEventListener('change', () => { this.showReadout = cb.checked; this.opts.setSetting('readout', cb.checked); this.readout(); });
      const pre = h('div', 'stats', body);
      pre.id = 'buildstats';
      this.readout();
      this.patchesPanel(P);
    }
    if (pg.id === 'feedback') {
      /* the keyboard can be put away from above the box, where the keyboard never covers it (his rule for typing on iOS) */
      const done = h('button', 'done', body, 'done');
      done.dataset.hit = 'feedback-done';
      const ta = h('textarea', null, body);
      done.addEventListener('pointerdown', e => {
        e.preventDefault();
        ta.blur();
      });
      ta.addEventListener('focus', () => done.classList.add('up'));
      ta.addEventListener('blur', () => done.classList.remove('up'));
      ta.placeholder = 'the glow is too wide at the shining end';
      ta.value = this.opts.getSetting('feedback', '');
      ta.addEventListener('input', () => this.opts.setSetting('feedback', ta.value));
      const cp = h('button', 'go', body);
      h('span', null, cp, 'copy it for Claude');
      const said = h('div', 'said', body);       /* for a screen reader: the button's word changed */
      said.setAttribute('role', 'status');
      cp.addEventListener('click', async () => {
        const text = `Crudus Lux <> Ex Umbra ${this.opts.version} · ${new Date().toLocaleString()}\n${ta.value}`;
        try { await navigator.clipboard.writeText(text); cp.firstChild.textContent = 'copied'; }
        catch (e) { ta.select(); cp.firstChild.textContent = 'selected: copy it from the box'; }
        said.textContent = cp.firstChild.textContent;
      });
    }
  }

  /* the version and what it brought, then the versions before it, each folded to its name (α0.4, his ruling of 20 Dec) */
  patchesPanel(P) {
    const box = h('div', 'mem page patches', P);
    box.dataset.tour = 'patches';
    h('div', 'head', box, 'what each version brought');
    if (this.patchOpen === undefined) this.patchOpen = PATCHES[0].v;   /* null: he folded them all */
    for (const v of PATCHES) {
      const open = this.patchOpen === v.v, now = v.v === this.opts.version;
      const b = h('button', 'patch' + (open ? ' open' : '') + (now ? ' now' : ''), box);
      b.dataset.hit = 'patch-' + v.v;
      h('span', 'pv', b, v.v);
      h('span', 'pt', b, v.title);
      h('span', 'pd', b, v.date);
      b.addEventListener('click', () => {
        this.patchOpen = open ? null : v.v;
        this.render();
      });
      if (open) for (const t of v.lines) h('p', null, box, t);
    }
  }

  /* ---------- the link (α0.4): the phone as a drawing tablet, the PC as the big screen ---------- */

  /* the link lamp, top right beside save: two halves of the <> joined by a seam; lit in the pen's colour when linked */
  linkLamp(K) {
    const st = this.app.link ? this.app.link.state : 'off';
    const lit = st === 'linked' ? lampOf(inkOf(this.app.piece) === '#000000' ? DB.lamp.catch : inkOf(this.app.piece)) : null;
    const c = lit || (this.mode === 'link' || st === 'lost' || st === 'linking' ? DB.lamp.catch : DB.lamp.dim);
    const d = `M${K.x - 11} ${K.y} L${K.x - 6} ${K.y - 5} L${K.x - 1} ${K.y} L${K.x - 6} ${K.y + 5} Z ` +
      `M${K.x + 1} ${K.y} L${K.x + 6} ${K.y - 5} L${K.x + 11} ${K.y} L${K.x + 6} ${K.y + 5} Z M${K.x - 1} ${K.y} H${K.x + 1}`;
    if (!this.lamp('link', 'link', K, 13, { on: !!lit, vary: st === 'linked' ? 1 : 0, alpha: ['strings', 'colours', 'ramp'].includes(this.mode) ? 0.4 : 1 })) {
      this.icon(d, 0, 0, c, lit ? { filter: 'url(#gTight)' } : {});
    }
    if (this.note && this.note.at === 'link' && this.mode !== 'link') {
      const t = el('text', { x: this.vw - this.sr - 14, y: K.y + 36, 'font-size': 13, fill: DB.lamp.catch, 'text-anchor': 'end' }, this.svg);
      t.textContent = this.note.text;
    }
  }

  /* the link's membrane: scan the PC's code; once linked, what the phone shows and the round trip */
  linkPanel(P) {
    const link = this.app.link, st = link.state;
    const g = h('div', 'mem group link', P);
    g.dataset.tour = 'link';
    h('div', 'head', g, 'the link');
    const say = {
      off: 'Show this piece on the PC. Open the app on the PC; it shows a code.',
      linking: 'Finding the PC…',
      lost: 'The link dropped. Trying again; the phone keeps the whole piece.',
      failed: 'Could not link: ' + link.why + '.',
      taken: 'Another phone took that PC, so this one let go. Your piece is here, whole.',
      linked: 'Linked to the PC, device to device.'
    }[st];
    if (this.pendingLink) this.linkWhose(g);
    else h('div', 'hint', g, say);
    if (link.pcOlder) h('div', 'hint', g, 'The PC has an older version open and draws some lines wrong. Reload the page there.');
    this.linkRead = null;
    if (st === 'linked') {
      this.linkRead = h('div', 'hint readout-line', g);
      this.linkReadout();
    }
    this.linkViews(P);
    this.linkWays(P, st);
  }

  /* what he can press: a link from outside asks whose PC it is; otherwise the PC he linked last is one tap away and the
     scan stays under it (α0.4.5) */
  linkWays(P, st) {
    const link = this.app.link;
    if (this.pendingLink) {
      const id = this.pendingLink;
      this.linkGo(P, 'link to this PC', () => this.linkTo(id));
      this.linkGo(P, 'not my PC', () => {
        this.pendingLink = null;
        this.setMode('rest');
      });
      return;
    }
    if (['linking', 'linked', 'lost'].includes(st)) {
      this.linkGo(P, 'unlink', () => link.stop());
      return;
    }
    if (link.last) {
      this.linkGo(P, `link to my PC · ${lettersOf(link.last)}`, () => this.linkTo(link.last));
      this.linkGo(P, 'scan another code', () => this.linkScan());
    } else this.linkGo(P, 'scan the PC\'s code', () => this.linkScan());
  }

  /* opened from a link (α0.4.4): whose PC it is, before the drawing goes there. The PC shows the same six letters */
  linkWhose(g) {
    h('div', 'hint', g, 'The PC in front of you must show these letters:');
    h('div', 'letters', g, lettersOf(this.pendingLink));
    h('div', 'hint', g, 'If it shows others, this link is someone else\'s, and your whole drawing would go to them.');
  }

  /* the phone shows the drawing, or is a pad while he watches the PC */
  linkViews(P) {
    const link = this.app.link, g = h('div', 'mem group', P);
    g.dataset.tour = 'link-view';
    h('div', 'head', g, 'the phone shows');
    for (const [v, word] of [['mirror', 'the drawing'], ['pad', 'a pad, the PC shows it']]) {
      const b = h('button', 'opt' + (link.view === v ? ' on' : ''), g);
      h('i', null, b);
      h('span', null, b, word);
      b.dataset.hit = 'link-' + v;
      b.addEventListener('click', () => link.setView(v));
    }
  }

  linkGo(P, word, fn) {
    const go = h('button', 'go', P);
    go.dataset.hit = 'link-' + word.split(' ')[0].replace(/'/g, '');
    h('span', null, go, word);
    go.addEventListener('click', fn);
  }

  linkReadout() {
    const link = this.app.link;
    if (this.linkRead) this.linkRead.textContent = 'round trip ' + (link.rtt === null ? '–' : Math.round(link.rtt) + ' ms');
  }

  /* how the phone is held follows to the PC; it must be asked straight from the tap */
  linkMotion() {
    askMotion().then(r => {
      if (r === 'granted') this.app.link.watchTurn();
    });
  }

  /* a PC already known by its letters: no scan. The camera is still asked for: on the iPhone allowing it is what lets the
     two link directly */
  async linkTo(id) {
    this.linkMotion();
    this.pendingLink = null;
    try {
      await unlockDirect();
    } catch (e) {
      /* without the camera the link may still form on another network */
    }
    this.app.link.start(id);
  }

  /* the camera reads the PC's code and links */
  async linkScan() {
    const link = this.app.link;
    this.linkMotion();
    const got = await scanCode();
    if (got.id) link.start(got.id);
    else if (got.why !== 'cancelled') link.set('failed', got.why);
  }

  readout() {
    const s = this.app.stats;
    const line = `${s.fps || '–'} fps · ${s.delay || '–'} ms`;
    this.readoutEl.textContent = this.showReadout ? line : '';
    this.readoutEl.style.top = (this.vt + 46) + 'px';
    const b = document.getElementById('buildstats');
    if (b) {
      b.textContent = [
        `frames a second while drawing: ${s.fps || 'draw a line'}`,
        `from touch to light on the screen: ${s.delay ? s.delay + ' ms' : 'draw a line'}`,
        `every touch point arrives: ${s.coalesced ? 'yes' : 'no, one per screen refresh'}`,
        `layers this phone holds: ${this.app.ceiling}`,
        `the chamber's light: ${this.lux.ok ? 'on' : 'off, the lamps are drawn plain'}`,
        `storage kept by the phone: ${s.persisted ? 'yes' : 'not promised'}`,
        keptWords(s, this.app.keep)
      ].join('\n');
    }
  }
}

/* the pen in hand by name, with its shape when it holds one (α0.5) */
export function penName(piece) {
  const tip = tipOf(piece.tool, piece.tools[piece.tool] || {});
  return (DB.toolNames[piece.tool] || piece.tool) + (tip ? ' · ' + (isFlat(tip) ? 'flat ' : '') + (DB.tipNames[tip] || tip) : '');
}

/* a PC's six letters, as the PC shows them */
function lettersOf(id) {
  const code = id.slice(DB.link.prefix.length);
  return code.slice(0, 3) + ' ' + code.slice(3);
}

/* the build page's last line: when the piece was last kept, or that it isn't being kept */
function keptWords(s, keep) {
  const at = s.saved ? s.saved.toLocaleTimeString() : null;
  const t = keep && keep.trouble;
  if (t && !t.kept) return `not being kept${at ? ' since ' + at : ''}: ${keep.words()[0]}`;
  return `last saved: ${at || 'not yet'}`;
}

/* undo's arrow (d -1) and redo's (d 1): an arc turning back on itself, its head at the open end */
function arrow(t, d) {
  const x = t.x, y = t.y, sw = d > 0 ? 1 : 0;
  return `M${x - 7 * d} ${y + 6} A8 8 0 1 ${sw} ${x + 7 * d} ${y + 2} M${x + 11 * d} ${y - 3} L${x + 7 * d} ${y + 2} L${x + 2 * d} ${y - 2}`;
}

function hexA(hex, a) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

/* the two pages that stay in the book beside the guide's rooms (the old eight-page text guide went in α0.3) */
function guidePages(app, version) {
  return [
    { id: 'build', title: 'the build', body: [
      `Crudus Lux <> Ex Umbra ${version}. Designed and directed by Nate; built by Claude.`,
      `These numbers come from this phone, while you draw. It holds ${app.ceiling} layers, measured here.`
    ] },
    { id: 'feedback', title: 'feedback', body: [
      'Anything that felt off while drawing. It stays on this phone until you copy it into the chat.'
    ] }
  ];
}
