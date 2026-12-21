/* The link (α0.4): the phone as a drawing tablet, the PC as the big screen.
   No video: every line is points plus its seed, so the phone sends points and the PC redraws them with the same engine.
   The phone always holds the whole piece and stays the source of truth; the PC is a window onto it.

   Contents
   1. loading what the link needs, only when it is used (PeerJS)
   2. the wire: a data channel with no relay, big messages in parts
   3. the phone's side: live lines at once, everything else as the state of the piece
   4. the PC's side: the same piece, redrawn by the same engine
   5. the clock: round trips, the gap between the two clocks, touch → light */

import { DB, VERSION } from './db.js';

/* ---------- 1. loading ---------- */

const loading = {};

/* a library the link needs, loaded the first time the link is used, so the app without the link opens exactly as before */
export function loadScript(src) {
  if (!loading[src]) {
    loading[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('could not load ' + src));
      document.head.appendChild(s);
    });
  }
  return loading[src];
}

/* the helper and the whole connection config: no relay can come in */
function peerOptions() {
  return { ...DB.link.helper, config: { iceServers: DB.link.ice }, debug: 1 };
}

/* the helper's own test address for Claude's test browser: ?helper=127.0.0.1:9000 */
function helperOverride() {
  const v = new URLSearchParams(location.search).get('helper');
  if (!v) return;
  const [host, port] = v.split(':');
  DB.link.helper = { host, port: Number(port || 9000), secure: false, path: '/' };
}
helperOverride();

/* one clock on each device: milliseconds since 1970, to the fraction */
const now = () => performance.timeOrigin + performance.now();

/* ---------- 2. the wire ---------- */

const encoder = new TextEncoder();

/* the bytes a text takes on the wire */
function bytesOf(text) {
  return encoder.encode(text).length;
}

/* a data channel that sends any message whole: big ones go over in parts and are put back together on the other side */
class Wire {
  constructor(conn, onMessage) {
    this.conn = conn;
    this.onMessage = onMessage;
    this.parts = new Map();
    this.n = 0;
    conn.on('data', d => this.receive(d));
  }

  get open() {
    return !!(this.conn && this.conn.open);
  }

  /* PeerJS drops, without a word, any JSON message of 16300 bytes or more (its chunkedMTU), so the limit is counted in the
     bytes the message really takes once packed: escaped quotes and letters like α count more than one (α0.4, found on his
     phone: a big piece went in parts that came out too big and never arrived) */
  send(msg) {
    if (!this.open) return false;
    const text = JSON.stringify(msg);
    if (bytesOf(text) <= DB.link.chunk) {
      this.conn.send(msg);
      return true;
    }
    const id = ++this.n, parts = [];
    for (let at = 0; at < text.length;) {
      let len = Math.min(DB.link.slice, text.length - at);
      while (len > 64 && bytesOf(JSON.stringify({ k: 'part', id, i: 0, n: 0, s: text.slice(at, at + len) })) > DB.link.chunk) len >>= 1;
      parts.push(text.slice(at, at + len));
      at += len;
    }
    parts.forEach((s, i) => this.conn.send({ k: 'part', id, i, n: parts.length, s }));
    return true;
  }

  receive(d) {
    if (!d || d.k !== 'part') {
      this.onMessage(d);
      return;
    }
    const got = this.parts.get(d.id) || [];
    got[d.i] = d.s;
    this.parts.set(d.id, got);
    if (got.filter(x => x !== undefined).length < d.n) return;
    this.parts.delete(d.id);
    this.onMessage(JSON.parse(got.join('')));
  }
}

/* resolves when the link opens, or with the reason it did not */
function waitOpen(peer, conn) {
  return new Promise(res => {
    let done = false;
    const end = v => {
      if (done) return;
      done = true;
      clearTimeout(t);
      clearInterval(watch);
      res(v);
    };
    const t = setTimeout(() => end('the PC did not answer in time'), DB.link.connectMs);
    const watch = setInterval(() => {
      const pc = conn.peerConnection;
      if (pc && pc.iceConnectionState === 'failed') end('the direct path could not form');
    }, 200);
    conn.on('open', () => end(null));
    conn.on('error', e => end(e.type || e.message));
    peer.on('error', e => end(e.type === 'peer-unavailable' ? 'no PC is showing that code' : e.type || e.message));
  });
}

