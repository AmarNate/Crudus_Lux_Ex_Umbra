/* Crudus Lux <> Ex Umbra: the piece, the history, the finger and the light. */

import { DB, FEEL, VERSION } from './db.js';
import { Renderer } from './gl.js';
import { askToKeep, getSetting, setSetting, newestKnown } from './store.js';
import { Keep } from './keep.js';
import { UI } from './ui.js';
import { Chamber } from './chamber.js';
import * as web from './web.js';
import * as shapes from './shapes.js';
import { Home } from './home.js';
import { PhoneLink } from './link.js';
import { linkIdOf } from './scan.js';
import { FEEL_HEAT } from './heat.js';
import { heatOf, huesOf, inkOfHeat } from './hues.js';
import { Photo } from './photo.js';

const W = DB.story.w, H = DB.story.h;
const tenth = v => Math.round(v * 10) / 10;

/* ---------- the piece ---------- */
function newPiece() {
  return {
    v: 1,
    layers: [{ id: 1, name: 'layer 1', sketch: false, visible: true }],
    active: 1,
    bg: 'black',
    ops: [],
    redo: [],
    nextId: 2,
    tools: JSON.parse(JSON.stringify(FEEL.defaults)),
    tool: 'glow',
    color: '#d12d69'
  };
}

export const app = {
  piece: null,
  r: null,
  ui: null,
  ceiling: DB.layerCap,
  live: null,          /* the stroke under the finger */
  stats: { fps: 0, delay: 0, coalesced: false, persisted: false, frames: [], delays: [] },
  dirty: true,

  layer(id) { return this.piece.layers.find(l => l.id === id); },
  activeLayer() { return this.layer(this.piece.active) || this.piece.layers[this.piece.layers.length - 1]; },
  bgColor() { const b = DB.backgrounds.find(x => x.id === this.piece.bg); return b ? b.c : '#000000'; },
  /* the photo under his light as he sees it, or null (α1.1) */
  under() { return this.photo ? this.photo.lie() : null; },
  settings(tool) { return this.piece.tools[tool || this.piece.tool]; },

  /* ---------- layers ---------- */
  allocate(L) {
    L.t = this.r.target();
    if (!L.t) throw new Error('No room for another layer on this phone.');
  },
  rebuild(L) {
    this.r.clear(L.t, [0, 0, 0, 0]);
    if (L.t.warmth && !this.piece.ops.some(op => op.tool === 'heat' && op.layer === L.id)) {      /* no heat left on it, nothing to remember (α1.2) */
      this.r.free(L.t.warmth);
      L.t.warmth = null;
    }
    for (const op of this.piece.ops) if (op.k === 'stroke' && op.layer === L.id) { ensureWeb(this.r, op); this.r.paintStroke(op, L.t); }
  },
  addLayer(sketch) {
    const p = this.piece;
    if (p.layers.length >= this.ceiling) return false;
    if (sketch && p.layers.some(l => l.sketch)) return false;
    const id = p.nextId++;
    /* one past the highest number there is, so no two layers carry the same name (α0.4.4) */
    const n = 1 + Math.max(0, ...p.layers.map(l => Number((/^layer (\d+)$/.exec(l.name) || [])[1] || 0)));
    const L = { id, name: sketch ? 'sketch' : 'layer ' + n, sketch: !!sketch, visible: true };
    this.allocate(L);
    p.layers.push(L);
    p.active = id;
    this.push({ k: 'addLayer', layer: meta(L), at: p.layers.length - 1 });
    return true;
  },
  removeLayer(id) {
    const p = this.piece;
    if (p.layers.length <= 1) return false;
    const at = p.layers.findIndex(l => l.id === id);
    if (at < 0) return false;
    const [L] = p.layers.splice(at, 1);
    this.r.free(L.t); L.t = null;
    if (p.active === id) p.active = this.openNear(Math.min(at, p.layers.length - 1)).id;
    this.push({ k: 'removeLayer', layer: meta(L), at });
    return true;
  },
  setActive(id) {
    const L = this.layer(id);
    if (!L || L.locked) return false;
    this.piece.active = id;
    this.changed(true);
    return true;
  },
  /* the lock (α0.4.1, his ask: "leave layers visible but disabled, so i can draw without affecting them"): a locked
     layer is seen but never drawn on, and the mesh does not snap onto its lines. Locking the layer drawn on moves the
     drawing to the nearest unlocked one; the last unlocked layer cannot be locked, so there is always somewhere to draw. */
  toggleLocked(id) {
    const p = this.piece, L = this.layer(id);
    if (!L) return false;
    if (!L.locked) {
      const open = p.layers.filter(l => !l.locked && l.id !== id);
      if (!open.length) return false;
      L.locked = true;
      if (p.active === id) {
        const at = p.layers.indexOf(L);
        const far = l => Math.abs(p.layers.indexOf(l) - at);
        open.sort((a, b) => far(a) - far(b) || p.layers.indexOf(b) - p.layers.indexOf(a));
        p.active = open[0].id;
      }
    } else L.locked = false;
    this.changed(true);
    return true;
  },
  /* the nearest layer that can be drawn on, from a place in the stack; if every layer left is locked, that one opens
     (α0.4.1: there is always somewhere to draw) */
  openNear(at) {
    const ls = this.piece.layers;
    const open = ls.filter(l => !l.locked);
    if (!open.length) {
      ls[at].locked = false;
      return ls[at];
    }
    return open.sort((a, b) => Math.abs(ls.indexOf(a) - at) - Math.abs(ls.indexOf(b) - at))[0];
  },
  toggleVisible(id) { const L = this.layer(id); if (L) { L.visible = !L.visible; this.changed(true); } },
  setBackground(id) { this.piece.bg = id; this.changed(true); },

  /* ---------- history: every stroke can be taken back and brought forward again ---------- */
  push(op) {
    this.piece.ops.push(op);
    this.piece.redo = [];
    this.changed(false);
    this.scheduleSave(DB.keep.rest);   /* α0.4.1: a beat after the line, and never while the next one is being drawn */
  },
  undo() {
    const p = this.piece, op = p.ops.pop();
    if (!op) return;
    p.redo.push(op);
    if (op.k === 'stroke') { const L = this.layer(op.layer); if (L) this.rebuild(L); }
    else if (op.k === 'addLayer') {
      const at = p.layers.findIndex(l => l.id === op.layer.id);
      if (at >= 0) { this.r.free(p.layers[at].t); p.layers.splice(at, 1); }
      if (!this.layer(p.active)) p.active = this.openNear(p.layers.length - 1).id;
    } else if (op.k === 'removeLayer') {
      const L = Object.assign({}, op.layer);
      this.allocate(L);
      p.layers.splice(op.at, 0, L);
      this.rebuild(L);
      p.active = L.locked ? this.openNear(op.at).id : L.id;   /* a layer back from removal, still locked, is seen, not drawn on */
    }
    this.changed(true);
  },
  redo() {
    const p = this.piece, op = p.redo.pop();
    if (!op) return;
    p.ops.push(op);
    if (op.k === 'stroke') { const L = this.layer(op.layer); if (L) { ensureWeb(this.r, op); this.r.paintStroke(op, L.t); } }
    else if (op.k === 'addLayer') {
      const L = Object.assign({}, op.layer);
      this.allocate(L);
      p.layers.splice(op.at, 0, L);
      p.active = L.locked ? this.openNear(op.at).id : L.id;
    } else if (op.k === 'removeLayer') {
      const at = p.layers.findIndex(l => l.id === op.layer.id);
      if (at >= 0) { this.r.free(p.layers[at].t); p.layers.splice(at, 1); }
      if (!this.layer(p.active)) p.active = this.openNear(p.layers.length - 1).id;
    }
    this.changed(true);
  },

  /* ---------- drawing ---------- */
  startStroke(x, y, t) {
    const s = this.settings();
    const tool = this.piece.tool;
    const spec = {
      layer: this.activeLayer().id, tool,
      color: tool === 'shadow' || tool === 'eraser' || tool === 'blend' ? '#000000' : tool === 'heat' ? inkOfHeat(heatOf(s)) : this.piece.color,
      size: s.size, softness: tool === 'mesh' ? 0 : (s.softness || 0), opacity: s.opacity,   /* pencil softness: α0.4.1 */
      taper: s.taper, seed: Math.random(), catch: tool === 'mesh' ? (s.catch || 0) : 0
    };
    if (tool === 'blend') spec.wet = 1;                    /* wet paint (α0.9): lines without it are laid by the old melt */
    if (tool === 'heat') spec.heat = heatOf(s);            /* which heat (α1.2) */
    if (tool === 'glow' && s.core) spec.core = s.core;     /* the light pen (α0.4): his own core colour */
    const tip = shapes.tipOf(tool, s);
    if (tip) {
      const f = this.ui.frame;
      if (shapes.isFlat(tip)) spec.rim = s.rim === undefined ? FEEL.defaults[tool].rim : s.rim;
      Object.assign(spec, { tip, taper: 0, slop: shapes.slopFor(W / f.sw / (this.zoom || 1)), turn: shapes.facing(tip, f.turn) });
    }
    if (this.zoom > 1) spec.scale = Math.round(1e4 / this.zoom) / 1e4;   /* drawn zoomed in: the same size on screen (α0.4.2) */
    this.beginLive(spec, x, y, t);
    if (this.link) this.link.liveStart(this.live, t);
  },
  /* a line begins with this look and seed (α0.4: split from startStroke, so the PC can begin the very same line the phone began) */
  beginLive(spec, x, y, t) {
    const A = this.layer(spec.layer) || this.activeLayer();
    const wasHidden = !A.visible;
    if (!A.visible) A.visible = true;      /* drawing on a hidden layer shows it */
    this.r.beginLive(this.piece.layers, this.bgColor(), A.id, this.under());
    if (this.gone) this.r.liveBox = this.gone;      /* a line taken back just now is still on the screen: painted over first (α1.0) */
    this.live = Object.assign({ k: 'stroke' }, spec, { pts: [x, y], times: [t], w: null, drawn: 0, strandsDrawn: 0, wasHidden });
    if (spec.tip) shapes.begin(this.live, this.r.radius(spec));
    if (spec.tool === 'heat') this.beginHeat(this.live);
    if (spec.tool === 'mesh') web.begin(this.live, this.r.radius(this.live), web.anchorsFrom(this.piece.ops, this.piece.layers, -1));
    this.r.beginStroke();
  },
  /* a line of heat (α1.0): its points and times are rounded as they come, so what he sees under the finger is what lands */
  beginHeat(s) {
    s.pts = s.pts.map(tenth);
    Object.assign(s, { dt: [0], run: {}, last: s.times[0], felt: s.times[0], held: true, burnt: 0 });
  },
  /* one point of it, with how long the hand took to get there; the same place again is a hand held still, and counts */
  heatPoint(s, x, y, t) {
    const now = Math.max(t, s.last), took = Math.min(FEEL_HEAT.gap, Math.round(now) - Math.round(s.last));
    if (!took && tenth(x) === s.pts[s.pts.length - 2] && tenth(y) === s.pts[s.pts.length - 1]) return;
    s.pts.push(tenth(x), tenth(y));
    s.times.push(now);
    s.dt.push(took);
    s.last = now;
    if (this.link) this.link.livePoint(x, y, now);
  },
  /* the hand went somewhere (ui.feel says when, from the touch itself: with steady the line lies behind it, and its age says nothing
     about the hand) */
  heatMoves(t) {
    const s = this.live;
    if (s && s.dt) Object.assign(s, { felt: t, held: false, burnt: 0 });
  },
  /* the hand is still but down: it goes on warming where it stands, once the line steady held back has landed at the tip, so the heat
     gathers there and not behind it. After a frame that hung, the touches that waited come first. The PC gets these points from the
     phone */
  keepWarm(s, now) {
    if (s.tool !== 'heat' || this.mirror) return;
    const hung = now - (s.seen || now) > FEEL_HEAT.hung;
    s.seen = now;
    if (hung || !s.opacity || s.burnt > FEEL_HEAT.enough) return;
    if (!s.held) {
      if (now - s.felt < FEEL.steadyPauseMs) return;
      s.held = true;
      if (this.ui) this.ui.catchUp();
    }
    if (now - s.last < FEEL_HEAT.still) return;
    s.burnt += (now - s.last) / 1000 * FEEL_HEAT.climb * s.opacity;
    this.heatPoint(s, s.pts[s.pts.length - 2], s.pts[s.pts.length - 1], now);
  },
  addPoint(x, y, t) {
    const s = this.live; if (!s) return;
    if (s.tip) {
      shapes.follow(s, x, y);
      if (this.link) this.link.livePoint(x, y, t);
      return;
    }
    if (s.tool === 'heat') {
      this.heatPoint(s, x, y, t);
      return;
    }
    const n = s.pts.length;
    const dx = x - s.pts[n - 2], dy = y - s.pts[n - 1];
    if (dx * dx + dy * dy < 0.0001) return;     /* the very same spot: nothing new to draw */
    s.pts.push(x, y); s.times.push(t);
    if (s.web) web.advance(s);
    if (this.link) this.link.livePoint(x, y, t);
  },
  /* the line under way laid again where its points came to rest (steady, α0.8) */
  relay(points) {
    const s = this.live, kept = points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) >= 0.01);
    if (kept.length < 2) return;
    s.pts = kept.flatMap(p => [p[0], p[1]]);
    s.times = kept.map(p => p[2]);
  },
  endStroke(lifted) {
    const s = this.live; if (!s) return;
    if (this.tooSmall(s)) {
      this.cancelStroke();
      this.ui.showNote('drag out to size it', 'shelf', 2400);
      return;
    }
    this.live = null;
    s.w = taperWidths(s, lifted);
    const op = {
      k: 'stroke', layer: s.layer, tool: s.tool, color: s.color, size: s.size, softness: s.softness,
      opacity: s.opacity, taper: s.taper, seed: s.seed,
      pts: s.pts.map(v => Math.round(v * 10) / 10), w: s.w ? s.w.map(v => Math.round(v * 1000) / 1000) : null
    };
    if (s.wet) op.wet = 1;
    if (s.heat) op.heat = s.heat;
    if (s.dt) op.dt = s.dt;
    if (s.core) op.core = s.core;
    if (s.scale) op.scale = s.scale;
    if (s.tip) Object.assign(op, { tip: s.tip, rad: s.rad, turn: s.turn });
    if (s.rim !== undefined) op.rim = s.rim;
    if (s.tool === 'mesh') { op.catch = s.catch; op.strands = s.strands.map((v, i) => i % 8 < 6 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000); }
    const L = this.layer(op.layer);
    if (L) { this.r.beginStroke(); this.r.drawSegments(op, 0); this.r.drawStrands(op, 0); this.r.bake(op, L.t); }
    this.push(op);
    if (document.hidden) this.saveNow(true);   /* the app is already going away: this line is saved now, not after it sleeps */
  },

  /* a shape only tapped, too small on the screen to be seen as one: a stray touch, not something he laid (α0.7) */
  tooSmall(s) {
    return !!s.tip && !s.sizing && s.rad * this.ui.frame.sw / W * (this.zoom || 1) < DB.shape.least;
  },

  /* a line taken back before it was ever laid (pen mode: it was begun by a resting hand); nothing is kept */
  cancelStroke() {
    if (!this.live) return;
    const L = this.layer(this.live.layer);
    if (L && this.live.wasHidden) L.visible = false;   /* a line that never happened does not show a hidden layer either */
    this.gone = this.r.box(this.live);
    this.live = null;
    if (this.link) this.link.liveCancel();
    this.changed(false);
  },

  /* a mesh stroke gets its strands (the pen's room shows one before it is ever drawn, α0.6) */
  weave(op) { ensureWeb(this.r, op); },

  /* a laid stroke painted onto its layer (α0.4: the PC paints what the phone laid) */
  paintOp(op) {
    const L = this.layer(op.layer);
    if (!L) return;
    ensureWeb(this.r, op);
    this.r.paintStroke(op, L.t);
  },

  /* ---------- the picture ---------- */
  changed(save) {
    this.dirty = true;
    if (save) this.scheduleSave();
    if (this.link) this.link.changed();     /* α0.4: whatever changed goes to the PC when linked */
    this.request();
  },
  request() { if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t)); },
  frame(now) {
    this.raf = 0;
    const s = this.live;
    if (s && s.tip) {                    /* a shape under the finger is drawn whole each time (α0.5) */
      this.r.beginStroke();
      this.r.drawShape(s);
    } else if (s) {
      this.keepWarm(s, now);
      const nPts = s.pts.length / 2;
      if (!s.dot) { if (nPts === 1) this.r.drawSegments(s, 0, 0); s.dot = true; }
      if (nPts - 1 > s.drawn) { this.r.drawSegments(s, s.drawn, nPts - 1); s.drawn = nPts - 1; }
      if (s.strands && s.strands.length / 8 > s.strandsDrawn) { this.r.drawStrands(s, s.strandsDrawn); s.strandsDrawn = s.strands.length / 8; }
    }
    if (s) this.r.composeLive(s);
    else this.r.compose(this.piece.layers, this.bgColor(), { photo: this.under() });
    this.gone = null;
    this.r.present();
    this.dirty = false;
    /* the readout: frames per second while drawing, and how long a touch waits for its light */
    const st = this.stats;
    /* α0.4.3: frames a second counts only frames drawn one after another while a line is down. It used to count the last
       30 frames whatever lay between them, so the pauses between quick lines read as 4 to 15 frames a second while the
       phone was drawing at 60 (his recording, 21 Dec: the canvas updated 50 to 60 times a second) */
    if (s && st.last && now - st.last < 1000) {   /* a slow frame while drawing counts: that is the lag it is there to show */
      st.frames.push(now - st.last);
      while (st.frames.length > 30) st.frames.shift();
      if (st.frames.length > 5) st.fps = Math.round(1000 * st.frames.length / st.frames.reduce((a, b) => a + b, 0));
    }
    st.last = s ? now : 0;
    if (this.lastEventTime) { st.delays.push(performance.now() - this.lastEventTime); this.lastEventTime = 0; while (st.delays.length > 30) st.delays.shift(); st.delay = Math.round(st.delays.reduce((a, b) => a + b, 0) / st.delays.length); }
    if (this.ui) this.ui.readout();
    if (this.pcLink) this.pcLink.painted();
    if (s) this.request();
  },

  /* the piece changed and wants keeping. When and how is keep.js (α0.4.4). Since α0.4.1 (his recording, 20 Dec) a save never
     runs while a line is down: it froze the phone mid-line and an arch came out a box */
  scheduleSave(ms) {
    if (this.keep) this.keep.changed(ms);
  },
  /* leaving: the app is being put away, so it saves at once; due: he is sketching without a rest and the wait is over */
  saveNow(leaving, due) {
    return this.keep ? this.keep.save(leaving, due) : Promise.resolve();
  },
  /* the piece as it is kept: everything but the light on the phone's graphics */
  plain() {
    const p = this.piece;
    const all = [...p.ops, ...p.redo], tips = all.map(op => op.tip).filter(Boolean);
    let v = tips.some(shapes.isFlat) ? DB.piece.flat : tips.length ? DB.piece.shapes : DB.piece.plain;
    if (all.some(op => op.wet)) v = DB.piece.wet;
    if (p.tool === 'heat' || all.some(op => op.tool === 'heat')) v = DB.piece.heat;
    if (all.some(op => op.heat)) v = DB.piece.hues;
    return Object.assign({}, p, { v, layers: p.layers.map(meta), ops: p.ops.slice(), redo: p.redo.slice() });
  },
  /* something about the keeping changed: the build page's numbers follow */
  told() { if (this.ui) this.ui.readout(); },

  /* another piece on the canvas in place of this one (α0.4.4: what another tab drew) */
  replace(piece) {
    for (const L of this.piece.layers) this.r.free(L.t);
    this.piece = Object.assign(newPiece(), piece);
    this.keep.changes++;                     /* another picture: a prepared save is made again */
    this.lay();
    this.changed(false);
    if (this.ui) this.ui.render();
  },
  /* every layer gets its light, painted from its lines; the pen never opens on a locked layer (α0.4.1) */
  lay() {
    const on = this.layer(this.piece.active);
    if (!on || on.locked) this.piece.active = this.openNear(this.piece.layers.length - 1).id;
    for (const L of this.piece.layers) {
      this.allocate(L);
      this.rebuild(L);
    }
  },

  /* the colour scoop: what the picture shows at a story point, as a pen colour */
  scoopBegin() { this.r.compose(this.piece.layers, this.bgColor(), { photo: this.under() }); },
  scoop(x, y) {
    const [r, g, b] = this.r.pick(x, y);
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  },

  /* ---------- export: the story picture, 1206 x 2144 PNG ---------- */
  /* backgrounds: as drawn, see-through, on black, or key colour (α0.2): the piece on black, with the bare ground
     around it one flat colour a video editor cuts out (overKey says why the light is never mixed with the key),
     or on the photo he drew over, as bright as it stands on his screen (α1.1) */
  picture(what, bgMode, key) {
    const p = this.piece;
    let bg = this.bgColor(), seeThrough = false;
    if (bgMode === 'see-through' || bgMode === 'key colour' || (bgMode === 'as drawn' && !bg)) {
      bg = null;
      seeThrough = true;
    }
    if (bgMode === 'on black') bg = '#000000';
    const opts = { ignoreVisibility: what !== 'whole piece' };
    if (what === 'whole piece') opts.skipSketch = true;
    if (what === 'this layer') opts.only = this.activeLayer().id;
    if (bgMode === 'on the photo' && this.photo) opts.photo = this.photo.lie(true);
    if (what === 'sketch layer') { const sk = p.layers.find(l => l.sketch); if (!sk) return null; opts.only = sk.id; }
    this.r.compose(p.layers, bg, opts);
    const px = this.r.readPicture(seeThrough);
    if (bgMode === 'key colour') {
      this.r.compose(p.layers, '#000000', opts);
      overKey(this.r.readPicture(false), px, key || this.proposeKey());
    }
    this.changed(false);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0);
    return c;
  },

  /* the key colour furthest in hue from every colour the piece lights with (white, black and greys have no hue and do not count) */
  proposeKey() {
    const hues = [];
    for (const op of this.piece.ops) {
      if (op.k !== 'stroke' || op.tool === 'shadow' || op.tool === 'eraser' || op.tool === 'blend') continue;
      for (const c of op.heat ? huesOf(op.heat) : [op.color]) {
        const h = hueOf(c);
        if (h !== null && !hues.includes(h)) hues.push(h);
      }
    }
    let best = DB.keys[0], far = -1;
    for (const k of DB.keys) {
      const kh = hueOf(k.c);
      const near = hues.length ? Math.min(...hues.map(h => Math.min(Math.abs(h - kh), 360 - Math.abs(h - kh)))) : 180;
      if (near > far) {
        far = near;
        best = k;
      }
    }
    return best.id;
  }
};

