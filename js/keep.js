/* Keeping the piece (α0.4.4): when it is saved, what is said when it cannot be, and two tabs that share one piece.

   Contents
   1. when: a rest after a line, or the longest wait while he sketches without one
   2. the save: the whole piece, or only the newest lines
   3. another tab saved since: both tabs' lines are kept
   4. opening: a kept piece that is damaged, newer than the app, or out of reach
   5. what the drawing screen says */

import { DB, FEEL } from './db.js';
import { isHeat } from './hues.js';
import { loadPiece, savePiece, saveTail, setAside, key, Newer } from './store.js';

const K = DB.keep;

export class Keep {
  constructor(app) {
    this.app = app;
    this.changes = 0;        /* goes up with everything that changes the piece */
    this.savedAt = 0;        /* the change the newest save holds */
    this.since = 0;          /* when the oldest unsaved change came */
    this.known = '';         /* the stamp of the newest save this tab knows */
    this.whole = null;       /* the last whole save: its stamp and the lines it holds */
    this.kept = null;        /* what the store holds as far as this tab knows, tail included: lines, layers, background */
    this.unsure = false;     /* looked away: an app from before α0.4.4 may have saved without a stamp */
    this.trouble = null;     /* why nothing is being kept, or what was left out: { why, … } */
    this.closed = false;     /* the kept piece could not be read: never save over it */
  }

  /* ---------- 1. when ---------- */

  /* the piece changed: saved after ms of rest. Sketching without a rest, the save is due after DB.keep.longest at the
     latest and lands in the gap between two lines (his sketching was never saved until the hand rested: health check C16) */
  changed(ms) {
    this.changes++;
    if (!this.since) this.since = performance.now();
    this.arm(ms || K.soon);
    if (this.closed && this.app.ui) this.app.ui.keepLine();      /* its way out depends on whether something is drawn */
  }

  arm(ms) {
    clearTimeout(this.timer);
    const left = Math.max(0, K.longest - (performance.now() - this.since));
    const due = left < ms;
    this.timer = setTimeout(() => this.app.saveNow(false, due), due ? left : ms);
  }

  /* ---------- 2. the save ---------- */

  /* leaving: the app is being put away. due: the longest wait is over and he is still sketching, so only the newest lines
     go, which takes no time under the pen. A save never runs while a line is down (α0.4.1), except on leaving */
  async save(leaving, due) {
    clearTimeout(this.timer);
    if (this.app.live && !leaving) {
      this.arm(K.lift);
      return;
    }
    if (this.closed || this.app.mirror || this.changes === this.savedAt) return;
    if (this.busy && !leaving) {
      this.arm(K.lift);
      return;
    }
    this.busy = true;
    try {
      if (this.unsure) await this.recheck();
      for (let i = 0; !this.closed; i++) {
        try {
          await this.put(leaving, due);
          break;
        } catch (e) {
          if (!(e instanceof Newer) || i === K.tries) throw e;
          if (!(await this.join(null, leaving))) break;      /* joined: saved again at once, also on the way out */
        }
      }
    } catch (e) {
      this.failed(e);
    } finally {
      this.busy = false;
    }
    if (this.changes !== this.savedAt && !(this.trouble && this.trouble.failing)) this.arm(K.soon);
  }

  async put(leaving, due) {
    const at = this.changes, piece = this.app.plain(), tail = due && !leaving ? this.tail() : null;
    const rev = tail ? await saveTail(tail, this.known) : await savePiece(piece, this.known, leaving);
    this.known = rev;
    if (!tail) this.whole = { rev, ops: piece.ops };
    this.holds(piece);
    this.landed(at);
  }

  /* what the store holds now, to tell later what is new here and what was taken back */
  holds(piece) {
    const layers = new Map(piece.layers.map(L => [L.id, { visible: L.visible, locked: L.locked }]));
    this.kept = { ops: piece.ops.slice(), bg: piece.bg, layers };
  }