/* the plain layer list, as it travels */
const meta = L => ({ id: L.id, name: L.name, sketch: L.sketch, visible: L.visible, locked: !!L.locked });

/* asks the iPhone for its motion, to know how it is held; must be called straight from a tap */
export function askMotion() {
  const D = window.DeviceMotionEvent;
  if (D && typeof D.requestPermission === 'function') return D.requestPermission().catch(() => 'denied');
  return Promise.resolve('granted');
}

/* how the phone is held, from gravity: 0 upright, -90 turned to the left, 90 to the right, 180 upside down.
   It changes only when the phone is well inside a new quarter (within 30 degrees of it), and never while it lies flat */
export function turnOf(x, y, was) {
  if (Math.hypot(x, y) < 4) return was;
  const a = (Math.atan2(x, -y) * 180) / Math.PI;
  let q = Math.round(a / 90) * 90;
  if (q === -180) q = 180;
  const off = Math.abs(((a - q + 540) % 360) - 180);
  return off <= 30 ? q : was;
}

/* ---------- 3. the phone's side ---------- */

/* state: off | linking | linked | lost (dropped, trying again) | failed */
export class PhoneLink {
  constructor(app, opts) {
    this.app = app;
    this.opts = opts;
    this.state = 'off';
    this.why = '';
    this.sent = [];
    this.seq = 0;
    this.view = opts.getSetting('linkView', 'mirror');
    this.turn = 0;
    this.rtt = null;
    this.offset = 0;
    this.best = [];
    this.pts = [];
  }

  /* he scanned the PC's code: find it and link, directly */
  async start(target) {
    this.drop();
    const gen = ++this.gen;
    this.target = target;
    this.everLinked = false;
    this.tries = 0;
    this.set('linking', '');
    try {
      await loadScript('js/vendor/peerjs.min.js');
      const peer = await this.openPeer();
      if (gen !== this.gen) {
        peer.destroy();
        return;
      }
      this.peer = peer;
    } catch (e) {
      if (gen === this.gen) this.set('failed', 'the handshake helper did not answer');
      return;
    }
    this.connect();
  }

  /* lets go of the peer and every timer; a newer start or a stop makes any try still in flight give up (the generation) */
  drop() {
    this.gen = (this.gen || 0) + 1;
    clearTimeout(this.retryT);
    clearTimeout(this.pingT);
    try {
      if (this.peer) this.peer.destroy();
    } catch (e) {
      /* already gone */
    }
    this.peer = null;
    this.wire = null;
  }

  openPeer() {
    return new Promise((res, rej) => {
      const peer = new window.Peer(peerOptions());
      const t = setTimeout(() => rej(new Error('helper')), DB.link.connectMs);
      peer.on('open', () => {
        clearTimeout(t);
        res(peer);
      });
      peer.on('error', e => {
        clearTimeout(t);
        rej(e);
      });
    });
  }

  /* one try to link; a link that drops tries again by itself, and nothing is lost: the phone holds the whole piece */
  async connect() {
    const gen = this.gen;
    if (this.state === 'off') return;
    let conn, why;
    try {
      if (!this.peer || this.peer.destroyed) this.peer = await this.openPeer();
      else if (this.peer.disconnected) this.peer.reconnect();
      conn = this.peer.connect(this.target, { reliable: true, serialization: 'json' });
      why = await waitOpen(this.peer, conn);
    } catch (e) {
      why = 'the handshake helper did not answer';
    }
    if (gen !== this.gen || this.state === 'off') {
      if (conn) conn.close();
      return;
    }
    if (why) {
      if (conn) conn.close();       /* a try that failed is closed, so it can never open later and take the PC's wire */
      this.retry(why);
      return;
    }
    this.tries = 0;
    this.wire = new Wire(conn, m => this.receive(m));
    conn.on('close', () => this.dropped(conn));
    this.set('linked', '');
    this.wire.send({ k: 'hello', v: VERSION });
    this.sendAll();
    this.sendView();
    this.ping();
  }

