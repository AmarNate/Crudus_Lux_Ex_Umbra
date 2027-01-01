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
      { title: 'the Core', sel: '[data-hit="core"]', text: 'Your one light, in the colour your pen holds. Tap it for your colours: that is what the word under it says.' },
      {
        title: 'light pens', sel: '[data-hit="tool-glow"]',
        text: 'On the left, the pens that lay light: the pencil (flat colour) and the glow pen (neon).'
      },
      { title: 'the blend brush', sel: '[data-hit="tool-blend"]', text: 'Like a finger in wet paint: go along the line where two colours meet and they turn into a gradient, or drag one colour into the other. Outer edges stay sharp. It works on the layer you are on; hold it for size, softness and strength.' },
      {
        title: 'dark tools', sel: '[data-hit="tool-shadow"]',
        text: 'On the right, the mesh (a web of dark), the shadow tool (solid dark) and the eraser (takes everything away).'
      },
      { title: 'undo and redo', sel: '[data-hit="undo"]', text: 'Bottom left: take the last line back, or bring it again.' },
      { title: 'the basin\'s edge', sel: '[data-edge]', text: 'Under this curve your touch reaches the lamps; above it, you draw.' },
      { title: 'the lever', sel: '[data-hit="lever"]', text: 'Pull this bar down and the whole basin slides away, so you can draw right to the bottom. The bar stays at the edge: pull it up to bring the basin back.' },
      { title: 'zoom', sel: '[data-tour="zoom"]', text: 'Pinch with two fingers to zoom in, drag with two to move. Zoomed in, a line keeps its size on screen, so it lands finer in the piece. Tap the zoom word at the top for the whole piece again.' },
      {
        title: 'the view seam', sel: '[data-hit="brightness"]',
        text: 'Slide it to dim your screen for drawing in the dark. The saved picture stays as it is.'
      },
      { title: 'the half moon', sel: '[data-hit="tone"]', text: 'Makes the menus darker (deep) or a little lighter (dusk).' }
    ]
  },
  {
    id: 'strings', title: 'a pen\'s strings', open: 'strings',
    lede: 'Hold a pen and its settings rise out of it as strings.',
    steps: [
      { title: 'size', sel: '[data-hit="string-size"]', text: 'Slide up for a wider line. At the bottom it is one hair thin.' },
      {
        title: 'softness', sel: '[data-hit="string-softness"]',
        text: 'Low is a focused light with a sharp edge; high is a light that shines out wider.'
      },
      {
        title: 'opacity', sel: '[data-hit="string-opacity"]',
        text: 'How see-through the line is (opacity). Low on the pencil makes a highlighter.'
      },
      {
        title: 'taper', sel: '[data-hit="string-taper"]',
        text: 'Lift while still moving and the end of the line thins out, like a flick. At zero it never does.'
      },
      {
        title: 'the tip', sel: '[data-hit="tip-ball"]',
        text: 'What the pen lays: a line, or a thing with light on it, a ball or a hexagon. Touch where it goes, drag out to size it, go round to turn its light, lift to lay it.'
      },
      {
        title: 'flat shapes', sel: '[data-hit="tip-disc"]',
        text: 'Flat light, for bokeh (lights out of focus): a disc, a ring, a hexagon, a cat\'s eye. They get a rim string: how much light gathers at the edge. With the glow pen they brighten where they cross.'
      },
      {
        title: 'heat', sel: '[data-hit="tip-heat"]',
        text: 'The heat pen: it lays warmth, and the warmth picks the colour, through the whole spectrum: blue, violet, red, orange, yellow, white. Slower is hotter, over it again is hotter, held still it climbs. Its colours have a wheel of their own: the spectrum, ember, or heat in any one colour.'
      },
      { title: 'the swash', sel: '[data-tour="dab"]', text: 'Laid by the pen itself, at its real size: exactly what you will get.' },
      {
        title: 'the core', sel: '[data-hit="core-colour"]',
        text: 'On the glow pen: the colour of its core. White is neon; black or any colour makes a light pen, like Instagram\'s.'
      }
    ]
  },
  {
    id: 'colours', title: 'the colours', open: 'colours',
    lede: 'Tap the light at the bottom and your colours fan out of it.',
    steps: [
      { title: 'the circle', sel: '[data-tour="wheel-circle"]', text: 'Every colour there is. Slide round it: red is at the very top. Your pen takes the colour as you slide.' },
      { title: 'pale to vivid', sel: '[data-hit="wheel-vivid"]', text: 'Slide up for the full colour, down to wash it out toward white.' },
      { title: 'dark to light', sel: '[data-hit="wheel-light"]', text: 'Slide down to sink it into black, up to bring it back.' },
      { title: 'the drop', sel: '[data-tour="wheel-drop"]', text: 'Your colour, just as the pencil lays it. Tap it, or tap your drawing, and draw.' },
      { title: 'your colours', sel: '[data-hit="own-0"]', text: 'The inner arc: your prism, Nate-RGB, red red and crimson, and your deep cosmic teal.' },
      { title: 'Instagram\'s nine', sel: '[data-hit="ig-0"]', text: 'The outer arc: the nine colours of Instagram\'s pen.' },
      {
        title: 'a colour\'s ramp', sel: '[data-hit="own-9"]',
        text: 'Hold any colour and its ramp slides out, from black through the colour to white.'
      },
      {
        title: 'the scoop', sel: '[data-hit="scoop"]',
        text: 'Tap the drop, then touch your picture: it picks up the colour under your finger.'
      }
    ]
  },
  {
    id: 'layers', title: 'layers', open: 'layers', example: 'dark',
    lede: 'Each part of a piece on its own sheet (a layer), so its glow stays its own.',
    steps: [
      {
        title: 'the layers lamp', sel: '[data-hit="layers"]',
        text: 'Bottom right: opens your layers. The number beside it is how many you have.'
      },
      { title: 'a layer', sel: '#panel .row.on', text: 'Tap a row to draw on it; it says drawing here. Hold it to remove it; undo brings it back.' },
      { title: 'the eye', sel: '#panel .row.on .eye', text: 'Hides or shows that layer.' },
      { title: 'the lock', sel: '#panel .row.on .lock', text: 'Keeps a layer in sight but out of reach: no line lands on it, and the mesh never catches its lines.' },
      { title: 'new layer', sel: '[data-hit="new-layer"]', text: 'Adds a sheet on top.' },
      {
        title: 'the sketch layer', sel: '[data-hit="new-sketch"], #panel .row.sketch',
        text: 'A sheet for a rough sketch: you see it while you draw, it never goes into the piece.'
      },
      {
        title: 'background', sel: '[data-tour="background"]',
        text: 'Black, your teal\'s dark step, or none. Switch to teal to see the shadow tool and the eraser apart.'
      }
    ]
  },
  {
    id: 'photo', title: 'a photo under it', open: 'photo',
    lede: 'Bring in a photo and draw over it; your light is still all that gets saved.',
    steps: [
      { title: 'the frame', sel: '[data-hit="photo"]', text: 'Top left, beside the book: opens this. Once a photo is in, hold the frame to put it out, hold again to bring it back.' },
      { title: 'choose a photo', sel: '[data-hit="photo-pick"]', text: 'From your photos, or take one now. It stays on this phone, and never goes to the PC.' },
      {
        title: 'put it in place', sel: '[data-tour="photo"]',
        text: 'While this is open: drag the photo with one finger, pinch and twist it with two. Slide how much it shows. Tap the drawing and you draw again.'
      },
      { title: 'saving both', sel: '[data-hit="save"]', text: 'The photo stays out of the picture you save. To have it in, pick "on the photo" in save.' }
    ]
  },
  {
    id: 'save', title: 'save', open: 'save',
    lede: 'The piece keeps itself on the phone; save makes the picture for your photos.',
    steps: [
      { title: 'what', sel: '[data-tour="what"]', text: 'The whole piece, only the layer you are on, or only the sketch.' },
      {
        title: 'background', sel: '[data-tour="background"]',
        text: 'As drawn, see-through, on black, or one flat key colour a video editor can cut out (a green screen). With a photo under it, also on the photo.'
      },
      {
        title: 'save to photos', sel: '[data-hit="save-go"]',
        text: 'Opens the phone\'s share sheet. If it does not, the picture opens: press and hold it to save.'
      }
    ]
  },
  {
    id: 'link', title: 'the link', open: 'link',
    lede: 'Draw on the phone and see it big on the PC, line for line, as you draw.',
    steps: [
      { title: 'the link lamp', sel: '[data-hit="link"]', text: 'Top right, beside save: opens the link. Lit in your colour while linked.' },
      {
        title: 'scan the code', sel: '[data-hit="link-scan"]',
        text: 'Open the app on the PC and it shows a code; scan it here. Next time your PC is one tap, no scan. Allowing the camera lets the two link directly.'
      },
      {
        title: 'the phone shows', sel: '[data-tour="link-view"]',
        text: 'The drawing, or a pad: a dark screen you draw on while you watch the PC.'
      },
      {
        title: 'held sideways', sel: '[data-tour="link"]',
        text: 'Turn the phone for reach and the PC turns the picture with you. The piece itself stays as it is.'
      }
    ]
  },
  {
    id: 'pen', title: 'pen mode', pen: true,
    lede: 'For drawing with a pen: your resting hand never draws.',
    steps: [
      {
        title: 'the switch', sel: '[data-hit="pen"]',
        text: 'Bottom right: a fingertip is finger mode, a nib is pen mode. The phone cannot tell them apart, so you pick.'
      },
      {
        title: 'your hand', sel: '[data-hit="tool-glow"]',
        text: 'In pen mode a palm on the glass does nothing, so you can rest your hand and still tap a pen.'
      },
      {
        title: 'steady', sel: '[data-hit="string-steady"]', open: 'strings',
        text: 'The glass makes a thin pen wave on slopes. Steady takes that out, in pen mode only. Zero is the raw line.'
      }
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
  static rooms = ROOMS;

  constructor(ui) {
    this.ui = ui;
    this.opened = null;          /* the room whose card is open in the book */
    this.tour = null;
  }

  toured() { return this.ui.opts.getSetting('toured', {}) || {}; }
  markToured(id, done) {
    const t = Object.assign({}, this.toured());
    if (done) t[id] = true;
    else delete t[id];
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
      b.addEventListener('click', () => {
        this.ui.page = id;
        this.ui.render();
      });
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
    head.addEventListener('click', () => {
      this.opened = open ? null : R.id;
      this.ui.render();
    });
    if (!open) {
      if (this.played === R.id) this.played = null;
      return;
    }
    h('p', 'lede', c, R.lede);
    const ol = h('ol', 'steps', c);
    R.steps.forEach((s, i) => {
      const b = h('button', null, h('li', null, ol));
      h('b', null, b, String(i + 1));
      h('span', null, b, s.title);
      b.dataset.hit = `step-${R.id}-${i}`;
      b.addEventListener('click', () => this.start(R, i, true));
    });
    if (R.example) example(c, R.example, this.played !== R.id);
    this.played = R.id;
    const foot = h('div', 'room-foot', c);
    const go = h('button', 'lit', foot, done ? 'replay the tour' : 'take the tour');
    go.dataset.hit = 'tour-' + R.id;
    go.addEventListener('click', () => this.start(R, 0, false));
    if (!done) {
      const skip = h('button', null, foot, 'skip · make it an index');
      skip.addEventListener('click', () => {
        this.markToured(R.id, true);
        this.ui.render();
      });
    }
  }

  /* ---------- 4. the tour ---------- */
  /* one: true lights a single step (a step tapped in the card); otherwise the room is walked from step i.
     What the tour borrows is given back when it ends: the pen in hand, pen mode, where he was in the book. */
  start(R, i, one) {
    const ui = this.ui;
    this.tour = { R, i, one, wasPen: ui.pen, wasTool: ui.app.piece.tool, wasTips: {} };
    /* a pen that holds a shape has no taper and no steady: the tour shows it on line (α0.5) */
    for (const t of DB.tipped) {
      const own = ui.app.settings(t);
      this.tour.wasTips[t] = own.tip;
      delete own.tip;
    }
    if (R.pen) ui.pen = true;
    if (R.id === 'strings') ui.app.piece.tool = 'glow';      /* the glow pen carries every string the room shows */
    if (!this.el) this.build();
    const target = this.prepare(R.steps[i]);
    if (target || one) {
      this.show(target);
      return;
    }
    this.step(+1);
  }

  /* opens what the step needs (the strings, the colours, a menu), then finds its control, scrolled into its menu's
     view; null when it is not on the screen right now */
  prepare(s) {
    const ui = this.ui, need = s.open || this.tour.R.open || 'rest';
    if (need === 'save' && ui.mode !== 'save') ui.saveKey = null;   /* as openSave does: the key is suggested afresh */
    if (need === 'strings' && this.tour.R.pen) ui.app.piece.tool = this.tour.wasTool;
    ui.mode = need;
    ui.render();
    const t = document.querySelector(s.sel);
    if (!t) return null;
    if (ui.panel.contains(t)) t.scrollIntoView({ block: 'nearest' });
    return visible(t, ui.panel) ? t : null;
  }

  /* the card for the step in hand: its place in the room, its title, its one sentence */
  show(target) {
    const T = this.tour, s = T.R.steps[T.i], n = T.one ? 1 : T.R.steps.length;
    this.tc.querySelector('.tc-step').textContent = T.one ? (target ? T.R.title : 'not on the screen right now') : `${T.i + 1} of ${n}`;
    this.tc.querySelector('.tc-title').textContent = s.title;
    this.tc.querySelector('.tc-text').textContent = s.text;
    this.back.style.display = !T.one && T.i > 0 ? '' : 'none';
    this.next.textContent = T.one ? 'got it' : T.i === n - 1 ? 'done' : 'next';
    this.endB.style.display = T.one ? 'none' : '';
    this.target = target;
    this.place(target);
  }

  build() {
    this.el = h('div', null, document.body);
    this.el.id = 'tour';
    this.spot = h('div', 'tour-spot', this.el);
    this.tc = h('div', 'tour-card mem', this.el);
    h('div', 'tc-step', this.tc);
    h('div', 'tc-title', this.tc);
    h('p', 'tc-text', this.tc);
    const btns = h('div', 'tc-btns', this.tc);
    this.back = h('button', null, btns, 'back');
    this.next = h('button', 'lit', btns, 'next');
    this.endB = h('button', 'end', btns, 'end');
    this.back.dataset.hit = 'tour-back';
    this.next.dataset.hit = 'tour-next';
    this.endB.dataset.hit = 'tour-end';
    this.back.addEventListener('click', () => this.step(-1));
    this.next.addEventListener('click', () => {
      const T = this.tour;
      if (T.one || T.i === T.R.steps.length - 1) this.end(!T.one);
      else this.step(+1);
    });
    this.endB.addEventListener('click', () => this.end(false));
    ['pointerdown', 'touchstart'].forEach(t => this.el.addEventListener(t, e => e.stopPropagation(), { passive: true }));
  }

  /* walks to the next step that can be shown, in either direction; the tour changes step only once one is found */
  step(d) {
    const T = this.tour, n = T.R.steps.length;
    for (let i = T.i + d; i >= 0 && i < n; i += d) {
      const target = this.prepare(T.R.steps[i]);
      if (target) {
        T.i = i;
        this.show(target);
        return;
      }
    }
    if (d > 0) {
      this.end(true);
      return;
    }
    this.prepare(T.R.steps[T.i]);
    this.show(this.target);
  }

  /* after the chamber is drawn again (a note, a resize, the toolbar): the light follows its control */
  follow() {
    if (!this.tour || !this.el) return;
    const s = this.tour.R.steps[this.tour.i], t = document.querySelector(s.sel);
    this.target = t && visible(t, this.ui.panel) ? t : null;
    this.place(this.target);
  }

  /* the dark closes round the control, its outline lit in the pen's colour; the card sits where it covers nothing.
     With no control on the screen, the dark stays even and the card sits in the middle. */
  place(target) {
    const vw = window.innerWidth, vh = window.innerHeight, cs = this.tc.style, cw = Math.min(300, vw - 32);
    cs.width = cw + 'px';
    const ch = this.tc.offsetHeight || 150;
    this.spot.classList.toggle('gone', !target);
    if (!target) {
      Object.assign(this.spot.style, { left: '50%', top: '50%', width: '0px', height: '0px' });
      cs.top = (vh - ch) / 2 + 'px';
      cs.left = (vw - cw) / 2 + 'px';
      return;
    }
    const r = target.getBoundingClientRect(), pad = 6, sp = this.spot.style;
    sp.left = (r.left - pad) + 'px';
    sp.top = (r.top - pad) + 'px';
    sp.width = (r.width + pad * 2) + 'px';
    sp.height = (r.height + pad * 2) + 'px';
    sp.borderRadius = Math.min(r.width, r.height) < 60 || target.tagName === 'circle' ? '50%' : '12px';
    const lower = r.top + r.height / 2 > vh * 0.5;
    const top = lower ? Math.max(this.ui.vt + 70, r.top - 18 - ch) : Math.min(r.bottom + 18, vh - ch - 16);
    cs.top = top + 'px';
    cs.left = Math.max(16, Math.min(vw - cw - 16, r.left + r.width / 2 - cw / 2)) + 'px';
  }

  /* leaving the tour: what it borrowed goes back, and he is where he was in the book, the room's card open */
  end(done) {
    const T = this.tour, ui = this.ui;
    if (!T) return;
    if (done) this.markToured(T.R.id, true);
    ui.pen = T.wasPen;
    ui.app.piece.tool = T.wasTool;
    for (const t of DB.tipped) if (T.wasTips[t]) ui.app.settings(t).tip = T.wasTips[t];
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    this.tour = null;
    this.target = null;
    this.opened = T.R.id;
    ui.page = null;
    ui.setMode('guide');
  }
}

/* a control counts as on the screen when it has a size, sits inside the view and, in a menu, inside the part it shows */
function visible(t, panel) {
  const b = t.getBoundingClientRect();
  if (!b.width || !b.height || b.bottom < 0 || b.top > window.innerHeight) return false;
  if (!panel.contains(t)) return true;
  const p = panel.getBoundingClientRect();
  return b.top >= p.top - 1 && b.bottom <= p.bottom + 1;
}

/* ---------- 3. the live examples ---------- */
/* Drawn in the pen's colour, never white (the tube is the colour pushed toward white and held under it, as in the chrome).
   They play once when the card opens; a tap plays them again. Reduced motion: they are simply there. */
function example(card, kind, play) {
  const box = h('div', 'example', card);
  if (kind === 'neon') neonExample(box, play);
  else darkExample(box);
}

const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
}