  /* the lines since the last whole save, when nothing before them changed (an undo past it asks for a whole save) */
  tail() {
    const p = this.app.piece, w = this.whole;
    if (!w || p.redo.length) return null;
    const n = w.ops.length;
    if (p.ops.length < n || (n && p.ops[n - 1] !== w.ops[n - 1])) return null;
    const state = this.app.plain();
    delete state.ops;
    delete state.redo;
    return { on: w.rev, from: n, ops: p.ops.slice(n), state };
  }

  landed(at) {
    this.savedAt = at;
    this.since = this.changes === at ? 0 : performance.now();
    this.app.stats.saved = new Date();
    if (this.trouble && this.trouble.failing) this.say(null);
    this.app.told();
  }

  failed(e) {
    this.since = performance.now();       /* tried: the next try waits its turn again */
    const full = e && (e.name === 'QuotaExceededError' || /quota|space|full/i.test(e.message || ''));
    this.say({ why: full ? 'full' : 'refused', failing: true });
  }

  /* ---------- 3. another tab ---------- */

  /* this tab is looked at again, or another one just saved: take what is newer, unless something here is unsaved
     (then the next save joins the two) */
  async look() {
    this.unsure = true;
    if (this.closed || this.busy || this.app.live || this.app.mirror || this.changes !== this.savedAt) return;
    this.busy = true;
    try {
      await this.recheck();
    } catch (e) { /* out of reach right now: the next save says so if it stays that way */ }
    this.busy = false;
  }

  async recheck() {
    const got = await loadPiece();
    if (got.rev === this.known && !got.foreign) {
      this.unsure = false;
      return;
    }
    if (await this.join(got)) this.unsure = false;
  }

  /* what the store holds, with this tab's own news laid on it: its new lines and layers, and without the lines it took back.
     Gives back whether it was done */
  async join(found, leaving) {
    const got = found || await loadPiece();
    if (this.app.live && !leaving) return false;         /* a line began meanwhile: the next save joins them */
    if (!got.piece) {                                    /* the store was emptied: all of it is written again */
      this.known = got.rev;
      this.whole = null;
      this.kept = null;
      this.changes++;
      return true;
    }
    const read = await this.receive(got);
    if (!read) return false;
    const theirs = read.piece, base = this.kept || { ops: [], bg: theirs.bg, layers: new Map() };
    const news = laid(this.app, base, theirs);
    this.known = got.rev;
    this.whole = null;                                   /* the next save writes the whole piece */
    this.holds(theirs);
    this.app.replace(news.piece);
    if (news.own || got.foreign || read.hurt) this.since = performance.now();
    else {
      this.savedAt = this.changes;
      this.since = 0;
    }
    return true;
  }

  /* a kept piece, read: null when it must be left alone. A damaged one is copied aside whole before anything is mended */
  async receive(got) {
    if (got.piece.v > Math.max(...Object.values(DB.piece))) {
      this.closed = true;
      this.say({ why: 'newer' });
      return null;
    }
    const { piece, left, mended, gone } = sound(structuredClone(got.piece));
    const hurt = left + mended > 0 || gone, about = { left, mended, gone };
    if (!hurt) return { piece, hurt };
    try {
      await setAside(got.piece);
      this.say({ why: 'left', kept: true, ...about });
    } catch (e) {
      this.closed = true;                                /* no copy, so the only one there is stays as it is */
      this.say({ why: 'left-only', ...about });
    }
    return { piece, hurt };
  }

  /* ---------- 4. opening ---------- */