  /* a drop or a failed try: try again after a wait; a first try that never linked says why and stops */
  retry(why) {
    const everLinked = this.everLinked;
    if (!everLinked && (this.tries || 0) >= 1) {
      this.set('failed', why);
      return;
    }
    const waits = DB.link.retryMs;
    const wait = waits[Math.min(this.tries || 0, waits.length - 1)];
    this.tries = (this.tries || 0) + 1;
    this.set(everLinked ? 'lost' : 'linking', why);
    clearTimeout(this.retryT);
    this.retryT = setTimeout(() => this.connect(), wait);
  }

  dropped(conn) {
    if (this.state === 'off' || (this.wire && this.wire.conn !== conn)) return;
    this.wire = null;
    clearTimeout(this.pingT);
    this.retry('the link dropped');
  }

  set(state, why) {
    if (state === 'linked') this.everLinked = true;
    this.state = state;
    this.why = why;
    document.body.classList.toggle('pad', state !== 'off' && this.view === 'pad');
    if (this.app.ui) this.app.ui.render();
  }

  /* unlink: the PC keeps showing the last picture; the phone carries on alone */
  stop() {
    this.state = 'off';
    this.drop();
    this.everLinked = false;
    this.set('off', '');
  }

  get linked() {
    return this.state === 'linked' && !!this.wire && this.wire.open;
  }

  /* the whole piece, from the start: after linking and after every drop */
  sendAll() {
    this.sent = [];
    this.sync();
  }

  /* what changed since the PC last heard: the ops it keeps, the ops it adds, and the plain state of the piece */
  sync() {
    if (!this.linked) return;
    const ops = this.app.piece.ops, sent = this.sent;
    let keep = 0;
    while (keep < sent.length && keep < ops.length && sent[keep] === ops[keep]) keep++;
    const p = this.app.piece;
    const state = { layers: p.layers.map(meta), active: p.active, bg: p.bg, color: p.color, tool: p.tool, tools: p.tools };
    this.wire.send({ k: 'state', seq: ++this.seq, keep, add: ops.slice(keep), meta: state });
    this.sent = ops.slice();
  }

  /* the app changed something: send it once this moment's work is done (many changes in one go become one message) */
  changed() {
    if (this.soon || !this.linked) return;
    this.soon = true;
    queueMicrotask(() => {
      this.soon = false;
      this.sync();
    });
  }

  /* a line begins: its look and its seed go over at once, so the PC draws the very same line */
  liveStart(s, t) {
    if (!this.linked) return;
    const spec = { layer: s.layer, tool: s.tool, color: s.color, size: s.size, softness: s.softness, opacity: s.opacity };
    Object.assign(spec, { taper: s.taper, seed: s.seed, catch: s.catch });
    if (s.core) spec.core = s.core;
    if (s.scale) spec.scale = s.scale;
    this.wire.send({ k: 'live0', spec, x: s.pts[0], y: s.pts[1], t: performance.timeOrigin + t });
  }

