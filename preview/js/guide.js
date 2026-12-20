/* The guide (α0.3): a card per room, one line saying what the room is for, numbered steps you can tap to see that
   control lit, and a tour that walks the real controls one by one. Built after the Prism Directive's guide, in the
   chamber's own language: membranes, and the one light. Once a room is toured, its card turns into an index.

   Contents
   1. The rooms: what each step says and which control it lights
   2. The cards in the book
   3. The live examples: a neon drawing itself, the shadow tool and the eraser side by side
   4. The tour: the dark closes in, one control stays lit, a small card says what it does
*/

import { DB } from './db.js';

/* ---------- 1. the rooms ---------- */
/* Each step: a short title, one plain sentence, and the control it lights (a CSS selector).
   `open` says what the chamber needs open before the room can be toured. */
export const ROOMS = [
  {
    id: 'chamber', title: 'the chamber', example: 'neon',
    lede: 'One light in the dark, the Core: everything you touch is lit by it.',
    steps: [
      { title: 'the Core', sel: '[data-hit="core"]', text: 'Your one light, in the colour your pen holds. Tap it for your colours.' },
      { title: 'light pens', sel: '[data-hit="tool-glow"]', text: 'On the left, the pens that lay light: the pencil (flat colour) and the glow pen (neon).' },
      { title: 'dark tools', sel: '[data-hit="tool-shadow"]', text: 'On the right, the mesh (a web of dark), the shadow tool (solid dark) and the eraser (takes everything away).' },
      { title: 'undo and redo', sel: '[data-hit="undo"]', text: 'Bottom left: take the last line back, or bring it again.' },
      { title: 'the basin\'s edge', sel: '[data-edge]', text: 'Under this curve your touch reaches the lamps; above it, you draw.' },
      { title: 'the view seam', sel: '[data-hit="brightness"]', text: 'Slide it to dim your screen for drawing in the dark. The saved picture stays as it is.' },
      { title: 'the half moon', sel: '[data-hit="tone"]', text: 'Makes the menus darker (deep) or a little lighter (dusk).' }
    ]
  },
  {
    id: 'strings', title: 'a pen\'s strings', open: 'strings',
    lede: 'Hold a pen and its settings rise out of it as strings.',
    steps: [
      { title: 'size', sel: '[data-hit="string-size"]', text: 'Slide up for a wider line. At the bottom it is one hair thin.' },
      { title: 'softness', sel: '[data-hit="string-softness"]', text: 'Low is a focused light with a sharp edge; high is a light that shines out wider.' },
      { title: 'opacity', sel: '[data-hit="string-opacity"]', text: 'How see-through the line is (opacity). Low on the pencil makes a highlighter.' },
      { title: 'taper', sel: '[data-hit="string-taper"]', text: 'Lift while still moving and the end of the line thins out, like a flick. At zero it never does.' },
      { title: 'the dab', sel: '[data-tour="dab"]', text: 'The dot beside the strings is exactly what the pen lays right now.' }
    ]
  },
  {
    id: 'colours', title: 'the colours', open: 'colours',
    lede: 'Tap the Core and your colours fan out of it.',
    steps: [
      { title: 'your colours', sel: '[data-hit="own-0"]', text: 'The inner arc: your prism, Nate-RGB and your deep cosmic teal.' },
      { title: 'Instagram\'s nine', sel: '[data-hit="ig-0"]', text: 'The outer arc: the nine colours of Instagram\'s pen.' },
      { title: 'a colour\'s ramp', sel: '[data-hit="own-7"]', text: 'Hold any colour and its ramp slides out, from black through the colour to white.' },
      { title: 'the scoop', sel: '[data-hit="scoop"]', text: 'Tap the drop, then touch your picture: it picks up the colour under your finger.' }
    ]
  },
  {
    id: 'layers', title: 'layers', open: 'layers', example: 'dark',
    lede: 'Each part of a piece on its own sheet (a layer), so its glow stays its own.',
    steps: [
      { title: 'the layers lamp', sel: '[data-hit="layers"]', text: 'Bottom right: opens your layers. The number beside it is how many you have.' },
      { title: 'a layer', sel: '#panel .row.on', text: 'Tap a row to draw on it. Hold it to remove it; undo brings it back.' },
      { title: 'the eye', sel: '#panel .row.on .eye', text: 'Hides or shows that layer.' },
      { title: 'new layer', sel: '[data-hit="new-layer"]', text: 'Adds a sheet on top.' },
      { title: 'the sketch layer', sel: '[data-hit="new-sketch"]', text: 'A sheet for a rough sketch: you see it while you draw, it never goes into the piece.' },
      { title: 'background', sel: '[data-tour="background"]', text: 'Black, your teal\'s dark step, or none. Switch to teal to see the shadow tool and the eraser apart.' }
    ]
  },
  {
    id: 'save', title: 'save', open: 'save',
    lede: 'The piece keeps itself on the phone; save makes the picture for your photos.',
    steps: [
      { title: 'what', sel: '[data-tour="what"]', text: 'The whole piece, only the layer you are on, or only the sketch.' },
      { title: 'background', sel: '[data-tour="background"]', text: 'As drawn, see-through, on black, or one flat key colour a video editor can cut out (a green screen).' },
      { title: 'save to photos', sel: '[data-hit="save-go"]', text: 'Opens the phone\'s share sheet. If it does not, the picture opens: press and hold it to save.' }
    ]
  },
  {
    id: 'pen', title: 'pen mode', pen: true,
    lede: 'For drawing with a pen: your resting hand never draws.',
    steps: [
      { title: 'the switch', sel: '[data-hit="pen"]', text: 'Bottom right: a fingertip is finger mode, a nib is pen mode. The phone cannot tell them apart, so you pick.' },
      { title: 'your hand', sel: '[data-hit="tool-glow"]', text: 'In pen mode a palm on the glass does nothing, so you can rest your hand and still tap a pen.' },
      { title: 'steady', sel: '[data-hit="string-steady"]', open: 'strings', text: 'Hold a pen for one more string: steady calms the small waves a slow slanted line picks up. Zero is the raw line.' }
    ]
  }
];