  /* reads the kept piece; gives back a piece to open, or null for a new one. Whatever could not be read is said */
  async open() {
    let got;
    for (let i = 0; ; i++) {
      try {
        got = await loadPiece();
        break;
      } catch (e) {
        const never = (e && e.name === 'SecurityError') || typeof indexedDB === 'undefined';
        if (never || i === K.tries) {
          this.closed = true;
          this.say({ why: never ? 'blocked' : 'unreadable' });
          return null;
        }
        await new Promise(r => setTimeout(r, K.again));       /* iOS sometimes needs a moment after waking */
      }
    }
    this.known = got.rev;
    if (!got.piece) return null;
    const read = await this.receive(got);
    if (!read) return null;
    this.fresh = read.hurt || got.foreign;              /* saved again right after opening, so it is mended once */
    this.opened = got.piece.rev && !this.fresh ? got.piece.rev : null;
    return read.piece;
  }

  /* the opened piece is on the canvas: from here on, its lines are what the last whole save holds */
  begin() {
    this.savedAt = this.changes;
    this.since = 0;
    this.holds(this.app.piece);
    if (this.opened && this.opened === this.known) this.whole = { rev: this.opened, ops: this.app.piece.ops.slice() };
    if (this.fresh && !this.closed) this.changed();
  }

  /* ---------- 5. what is said ---------- */

  say(trouble) {
    this.trouble = trouble;
    this.app.told();
    if (this.app.ui) this.app.ui.keepLine();
  }

  /* two short lines for the drawing screen: what is wrong, and the way out. A tap does what the second line says */
  words() {
    const t = this.trouble;
    if (!t) return null;
    const many = n => (n === 1 ? '1 line' : n + ' lines');
    const hurt = t.gone ? 'your lines could not be read'
      : t.left ? `${many(t.left)} could not be read and stayed out` : `${many(t.mended)} had damage, now mended`;
    const drawn = this.app.piece && this.app.piece.ops.length > 0;       /* on a canvas that is not kept */
    const out = again => (drawn ? ['new lines are not kept · tap to save the picture', 'save'] : [again, 'reload']);
    return {
      full: ['this phone is full: new lines are not kept', 'tap to save the picture', 'save'],
      refused: ['new lines are not being kept', 'tap to save the picture', 'save'],
      blocked: ['this browser keeps nothing after you close it', 'tap to save the picture before you go', 'save'],
      unreadable: ['your piece could not be opened; it is still here', ...out('tap to try again')],
      newer: ['this piece was made in a newer version', ...out('tap to open the app again')],
      left: [hurt, 'the original is kept too · tap to close this', 'close'],
      'left-only': [t.gone ? 'your lines could not be read; nothing new is kept' : 'some lines could not be read; nothing new is kept', 'tap to save the picture', 'save']
    }[t.why];
  }
}