  /* every point of the line, each with the moment the screen felt it; the points of one touch event travel together */
  livePoint(x, y, t) {
    if (!this.linked) return;
    this.pts.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round((performance.timeOrigin + t) * 10) / 10);
    if (this.ptsSoon) return;
    this.ptsSoon = true;
    queueMicrotask(() => {
      this.ptsSoon = false;
      if (this.pts.length) this.wire.send({ k: 'live', pts: this.pts });
      this.pts = [];
    });
  }

  /* a line taken back before it was laid (a resting hand in pen mode) is taken back on the PC too */
  liveCancel() {
    if (this.linked) this.wire.send({ k: 'liveX' });
  }

  /* what the phone shows (the drawing, or a pad) and how it is held */
  setView(v) {
    this.view = v;
    this.opts.setSetting('linkView', v);
    this.set(this.state, this.why);
    this.sendView();
  }

  /* how the phone is held follows to the PC, so a sideways grip for reach reads upright on the big screen */
  watchTurn() {
    if (this.watching) return;
    this.watching = true;
    window.addEventListener('devicemotion', e => {
      const g = e.accelerationIncludingGravity;
      if (!g || this.state === 'off') return;
      /* sideways with rotation unlocked, the screen itself says how the phone is held (ui.layout sends it); motion is only
         for rotation locked */
      if (this.app.ui && this.app.ui.land) return;
      const x = g.x || 0, y = g.y || 0;
      /* browsers disagree on gravity's sign; he holds the phone upright to scan the PC's code, so the first upright reading
         sets which way is up (the cold review, 20 Dec 2026) */
      if (!this.sign && Math.abs(y) > 6 && Math.abs(x) < 3) this.sign = y < 0 ? 1 : -1;
      if (!this.sign) return;
      this.setTurn(turnOf(this.sign * x, this.sign * y, this.turn));
    });
  }

  setTurn(turn) {
    if (turn === this.turn) return;
    this.turn = turn;
    this.sendView();
  }

  sendView() {
    if (this.linked) this.wire.send({ k: 'view', view: this.view, turn: this.turn });
  }

  receive(m) {
    if (m.k === 'pong') this.pong(m);
    else if (m.k === 'need') this.sendAll();
  }

  /* ---------- 5. the clock (the phone measures, the PC is told) ---------- */

  ping() {
    clearTimeout(this.pingT);
    if (!this.linked) return;
    this.wire.send({ k: 'ping', t0: now() });
    this.pingT = setTimeout(() => this.ping(), DB.link.pingMs);
  }

  /* the quickest of the latest round trips sets the gap between the two clocks */
  pong(m) {
    const t1 = now(), rtt = t1 - m.t0;
    this.best.push({ rtt, gap: m.tp - (m.t0 + t1) / 2 });
    if (this.best.length > 20) this.best.shift();
    const q = this.best.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.rtt = rtt;
    this.offset = q.gap;
    this.wire.send({ k: 'clock', offset: q.gap, rtt });
    if (this.app.ui && this.app.ui.mode === 'link') this.app.ui.linkReadout();
  }
}

/* ---------- 4. the PC's side ---------- */

/* the PC's own code, kept so a phone can find the same PC again */
function pcCode(fresh) {
  let code = fresh ? '' : localStorage.getItem('cl.pcCode') || '';
  if (!/^[a-z0-9]{6}$/.test(code)) {
    const abc = DB.link.letters;
    code = '';
    for (let i = 0; i < DB.link.codeLen; i++) code += abc[Math.floor(Math.random() * abc.length)];
    try {
      localStorage.setItem('cl.pcCode', code);
    } catch (e) {
      /* private mode: a new code each time */
    }
  }
  return code;
}

/* state: waiting (showing the code) | linked | lost */
export class PCLink {
  constructor(app, view) {
    this.app = app;
    this.view = view;
    this.state = 'starting';
    this.offset = 0;
    this.rtt = null;
    this.lit = [];
    this.waiting = [];
    this.seq = 0;
  }

  async start(fresh) {
    this.code = pcCode(fresh);
    this.id = DB.link.prefix + this.code;
    try {
      await loadScript('js/vendor/peerjs.min.js');
    } catch (e) {
      this.set('starting');
      setTimeout(() => this.start(), 3000);
      return;
    }
    const peer = new window.Peer(this.id, peerOptions());
    this.peer = peer;
    peer.on('open', () => this.set('waiting'));
    peer.on('connection', c => this.take(c));
    peer.on('disconnected', () => {
      setTimeout(() => {
        if (!peer.destroyed && peer.disconnected) peer.reconnect();
      }, 1000);
    });
    /* a name already taken gets a new code; any other error that ends the peer starts it again after a breath */
    peer.on('error', e => {
      if (e.type === 'unavailable-id') {
        peer.destroy();
        this.start(true);
      } else if (peer.destroyed || ['server-error', 'socket-error', 'socket-closed', 'network', 'browser-incompatible'].includes(e.type)) {
        peer.destroy();
        this.set('starting');
        setTimeout(() => this.start(), 2000);
      }
    });
  }