/* ---------- 2. the cards in the book ---------- */
function h(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

export class Guide {
  constructor(ui) {
    this.ui = ui;
    this.opened = null;          /* the room whose card is open in the book */
    this.tour = null;
  }

  toured() { return this.ui.opts.getSetting('toured', {}) || {}; }
  markToured(id, done) {
    const t = Object.assign({}, this.toured());
    if (done) t[id] = true; else delete t[id];
    this.ui.opts.setSetting('toured', t);
  }

  /* the book: a card per room, then the feedback box and the build page */
  panel(P) {
    const done = this.toured();
    h('div', 'head gtitle', P, 'the guide');
    for (const R of ROOMS) this.card(P, R, !!done[R.id]);
    const more = h('div', 'pages', P);
    for (const [id, title] of [['feedback', 'feedback'], ['build', 'the build']]) {
      const b = h('button', 'chip', more, title);
      b.addEventListener('click', () => { this.ui.page = id; this.ui.render(); });
    }
  }

  card(P, R, done) {
    const open = this.opened === R.id;
    const c = h('div', 'mem room' + (open ? ' open' : ''), P);
    c.dataset.room = R.id;
    const head = h('button', 'room-head', c);
    head.dataset.hit = 'room-' + R.id;
    h('span', 'room-name', head, R.title);
    h('span', 'room-tag', head, done ? 'index · what is here' : 'guide · new room');
    head.addEventListener('click', () => { this.opened = open ? null : R.id; this.ui.render(); });
    if (!open) return;
    h('p', 'lede', c, R.lede);
    const ol = h('ol', 'steps', c);
    R.steps.forEach((s, i) => {
      const b = h('button', null, h('li', null, ol));
      h('b', null, b, String(i + 1));
      h('span', null, b, s.title);
      b.dataset.hit = `step-${R.id}-${i}`;
      b.addEventListener('click', () => this.start(R, i, true));
    });
    if (R.example) example(c, R.example, this.ui);
    const foot = h('div', 'room-foot', c);
    const go = h('button', 'lit', foot, done ? 'replay the tour' : 'take the tour');
    go.dataset.hit = 'tour-' + R.id;
    go.addEventListener('click', () => this.start(R, 0, false));
    if (!done) {
      const skip = h('button', null, foot, 'skip · make it an index');
      skip.addEventListener('click', () => { this.markToured(R.id, true); this.ui.render(); });
    }
  }

  /* ---------- 4. the tour ---------- */
  /* one: true lights a single step (a step tapped in the card); otherwise the room is walked from step i */
  start(R, i, one) {
    this.tour = { R, i, one, wasPen: this.ui.pen };
    if (R.pen && !this.ui.pen) { this.ui.pen = true; }
    this.ui.mode = 'rest';
    this.show();
  }

  /* opens what the step needs (the strings, the colours, a menu), then lights its control */
  prepare(s) {
    const ui = this.ui, R = this.tour.R, need = s.open || R.open || 'rest';
    if (need === 'strings') { if (!DB.strings[ui.app.piece.tool].includes('softness')) ui.app.piece.tool = 'glow'; }
    if (need === 'layers' && !document.querySelector('[data-hit="new-sketch"]') && s.sel.includes('new-sketch')) return null;
    ui.mode = need;
    ui.render();
    const t = document.querySelector(s.sel);
    return t && t.getBoundingClientRect().width ? t : null;
  }

  show() {
    const T = this.tour, s = T.R.steps[T.i];
    const target = this.prepare(s);
    if (!target) { if (T.one) { this.end(false); return; } this.step(+1); return; }
    if (!this.el) this.build();
    const n = T.one ? 1 : T.R.steps.length;
    this.tc.querySelector('.tc-step').textContent = T.one ? T.R.title : `${T.i + 1} of ${n}`;
    this.tc.querySelector('.tc-title').textContent = s.title;
    this.tc.querySelector('.tc-text').textContent = s.text;
    this.back.style.display = !T.one && T.i > 0 ? '' : 'none';
    this.next.textContent = T.one ? 'got it' : T.i === n - 1 ? 'done' : 'next';
    this.endB.style.display = T.one ? 'none' : '';
    this.place(target);
  }

  build() {
    this.el = h('div', null, document.body);
    this.el.id = 'tour';
    this.spot = h('div', 'tour-spot', this.el);
    this.tc = h('div', 'tour-card mem', this.el);
    h('div', 'tc-step', this.tc); h('div', 'tc-title', this.tc); h('p', 'tc-text', this.tc);
    const btns = h('div', 'tc-btns', this.tc);
    this.back = h('button', null, btns, 'back');
    this.next = h('button', 'lit', btns, 'next');
    this.endB = h('button', 'end', btns, 'end');
    this.back.dataset.hit = 'tour-back'; this.next.dataset.hit = 'tour-next'; this.endB.dataset.hit = 'tour-end';
    this.back.addEventListener('click', () => this.step(-1));
    this.next.addEventListener('click', () => (this.tour.one || this.tour.i === this.tour.R.steps.length - 1 ? this.end(!this.tour.one) : this.step(+1)));
    this.endB.addEventListener('click', () => this.end(false));
    ['pointerdown', 'touchstart'].forEach(t => this.el.addEventListener(t, e => e.stopPropagation(), { passive: true }));
  }

  step(d) {
    const T = this.tour, n = T.R.steps.length;
    let i = T.i + d;
    while (i >= 0 && i < n) {
      T.i = i;
      if (this.prepare(T.R.steps[i])) { this.show(); return; }
      i += d;
    }
    if (d > 0) this.end(true);
  }

  /* the dark closes round the control, its outline lit in the pen's colour; the card sits where it covers nothing */
  place(target) {
    const r = target.getBoundingClientRect(), pad = 6, vw = innerWidth, vh = innerHeight;
    const sp = this.spot.style;
    sp.left = (r.left - pad) + 'px'; sp.top = (r.top - pad) + 'px';
    sp.width = (r.width + pad * 2) + 'px'; sp.height = (r.height + pad * 2) + 'px';
    sp.borderRadius = Math.min(r.width, r.height) < 60 ? '50%' : '12px';
    const cs = this.tc.style, cw = Math.min(300, vw - 32);
    cs.width = cw + 'px';
    const ch = this.tc.offsetHeight || 150;
    const below = r.bottom + 18, above = r.top - 18 - ch;
    const top = r.top + r.height / 2 > vh * 0.5 ? Math.max(this.ui.vt + 70, above) : Math.min(below, vh - ch - 16);
    cs.top = top + 'px';
    cs.left = Math.max(16, Math.min(vw - cw - 16, r.left + r.width / 2 - cw / 2)) + 'px';
  }

  end(done) {
    const T = this.tour, ui = this.ui;
    if (!T) return;
    if (done) this.markToured(T.R.id, true);
    if (T.R.pen && !T.wasPen) ui.pen = false;
    if (this.el) { this.el.remove(); this.el = null; }
    this.tour = null;
    this.opened = T.R.id;
    ui.page = null;
    ui.setMode(T.one ? 'rest' : 'guide');
  }
}

/* ---------- 3. the live examples ---------- */
/* Drawn in the pen's colour, never white (the tube is the colour pushed toward white and held under it, as in the chrome).
   They play once when the card opens; a tap plays them again. Reduced motion: they are simply there. */
function example(card, kind, ui) {
  const box = h('div', 'example', card);
  if (kind === 'neon') neonExample(box, ui);
  else darkExample(box, ui);
}

const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
}

