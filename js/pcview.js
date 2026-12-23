/* The big screen (α0.4): the PC's own layout, wearing the chamber's REAL LUX (DESIGN.md rules 15 and 17).
   A fixed 1920 x 1080 stage scaled to the window (statute Art. 8). The story frame in the middle, pure black behind the
   drawing; depth only outside it. Left: the link (the code to scan, then how the link is doing). Right: the pen in his hand.

   Contents
   1. building the stage
   2. where the frame sits, upright or turned with the phone
   3. the link side: the code, then the link's state and its numbers
   4. the pen side: the Core, the pen's name, its strings */

import { DB, VERSION } from './db.js';
import { PCLink, loadScript } from './link.js';
import { tipOf } from './shapes.js';
import { lampOf, mix, penName } from './ui.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const W = DB.story.w, H = DB.story.h;

/* a tag with a class, inside a parent */
function div(cls, parent, text) {
  const e = document.createElement('div');
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
}

/* the pen's light as the chamber shows it: black pens show the catch colour */
function penLamp(c) {
  return c === '#000000' ? DB.lamp.catch : lampOf(c);
}

/* ---------- 1. building the stage ---------- */

export class PCView {
  constructor(app) {
    this.app = app;
    this.turn = 0;
    this.phoneView = 'mirror';
    /* the floor and the ceiling span the whole window, so the stage never shows its own edges */
    div('pc-floor', document.body);
    div('pc-ceil', document.body);
    const st = div('pc-stage', document.body);
    this.stage = st;
    this.canvas = document.getElementById('art');
    st.appendChild(this.canvas);
    this.ticks = div('pc-ticks', st);
    for (const k of ['tl', 'tr', 'bl', 'br']) div('tick ' + k, this.ticks);
    this.left = div('pc-side pc-left mem', st);
    this.right = div('pc-side pc-right', st);
    this.buildLeft();
    this.buildRight();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.place();
    this.link = new PCLink(app, this);
    app.pcLink = this.link;
    this.link.start();
  }

  /* the stage scaled to the window, centred */
  fit() {
    const S = DB.pc.stage, k = Math.min(window.innerWidth / S.w, window.innerHeight / S.h);
    this.k = k;
    const x = (window.innerWidth - S.w * k) / 2, y = (window.innerHeight - S.h * k) / 2;
    this.stage.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  }

  /* ---------- 2. where the frame sits ---------- */

  /* upright, the frame stands at full height; turned, it lies across the middle between the two sides */
  place() {
    const S = DB.pc.stage, sideways = Math.abs(this.turn) === 90;
    const h = sideways ? DB.pc.wide : DB.pc.frame, w = (h * W) / H;
    const box = { left: (S.w - w) / 2, top: (S.h - h) / 2, width: w, height: h };
    for (const el of [this.canvas, this.ticks]) {
      Object.assign(el.style, { left: box.left + 'px', top: box.top + 'px', width: w + 'px', height: h + 'px' });
      el.style.transform = `rotate(${this.turn}deg)`;
    }
    this.frameBox = box;
  }

  /* the phone says how it is held, and whether it shows the drawing or a pad */
  setView(view, turn) {
    this.phoneView = view;
    if (turn !== this.turn) {
      this.turn = turn;
      this.place();
    }
    this.status();
  }

  /* ---------- 3. the link side ---------- */

  buildLeft() {
    const L = this.left;
    div('tag', L, 'the link');
    this.title = div('title', L, 'finding the handshake helper…');
    this.qr = document.createElement('canvas');
    this.qr.className = 'pc-qr';
    this.qr.width = this.qr.height = 480;
    L.appendChild(this.qr);
    this.code = div('pc-code', L);
    this.lines = div('pc-lines', L);
    this.lines.dataset.readout = '1';
  }