  /* the address the phone's scanner reads: this app, with the PC's name */
  url() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = 'link=' + this.id;
    return u.toString();
  }

  /* a phone arrived: it replaces any phone before it */
  take(conn) {
    this.newest = conn;
    conn.on('open', () => {
      if (conn !== this.newest) {
        conn.close();
        return;
      }
      if (this.wire && this.wire.conn !== conn) this.wire.conn.close();
      this.wire = new Wire(conn, m => this.receive(m));
      this.seq = 0;
      this.set('linked');
    });
    conn.on('close', () => {
      if (this.wire && this.wire.conn === conn) this.set('lost');
    });
  }

  set(state) {
    this.state = state;
    if (state === 'lost' && this.app.live) this.app.cancelStroke();   /* a half line from before a drop never lingers */
    this.view.status();
  }

  receive(m) {
    const app = this.app;
    if (m.k === 'ping') this.wire.send({ k: 'pong', t0: m.t0, tp: now() });
    else if (m.k === 'clock') this.clock(m);
    else if (m.k === 'state') this.apply(m);
    else if (m.k === 'live0') this.liveStart(m);
    else if (m.k === 'live') this.livePoints(m.pts);
    else if (m.k === 'liveX') app.cancelStroke();
    else if (m.k === 'view') this.view.setView(m.view, m.turn);
  }

  clock(m) {
    this.offset = m.offset;
    this.rtt = m.rtt;
    this.view.status();
  }

  /* the state of the piece: keep what the PC already has, add what is new, and redraw only the layers that changed */
  apply(m) {
    if (m.seq !== this.seq + 1 && m.keep > 0) {
      this.wire.send({ k: 'need' });
      return;
    }
    this.seq = m.seq;
    const app = this.app, p = app.piece, removed = p.ops.slice(m.keep);
    p.ops = p.ops.slice(0, m.keep).concat(m.add);
    const touched = this.layers(m.meta.layers);
    Object.assign(p, { active: m.meta.active, bg: m.meta.bg, color: m.meta.color, tool: m.meta.tool, tools: m.meta.tools });
    for (const op of removed) if (op.k === 'stroke') touched.add(op.layer);
    const live = app.live;
    for (const op of m.add) {
      if (op.k !== 'stroke' || touched.has(op.layer)) continue;
      app.paintOp(op);
    }
    for (const id of touched) {
      const L = app.layer(id);
      if (L) app.rebuild(L);
    }
    if (live && (m.keep === 0 || m.add.some(op => op.k === 'stroke' && op.seed === live.seed))) app.live = null;
    app.changed(false);
    this.view.status();
  }

  /* the layer list as the phone has it: new layers get their own room, layers that went are freed */
  layers(list) {
    const app = this.app, p = app.piece, before = new Map(p.layers.map(L => [L.id, L])), touched = new Set();
    const next = list.map(M => Object.assign(before.get(M.id) || {}, M));
    for (const L of p.layers) if (!next.includes(L)) app.r.free(L.t);
    for (const L of next) {
      if (L.t) continue;
      app.allocate(L);
      touched.add(L.id);
    }
    p.layers = next;
    return touched;
  }

  /* a line begins on the phone: the PC begins the very same line */
  liveStart(m) {
    const app = this.app;
    if (app.live) app.cancelStroke();
    if (!app.layer(m.spec.layer)) return;
    app.beginLive(m.spec, m.x, m.y, 0);
    this.waiting.push(m.t);
    app.request();
  }

  livePoints(pts) {
    const app = this.app;
    if (!app.live) return;
    for (let i = 0; i < pts.length; i += 3) {
      app.addPoint(pts[i], pts[i + 1], 0);
      this.waiting.push(pts[i + 2]);
    }
    app.request();
  }

  /* after each frame the PC drew: how long each new point took from his touch to the light on this screen */
  painted() {
    if (!this.waiting.length) return;
    const t = now();
    for (const tp of this.waiting) this.lit.push(t - (tp + this.offset));
    this.waiting = [];
    if (this.lit.length > 300) this.lit.splice(0, this.lit.length - 300);
    if (!this.statusT) {
      this.statusT = setTimeout(() => {
        this.statusT = 0;
        this.view.status();
      }, 250);
    }
  }

  /* touch → light: the median of the latest points */
  touchToLight() {
    if (!this.lit.length) return null;
    const s = [...this.lit].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  }
}