/* theirs, with this tab's own news on it. base: what this tab knew the store held */
function laid(app, base, theirs) {
  const mine = app.piece, M = mine.ops, layers = theirs.layers.map(L => Object.assign({}, L));
  const p = Object.assign({}, theirs, { ops: theirs.ops.slice(), layers, redo: [] });
  let same = 0;
  while (same < base.ops.length && base.ops[same] === M[same]) same++;
  const now = new Set(M), before = new Set(base.ops), known = new Set(base.ops.map(key));
  const back = new Set(base.ops.slice(same).filter(op => op.k === 'stroke' && !now.has(op)).map(key));
  const own = M.slice(same).filter(op => !before.has(op));
  p.ops = p.ops.filter(op => !back.has(key(op)));
  let changed = own.length + back.size;
  /* the pen in his hand stays his; a background or a layer's eye and lock follow whoever changed them */
  for (const k of ['tool', 'color', 'tools']) p[k] = mine[k];
  if (mine.bg !== base.bg) {
    p.bg = mine.bg;
    changed++;
  }
  for (const L of p.layers) {
    const m = mine.layers.find(x => x.id === L.id), was = base.layers.get(L.id);
    for (const k of ['visible', 'locked']) {
      if (!m || !was || m[k] === was[k]) continue;
      L[k] = m[k];
      changed++;
    }
  }
  const ids = new Map(), there = new Set(p.ops.map(key)), id = x => (ids.has(x) ? ids.get(x) : x);
  const has = x => p.layers.some(L => L.id === x);
  /* a layer of his own: a number and a name nobody else has. Null when the phone holds no more */
  const add = L => {
    const sketch = L.sketch && p.layers.find(x => x.sketch);
    if (sketch) return sketch.id;
    if (p.layers.length >= app.ceiling) return null;
    const n = 1 + Math.max(0, ...p.layers.map(x => Number((/^layer (\d+)$/.exec(x.name) || [])[1] || 0)));
    const named = p.layers.some(x => x.name === L.name) ? 'layer ' + n : L.name;
    const layer = { id: p.nextId++, name: named, sketch: !!L.sketch, visible: L.visible !== false, locked: !!L.locked };
    p.ops.push({ k: 'addLayer', layer: Object.assign({}, layer), at: p.layers.length });
    p.layers.push(layer);
    return layer.id;
  };
  p.nextId = Math.max(p.nextId, ...p.layers.map(L => L.id + 1));
  for (const op of own) {
    if (op.k === 'addLayer') {
      ids.set(op.layer.id, add(mine.layers.find(L => L.id === op.layer.id) || op.layer));
    } else if (op.k === 'removeLayer') {
      const at = p.layers.findIndex(L => L.id === id(op.layer.id));
      const drawnThere = p.ops.some(o => o.k === 'stroke' && o.layer === id(op.layer.id) && !ids.has(op.layer.id) && !known.has(key(o)));
      if (at < 0 || p.layers.length < 2 || drawnThere) continue;
      const [L] = p.layers.splice(at, 1);
      p.ops.push({ k: 'removeLayer', layer: L, at });
    } else if (!there.has(key(op))) {
      /* its layer was removed there: it comes back for what was drawn on it here */
      if (id(op.layer) !== null && !has(id(op.layer))) ids.set(op.layer, add(mine.layers.find(L => L.id === op.layer) || { name: 'layer ' + op.layer }));
      let on = id(op.layer);
      if (on === null) {
        if (['eraser', 'blend', 'shadow'].includes(op.tool)) continue;         /* never over lines it was not drawn on */
        on = p.active;
      }
      p.ops.push(on === op.layer ? op : Object.assign({}, op, { layer: on }));
    }
  }
  if (has(id(mine.active))) p.active = id(mine.active);
  return { piece: p, own: changed > 0 };
}

/* ---------- what is sound in a kept piece ---------- */

/* every pen a line can be drawn with, the ones without a lamp of their own too (α1.0) */
const PENS = [...DB.tools, ...Object.keys(DB.guests)];
const num = v => typeof v === 'number' && Number.isFinite(v);
const hex = v => typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
const nums = a => Array.isArray(a) && a.every(num);

function soundLayer(L) {
  return !!L && num(L.id) && typeof L.name === 'string';
}

/* a line that can be drawn needs its pen, its layer and its points; anything else that is damaged is mended, so a line
   is left out only when there is nothing to draw. A value an older version never had gets its start and is no damage.
   Gives back null when there is nothing to draw, else whether it was mended */