function neonExample(box, ui) {
  const pen = getComputedStyle(document.documentElement).getPropertyValue('--pen').trim() || DB.lamp.catch;
  const tube = getComputedStyle(document.documentElement).getPropertyValue('--pen-text').trim() || DB.lamp.catch;
  const svg = s('svg', { viewBox: '0 0 260 70', class: 'ex-neon', 'aria-label': 'a glow pen line drawing itself' }, box);
  const f = s('filter', { id: 'exBlur', x: '-20%', y: '-50%', width: '140%', height: '200%' }, s('defs', {}, svg));
  s('feGaussianBlur', { stdDeviation: 5 }, f);
  const d = 'M14 50 C60 10 96 64 140 34 S214 16 246 30';
  const layers = [[pen, 12, 0.22, true], [pen, 5, 0.9, true], [pen, 4, 1, false], [tube, 2, 1, false]];
  for (const [c, w, o, blur] of layers) {
    const p = s('path', { d, stroke: c, 'stroke-width': w, 'stroke-opacity': o, fill: 'none', 'stroke-linecap': 'round', class: 'ex-draw' }, svg);
    if (blur) p.setAttribute('filter', 'url(#exBlur)');
  }
  h('p', 'ex-cap', box, 'The glow pen: a bright tube, its colour held in a thin edge, a glow that fades into black.');
  box.addEventListener('click', () => { svg.classList.remove('play'); void svg.getBoundingClientRect(); svg.classList.add('play'); });
  requestAnimationFrame(() => svg.classList.add('play'));
  return ui;
}