  /* the code to scan: dark squares on a lit teal plate (a camera needs dark on light; no white anywhere) */
  async drawCode(text) {
    try {
      await loadScript('js/vendor/qrcode.js');
    } catch (e) {
      setTimeout(() => this.status(), DB.link.nameMs);        /* never an empty square: it is asked for again (α0.4.5) */
      return;
    }
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const cv = this.qr, g = cv.getContext('2d'), n = qr.getModuleCount(), quiet = 4;
    const cell = Math.floor(cv.width / (n + quiet * 2)), off = Math.floor((cv.width - cell * n) / 2);
    g.fillStyle = '#b0d9dd';
    g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#03080a';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
    }
    this.drawn = text;
  }

  /* how the link is doing, in plain words, with its numbers */
  status() {
    const link = this.link, s = link.state;
    const waiting = s === 'waiting' || s === 'starting';
    this.left.classList.toggle('linked', s === 'linked');
    this.qr.hidden = !waiting;
    this.code.hidden = !waiting;
    if (waiting && link.id && this.drawn !== link.url()) this.drawCode(link.url());
    if (waiting) this.code.textContent = link.code ? link.code.slice(0, 3) + ' ' + link.code.slice(3) : '';
    this.title.textContent = {
      starting: 'finding the handshake helper…',
      waiting: 'Scan this with the app on your phone',
      linked: 'Linked to the phone',
      lost: 'The link dropped'
    }[s] || '';
    this.lines.innerHTML = '';
    for (const t of this.statusLines()) div('line', this.lines, t);
    this.pen();
  }

  statusLines() {
    const link = this.link, s = link.state;
    if (s === 'waiting') {
      const out = ['the link lamp, top of the screen, then scan', 'linked here before? one tap there, no scan'];
      if (this.app.piece.ops.length) out.push('the last picture stays until a phone links');
      return out;
    }
    if (s === 'lost') return ['the phone keeps the whole piece; it comes back when the link does'];
    if (s !== 'linked') return [];
    const ms = v => (v === null || v === undefined ? '–' : Math.round(v) + ' ms');
    const out = ['direct, device to device', 'round trip ' + ms(link.rtt), 'touch → light ' + ms(link.touchToLight())];
    const n = part => Math.max(0, Math.round(link.touchToLight(part)));
    if (link.touchToLight('phone') !== null) out.push(`of that: phone ${n('phone')} · way ${n('way')} · PC ${n('pc')}`);
    if (link.phoneNewer) out.push('the phone has a newer version: reload this page (Ctrl+Shift+R)');
    out.push(this.phoneView === 'pad' ? 'the phone is a pad' : 'the phone shows the drawing');
    return out;
  }

  /* ---------- 4. the pen side ---------- */

  buildRight() {
    const R = this.right;
    div('tag', R, 'in his hand');
    this.penSvg = document.createElementNS(SVGNS, 'svg');
    this.penSvg.setAttribute('viewBox', '0 0 300 240');
    this.penSvg.classList.add('pc-pen');
    R.appendChild(this.penSvg);
    this.penName = div('title', R);
    this.penLayer = div('line', R);
    div('pc-version', R, VERSION);
  }

  /* the Core in the pen's colour, and the pen's strings, each lit up to its value */
  pen() {
    const p = this.app.piece, c = p.color, lamp = penLamp(c), svg = this.penSvg;
    document.documentElement.style.setProperty('--pen', lamp);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const add = (tag, attrs) => {
      const e = document.createElementNS(SVGNS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      svg.appendChild(e);
      return e;
    };
    add('circle', { cx: 150, cy: 60, r: 38, fill: lamp, 'fill-opacity': 0.12 });
    add('circle', { cx: 150, cy: 60, r: 20, fill: lamp, 'fill-opacity': 0.35 });
    add('circle', { cx: 150, cy: 60, r: 11, fill: mix(lamp, '#ffffff', 0.45) });
    const tip = tipOf(p.tool, p.tools[p.tool] || {});
    const names = (DB.strings[p.tool] || []).filter(n => !tip || n !== 'taper'), vals = p.tools[p.tool] || {};
    names.forEach((n, i) => {
      const y = 130 + i * 26, v = Math.max(0, Math.min(1, vals[n] || 0));
      add('line', { x1: 40, y1: y, x2: 260, y2: y, stroke: DB.lamp.off, 'stroke-width': 1.5, 'stroke-linecap': 'round' });
      add('line', { x1: 40, y1: y, x2: 40 + 220 * v, y2: y, stroke: lamp, 'stroke-width': 1.5, 'stroke-linecap': 'round' });
      const t = add('text', { x: 40, y: y - 6, fill: DB.tones.deep.text, 'font-size': 14 });
      t.textContent = n;
    });
    this.penName.textContent = penName(p);
    const at = p.layers.findIndex(L => L.id === p.active) + 1;
    this.penLayer.textContent = `layer ${at} of ${p.layers.length}`;
  }
}