function soundOp(op) {
  if (!op || typeof op !== 'object') return null;
  if (op.k !== 'stroke') return (op.k === 'addLayer' || op.k === 'removeLayer') && soundLayer(op.layer) && num(op.at) ? false : null;
  if (!PENS.includes(op.tool) || !num(op.layer) || !Array.isArray(op.pts)) return null;
  let mended = false;
  const fix = (k, ok, v) => {
    if (ok(op[k])) return;
    if (op[k] !== undefined && op[k] !== null) mended = true;
    if (v === undefined) delete op[k];
    else op[k] = v;
  };
  if (!nums(op.pts) || op.pts.length % 2) {
    const pts = [];
    for (let i = 0; i + 1 < op.pts.length; i += 2) if (num(op.pts[i]) && num(op.pts[i + 1])) pts.push(op.pts[i], op.pts[i + 1]);
    op.pts = pts;
    op.w = null;
    delete op.strands;
    mended = true;
  }
  if (op.pts.length < 2) return null;
  const d = FEEL.defaults[op.tool];
  for (const k of ['size', 'softness', 'opacity', 'taper']) fix(k, num, d[k]);
  fix('seed', num, Math.random());
  fix('color', hex, '#d12d69');
  fix('w', w => nums(w) && w.length === op.pts.length / 2, null);
  fix('core', hex);
  fix('scale', num);
  fix('heat', v => op.tool === 'heat' && isHeat(v));
  fix('wet', v => v === 1 && op.tool === 'blend');
  if (op.tool === 'heat') fix('dt', d => nums(d) && d.length === op.pts.length / 2, new Array(op.pts.length / 2).fill(0));
  fix('tip', t => DB.tips.includes(t) && t !== 'line' && DB.tipped.includes(op.tool));
  if (op.tip) {
    fix('rad', r => num(r) && r > 0);
    fix('turn', num, DB.shape.turn[op.tip]);
    if (DB.flat.includes(op.tip)) fix('rim', num, FEEL.defaults[op.tool].rim);
  }
  fix('strands', s => nums(s) && s.length % 8 === 0);               /* woven again from its line */
  return mended;
}

/* the kept piece with everything that cannot be drawn left out, how many lines that was, and how many were
   mended. gone: the whole list of lines could not be read */
export function sound(kept) {
  const piece = Object.assign({}, kept);
  let left = 0, mended = 0;
  const gone = !Array.isArray(kept.ops);
  delete piece.rev;
  const sift = list => (Array.isArray(list) ? list : []).filter(op => {
    const was = soundOp(op);
    if (was === null) left++;
    else if (was) mended++;
    return was !== null;
  });
  piece.ops = sift(kept.ops);
  piece.redo = sift(kept.redo);
  piece.layers = (Array.isArray(kept.layers) ? kept.layers : []).filter(soundLayer);
  /* a line whose layer is gone from the list, and was never removed by him, gets its layer back */
  const known = new Set(piece.layers.map(L => L.id));
  for (const op of [...piece.ops, ...piece.redo]) if (op.k !== 'stroke') known.add(op.layer.id);
  for (const op of piece.ops) {
    if (op.k !== 'stroke' || known.has(op.layer)) continue;
    known.add(op.layer);
    piece.layers.push({ id: op.layer, name: 'layer ' + op.layer, sketch: false, visible: true });
  }
  if (!piece.layers.length) piece.layers = [{ id: 1, name: 'layer 1', sketch: false, visible: true }];
  piece.nextId = Math.max(num(kept.nextId) ? kept.nextId : 1, ...[...known].map(id => id + 1), 2);
  if (!hex(piece.color)) piece.color = '#d12d69';
  if (!PENS.includes(piece.tool)) piece.tool = 'glow';
  if (!DB.backgrounds.some(b => b.id === piece.bg)) piece.bg = 'black';
  piece.tools = soundTools(kept.tools);
  return { piece, left, mended, gone };
}

/* every pen with its strings; one that is no number goes back to where the pen starts */
function soundTools(kept) {
  const out = {};
  for (const t of PENS) {
    const d = FEEL.defaults[t], own = Object.assign({}, d, kept && kept[t]);
    for (const k in d) if (num(d[k]) && !num(own[k])) own[k] = d[k];
    if (own.core && !hex(own.core)) delete own.core;
    if (own.of !== undefined && !(t === 'heat' && isHeat(own.of))) delete own.of;
    if (own.guest && DB.guests[own.guest] !== t) delete own.guest;
    if (own.tip && !(DB.tipped.includes(t) && DB.tips.includes(own.tip))) delete own.tip;
    out[t] = own;
  }
  return out;
}