/* the key colour picture (α0.2): the piece lit on black, and only the bare ground around it turned into the key.
   A glow's falloff is never mixed with the key: a keyer without un-mixing (most phone editors, and any that works on
   video's halved colour detail) would leave the key's colour in it as a haze. So the light fades into black, as the
   neon always does, and the key starts where the light ends. Over a bright video the glow keeps that thin black ground. */
/* onBlack: the piece as drawn on black; px: the see-through picture, whose coverage says where the ground is bare (written over) */
function overKey(onBlack, px, keyId) {
  const k = DB.keys.find(x => x.id === keyId) || DB.keys[0];
  const key = [1, 3, 5].map(i => parseInt(k.c.slice(i, i + 2), 16));
  for (let i = 0; i < px.length; i += 4) {
    const bare = px[i + 3] / 255 < DB.keyEdge;
    for (let c = 0; c < 3; c++) px[i + c] = bare ? key[c] : onBlack[i + c];
    px[i + 3] = 255;
  }
}

/* a colour's hue in degrees, or null when it is too grey to have one */
function hueOf(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (mx === 0 || d / mx < 0.2) return null;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/* readbacks for the checks (tools/check.py): what the screen holds at full view brightness */
app.snapshot = function () {
  this.r.compose(this.piece.layers, this.bgColor(), {});
  this._snap = this.r.readPicture(false);
  this.changed(false);
  return true;
};
app.px = function (x, y) { const i = (Math.round(y) * W + Math.round(x)) * 4, s = this._snap; return [s[i], s[i + 1], s[i + 2], s[i + 3]]; };
app.hash = function () { let h = 2166136261 >>> 0; const s = this._snap; for (let i = 0; i < s.length; i += 1) { h ^= s[i]; h = Math.imul(h, 16777619) >>> 0; } return h; };
app.maxChannel = function () { let m = 0; const s = this._snap; for (let i = 0; i < s.length; i += 4) { const v = Math.min(s[i], s[i + 1], s[i + 2]); if (v > m) m = v; } return m; };

/* a mesh stroke saved before the web existed gets its web once, from its own path and seed */
function ensureWeb(r, op) {
  if (op.tool !== 'mesh' || op.strands) return;
  const s = { pts: [op.pts[0], op.pts[1]], seed: op.seed, size: op.size };
  web.begin(s, r.radius(op), new Map());
  for (let i = 2; i < op.pts.length; i += 2) { s.pts.push(op.pts[i], op.pts[i + 1]); web.advance(s); }
  op.strands = s.strands.map((v, i) => i % 8 < 6 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000);
  if (op.catch === undefined) op.catch = 0;
}

function meta(L) { return { id: L.id, name: L.name, sketch: L.sketch, visible: L.visible, locked: !!L.locked }; }

/* a lift while still moving thins the tail, over a length set by the taper string; never rounds a corner */
function taperWidths(s, lifted) {
  const n = s.pts.length / 2;
  if (!lifted || !s.taper || n < 3) return null;
  const k = Math.max(0, n - 4);
  const dt = s.times[n - 1] - s.times[k];
  let dist = 0;
  for (let i = k; i < n - 1; i++) dist += Math.hypot(s.pts[i * 2 + 2] - s.pts[i * 2], s.pts[i * 2 + 3] - s.pts[i * 2 + 1]);
  const sc = s.scale || 1;                       /* zoomed in, the hand moves fewer story pixels for the same flick (α0.4.2) */
  const speed = dist / Math.max(dt, 1) / sc;
  if (speed < FEEL.taperSpeed) return null;
  const L = s.taper * FEEL.taperLen * sc * Math.min(2, speed / FEEL.taperSpeed);
  const w = new Array(n).fill(1);
  let fromEnd = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (i < n - 1) fromEnd += Math.hypot(s.pts[i * 2 + 2] - s.pts[i * 2], s.pts[i * 2 + 3] - s.pts[i * 2 + 1]);
    if (fromEnd >= L) break;
    w[i] = 0.12 + 0.88 * (fromEnd / L);
  }
  return w;
}