/* the shadow tool lays dark over the ground; the eraser takes back to the ground. On black they look the same. */
function darkExample(box, ui) {
  const pen = getComputedStyle(document.documentElement).getPropertyValue('--pen').trim() || DB.lamp.catch;
  let ground = 'teal';
  const row = h('div', 'ex-dark', box);
  const draw = () => {
    row.innerHTML = '';
    const g = DB.backgrounds.find(b => b.id === ground).c;
    for (const [name, erase] of [['shadow tool', false], ['eraser', true]]) {
      const cell = h('div', 'ex-cell', row);
      const svg = s('svg', { viewBox: '0 0 110 64' }, cell);
      s('rect', { x: 0, y: 0, width: 110, height: 64, rx: 8, fill: g }, svg);
      s('path', { d: 'M10 44 L100 18', stroke: pen, 'stroke-width': 6, 'stroke-linecap': 'round' }, svg);
      s('path', { d: 'M52 0 L66 64', stroke: erase ? g : '#000000', 'stroke-width': 22 }, svg);
      h('span', null, cell, name);
    }
  };
  draw();
  const sw = h('div', 'ex-ground', box);
  for (const id of ['black', 'teal']) {
    const b = h('button', 'opt' + (id === ground ? ' on' : ''), sw);
    h('i', null, b); h('span', null, b, 'on ' + id);
    b.dataset.hit = 'ex-' + id;
    b.addEventListener('click', () => { ground = id; sw.querySelectorAll('.opt').forEach(o => o.classList.toggle('on', o === b)); draw(); });
  }
  h('p', 'ex-cap', box, 'On black they look the same. On the teal: the shadow lays dark, the eraser takes back to the ground.');
  return ui;
}