function neonExample(box, play) {
  const pen = getComputedStyle(document.documentElement).getPropertyValue('--pen').trim() || DB.lamp.catch;
  const tube = getComputedStyle(document.documentElement).getPropertyValue('--pen-text').trim() || DB.lamp.catch;
  const svg = s('svg', { viewBox: '0 0 260 70', class: 'ex-neon', 'aria-label': 'a glow pen line drawing itself' }, box);
  const f = s('filter', { id: 'exBlur', x: '-20%', y: '-50%', width: '140%', height: '200%' }, s('defs', {}, svg));
  s('feGaussianBlur', { stdDeviation: 5 }, f);
  const d = 'M14 50 C60 10 96 64 140 34 S214 16 246 30';
  const layers = [[pen, 12, 0.22, true], [pen, 5, 0.9, true], [pen, 4, 1, false], [tube, 2, 1, false]];
  for (const [c, w, o, blur] of layers) {
    const attrs = { d, stroke: c, 'stroke-width': w, 'stroke-opacity': o, fill: 'none', 'stroke-linecap': 'round', class: 'ex-draw' };
    const p = s('path', attrs, svg);
    if (blur) p.setAttribute('filter', 'url(#exBlur)');
  }
  h('p', 'ex-cap', box, 'The glow pen: a bright tube, its colour held in a thin edge, a glow that fades into black.');
  const replay = () => {
    svg.classList.remove('play', 'shown');
    void svg.getBoundingClientRect();
    svg.classList.add('play');
  };
  box.addEventListener('click', replay);
  if (play) requestAnimationFrame(replay);
  else svg.classList.add('shown');
}

/* the shadow tool lays dark over the ground; the eraser takes back to the ground. On black they look the same. */
function darkExample(box) {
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
    h('i', null, b);
    h('span', null, b, 'on ' + id);
    b.dataset.hit = 'ex-' + id;
    b.addEventListener('click', () => {
      ground = id;
      sw.querySelectorAll('.opt').forEach(o => o.classList.toggle('on', o === b));
      draw();
    });
  }
  h('p', 'ex-cap', box, 'On black they look the same. On the teal: the shadow lays dark, the eraser takes back to the ground.');
}