/* ---------- start ---------- */
/* the PC (α0.4): a big screen for the phone's piece. Chosen by a fine pointer and no touch, or ?pc / ?phone */
function isPC() {
  const q = new URLSearchParams(location.search);
  if (q.has('phone')) return false;
  if (q.has('pc')) return true;
  return matchMedia('(pointer: fine)').matches && !navigator.maxTouchPoints && window.innerWidth >= 900;
}

async function startPC() {
  const { PCView } = await import('./pcview.js');
  document.body.classList.add('pc');
  const canvas = document.getElementById('art');
  try {
    app.r = new Renderer(canvas);
  } catch (e) {
    const f = document.getElementById('fail');
    f.textContent = String(e.message || e);
    f.hidden = false;
    return;
  }
  app.mirror = true;
  app.ceiling = app.r.measureCeiling(DB.layerCap);
  app.piece = newPiece();
  for (const L of app.piece.layers) app.allocate(L);
  app.view = new PCView(app);
  lightLost(canvas);
  app.changed(false);
  window.__app = app;
  document.title = 'Crudus Lux <> Ex Umbra · the big screen';
  document.body.dataset.ready = '1';
}

/* the PC's graphics can be taken away (sleep, a driver reset). When they come back every layer is painted again from its
   lines and the link never notices; when they do not, the page opens itself again (α0.4.5) */
function lightLost(canvas) {
  let wait = 0;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    app.pcLink.dark = true;
    if (app.live) app.live = null;
    wait = setTimeout(() => location.reload(), DB.link.darkMs);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(wait);
    const bright = app.r.bright;
    app.r = new Renderer(canvas);
    app.r.bright = bright;
    app.lay();
    app.changed(false);
    app.pcLink.lightBack();
  });
}

/* a link opened from outside: by the phone's own camera (α0.4), also in a tab that already shows the app (α0.4.5). The link
   membrane waits for one tap, which the camera needs */
function linkOpened() {
  const id = linkIdOf(location.hash);
  if (!id) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!(app.link.linked && app.link.target === id)) app.ui.pendingLink = id;
  app.ui.setMode('link');
}

async function start() {
  if (isPC()) {
    startPC();
    return;
  }
  const lux = new Chamber(document.getElementById('lux'));   /* the chamber's light (α0.6), the home's too */
  window.__lux = lux;
  window.__home = new Home(lux); /* the home comes up first, on every open; the chamber loads under it */
  const canvas = document.getElementById('art');
  try { app.r = new Renderer(canvas); }
  catch (e) { window.__home.dismiss(true); document.getElementById('fail').textContent = String(e.message || e); document.getElementById('fail').hidden = false; return; }
  app.ceiling = app.r.measureCeiling(DB.layerCap);
  app.keep = new Keep(app);
  app.piece = Object.assign(newPiece(), await app.keep.open());
  try { app.lay(); }
  catch (e) { window.__home.dismiss(true); const f = document.getElementById('fail'); f.textContent = String(e.message || e); f.hidden = false; return; }
  app.keep.begin();
  app.stats.persisted = await askToKeep();
  app.stats.coalesced = typeof PointerEvent !== 'undefined' && 'getCoalescedEvents' in PointerEvent.prototype;
  app.link = new PhoneLink(app, { getSetting, setSetting });
  const tone = getSetting('tone', DB.defaultTone);
  app.ui = new UI(app, { lux, tone: DB.tones[tone] ? tone : DB.defaultTone, setSetting, getSetting, version: VERSION });
  app.photo = new Photo(app);
  app.photo.open();
  app.changed(false);
  app.ui.render();
  linkOpened();
  window.addEventListener('hashchange', linkOpened);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      app.saveNow(true);
      app.photo.leaving();
    } else app.keep.look();                    /* another tab may have drawn meanwhile (α0.4.4) */
  });
  window.addEventListener('storage', e => {
    if (e.key === 'cl.rev' && newestKnown() !== app.keep.known) app.keep.look();
  });
  /* iOS can take the light away when the app sleeps; the piece is safe in its strokes, so it simply reopens */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); app.saveNow(true); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  window.addEventListener('pagehide', () => {
    app.saveNow(true);
    app.photo.leaving();
  });
  window.__app = app;
  document.title = 'Crudus Lux <> Ex Umbra';
  document.body.dataset.ready = '1';
}

start();
