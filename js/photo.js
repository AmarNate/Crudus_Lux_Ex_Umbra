/* The photo (α1.1). His words, 1 Jan 2027: "can we also do the import picture stuff? Because, like, I can't draw if I can't import
   a pic." A photo that lies under everything he draws: he sees it while he draws and it stays out of the saved picture, unless he
   asks for the one with it ("on the photo").

   It is ground, like the black and the teal: no layer, no line of the history, so undo never touches it. It is kept on this phone
   beside the piece, and it never goes to the PC.

   Contents: 1. the numbers  2. how it is laid (the shader)  3. Photo: bringing it in, keeping it, placing it  4. its menu */

import { DB, FEEL } from './db.js';
import { isPalm } from './pen.js';
import { savePhoto, savePhotoLook, loadPhoto, dropPhoto } from './store.js';

const W = DB.story.w, H = DB.story.h, TAU = Math.PI * 2, QUARTER = Math.PI / 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = v => typeof v === 'number' && Number.isFinite(v);

/* ---------- 1. the numbers ---------- */
export const FEEL_PHOTO = {
  side: 2400,          /* its longest side, in pixels: twice the piece's width, so it stays sharp when he pulls it bigger */
  jpeg: 0.92,
  show: 0.55,          /* how much of it shows when it comes in: his light has to read over it */
  least: 0.08,         /* the slide's foot: still there */
  scale: [0.25, 8],    /* against the whole photo fitting in */
  hold: 140,           /* this much of it always stays on the piece, in story pixels */
  snap: 0.09           /* a twist this near to straight is straight, in radians */
};

/* ---------- 2. how it is laid ---------- */
const VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uMid, uSize;     // where its middle is and how big it lies there, in story pixels
uniform float uTurn, uHigh, uShow;
out vec4 o;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uHigh - gl_FragCoord.y) - uMid;
  float c = cos(uTurn), s = sin(uTurn);
  vec2 uv = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / uSize + 0.5;
  vec3 t = texture(uTex, uv).rgb;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
  o = vec4(t * uShow, 1.0);
}`;

export class PhotoLight {
  constructor(renderer) {
    this.r = renderer;
    this.gl = renderer.gl;
    this.tex = null;
  }

  /* the photo itself, as a canvas, or null */
  set(source) {
    const gl = this.gl;
    if (this.tex) gl.deleteTexture(this.tex);
    this.tex = null;
    if (!source) return;
    this.p = this.p || this.r.program(VS, FS);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /* laid on a bare ground, before any layer. lie: { x, y, w, h, a, show } */
  draw(target, lie) {
    if (!this.tex) return;
    const gl = this.gl, { p, u } = this.p;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uMid, lie.x, lie.y);
    gl.uniform2f(u.uSize, lie.w, lie.h);
    gl.uniform1f(u.uTurn, lie.a);
    gl.uniform1f(u.uHigh, H);
    gl.uniform1f(u.uShow, lie.show);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.r.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/* ---------- 3. the photo ---------- */
const fresh = () => ({ on: true, show: FEEL_PHOTO.show, s: 1, x: 0, y: 0, a: 0 });

/* a kept look, with anything damaged put back to where it starts */
function soundLook(k) {
  const out = fresh();
  for (const n of ['show', 's', 'x', 'y', 'a']) if (k && num(k[n])) out[n] = k[n];
  out.on = !k || k.on !== false;
  out.show = clamp(out.show, FEEL_PHOTO.least, 1);
  out.s = clamp(out.s, ...FEEL_PHOTO.scale);
  return out;
}

/* a picture file as a canvas no bigger than it needs to be. The phone turns it upright by itself */
async function opened(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, FEEL_PHOTO.side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export class Photo {
  constructor(app) {
    this.app = app;
    this.here = null;              /* { id, w, h } */
    this.look = fresh();
    this.fingers = new Map();
    this.word = '';                /* what the menu has to say: a file that is no picture, a phone that is full */
    this.input = document.createElement('input');
    Object.assign(this.input, { type: 'file', accept: 'image/*', id: 'photo-in', tabIndex: -1 });
    this.input.setAttribute('aria-hidden', 'true');
    this.input.addEventListener('change', () => {
      const file = this.input.files[0];
      this.input.value = '';       /* the same photo picked twice still comes in */
      if (file) this.bring(file);
    });
    document.body.append(this.input);
  }

  /* the photo kept from last time */
  async open() {
    try {
      const { photo, look } = await loadPhoto();
      if (!photo || this.here || this.busy) return;
      const c = await opened(new Blob([photo.bytes], { type: photo.type }));
      if (this.here || this.busy) return;      /* he brought another one in meanwhile */
      this.take(c, photo.id, look && look.id === photo.id ? look : null);
      this.kept = photo.id;
      c.width = c.height = 0;              /* the phone's graphics hold it now */
    } catch (e) { /* it cannot be read: the piece opens without it, and the photo is still in his library */ }
  }

  take(c, id, look) {
    this.letGo();
    this.app.r.photo.set(c);
    this.here = { id, w: c.width, h: c.height };
    this.look = soundLook(look);
    this.again();
  }

  again() {
    this.app.changed(false);
    if (this.app.ui) this.app.ui.render();
  }

  /* a file he picked */
  async bring(file) {
    const turn = this.turn = {};           /* a second pick while the first one is still coming in wins */
    this.busy = true;
    this.word = '';
    this.app.ui.render();
    let c = null;
    try {
      c = await opened(file);
    } catch (e) { /* said below */ }
    if (turn !== this.turn) return;
    this.busy = false;
    if (!c) {
      this.word = 'this phone can\'t open that file as a photo';
      this.app.ui.render();
      return;
    }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.take(c, id, null);
    this.app.ui.opts.setSetting('photo-met', true);
    await this.keep(c, id);
    c.width = c.height = 0;
  }

  /* the photo into the store, in place of the one before it. No room for both for a moment: the old one goes first */
  async keep(c, id) {
    const mine = () => this.here && this.here.id === id;
    try {
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', FEEL_PHOTO.jpeg)), bytes = await blob.arrayBuffer();
      const put = () => savePhoto({ id, bytes, type: blob.type }, { id, ...this.look });
      if (!mine()) return;
      await put().catch(async () => {
        await dropPhoto();
        if (mine()) await put();
      });
      if (mine()) this.kept = id;
      else if (!this.here) await dropPhoto();      /* taken away while it was being kept */
    } catch (e) {
      if (!mine()) return;
      this.word = 'no room to keep it: it goes when you close the app';
      this.app.ui.render();
    }
  }

  drop() {
    this.turn = {};
    this.busy = false;
    this.letGo();
    this.here = this.kept = null;
    this.word = '';
    this.app.r.photo.set(null);
    this.again();
    dropPhoto().catch(() => { /* kept a little longer: it only comes back at the next opening */ });
  }

  /* how it lies changed: kept a moment after the last move */
  moved() {
    this.app.changed(false);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.keepLook(), DB.keep.soon);
  }
  keepLook() {
    clearTimeout(this.timer);
    this.timer = 0;
    if (this.here && this.kept === this.here.id) savePhotoLook({ id: this.here.id, ...this.look });
  }
  /* the app is being put away */
  leaving() { if (this.timer) this.keepLook(); }

  /* how big the whole photo is when it just fits, lying the way it lies */
  fits(most) {
    const side = Math.round(this.look.a / QUARTER) % 2 !== 0, { w, h } = this.here;
    const k = [W / (side ? h : w), H / (side ? w : h)];
    return most ? Math.max(...k) : Math.min(...k);
  }

  /* for the light: where it lies, or null when there is none or he put it out. whole: also when it is put out (saving it) */
  lie(whole) {
    if (!this.here || !(this.look.on || whole)) return null;
    const L = this.look, k = this.fits() * L.s;
    return { x: W / 2 + L.x, y: H / 2 + L.y, w: this.here.w * k, h: this.here.h * k, a: L.a, show: L.show };
  }

  /* what the saved picture depends on */
  mark() { return this.here ? this.here.id + JSON.stringify(this.look) : ''; }

  toggle() {
    if (!this.here) {
      this.app.ui.setMode('photo');      /* none to put out: this is where one comes from */
      return;
    }
    this.look.on = !this.look.on;
    this.moved();
    this.app.ui.render();
  }

  /* the whole photo, or the whole piece covered; straight again either way */
  fit(fill) {
    const L = this.look;
    L.a = Math.round(L.a / QUARTER) * QUARTER;
    Object.assign(L, { x: 0, y: 0, s: fill ? this.fits(true) / this.fits() : 1, on: true });
    this.moved();
    this.app.ui.render();
  }
  quarter() {
    const L = this.look, filled = Math.abs(L.s - this.fits(true) / this.fits()) < 0.001 && !L.x && !L.y;
    L.a = (Math.round(L.a / QUARTER) + 1) % 4 * QUARTER;
    this.fit(filled);
  }

  /* ---------- placing it by hand, while its menu is open: one finger moves it, two size and turn it ---------- */
  down(e) {
    const ui = this.app.ui;
    if (!this.here) {
      ui.setMode('rest');
      return;
    }
    if (this.fingers.size === 2) return;
    try {
      ui.canvas.setPointerCapture(e.pointerId);
    } catch (err) { /* already gone */ }
    if (!this.fingers.size) this.still = [e.clientX, e.clientY];
    else this.still = null;
    this.fingers.set(e.pointerId, ui.map(e));
    this.grab();
  }
  /* whatever holds it lets go: its menu closed, the phone turned, another photo came */
  letGo() {
    this.fingers.clear();
    this.still = null;
  }
  /* from here on, moves are counted from how it lies now */
  grab() { this.from = { look: { ...this.look }, at: [...this.fingers.values()].map(p => [...p]) }; }

  move(e) {
    if (!this.fingers.has(e.pointerId)) return false;
    e.preventDefault();
    if (this.app.ui.pen && isPalm(e)) {      /* the contact grew into a hand: what it did goes, as with a line */
      Object.assign(this.look, this.from.look);
      this.fingers.delete(e.pointerId);
      this.still = null;
      this.grab();
      this.moved();
      return true;
    }
    if (this.still && Math.hypot(e.clientX - this.still[0], e.clientY - this.still[1]) <= FEEL.tapSlop) return true;
    this.still = null;
    this.fingers.set(e.pointerId, this.app.ui.map(e));
    this.place([...this.fingers.values()]);
    return true;
  }

  place(now) {
    const L = this.look, { look: was, at } = this.from, P = FEEL_PHOTO;
    if (now.length === 1) Object.assign(L, { x: was.x + now[0][0] - at[0][0], y: was.y + now[0][1] - at[0][1] });
    else {
      const gap = p => [p[1][0] - p[0][0], p[1][1] - p[0][1]], mid = p => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
      const g0 = gap(at), g1 = gap(now), m0 = mid(at), m1 = mid(now), base = this.fits.call({ look: was, here: this.here }) * was.s;
      let a = was.a + Math.atan2(g1[1], g1[0]) - Math.atan2(g0[1], g0[0]);
      const straight = Math.round(a / QUARTER) * QUARTER;
      if (Math.abs(a - straight) < P.snap) a = straight;
      L.a = ((a % TAU) + TAU) % TAU;
      const fit = this.fits(), k = clamp(base * Math.hypot(...g1) / (Math.hypot(...g0) || 1), fit * P.scale[0], fit * P.scale[1]);
      /* the spot of the photo that was between his fingers stays between them */
      const dx = W / 2 + was.x - m0[0], dy = H / 2 + was.y - m0[1], t = a - was.a, z = k / base;
      L.s = k / fit;
      L.x = m1[0] + z * (Math.cos(t) * dx - Math.sin(t) * dy) - W / 2;
      L.y = m1[1] + z * (Math.sin(t) * dx + Math.cos(t) * dy) - H / 2;
    }
    this.inReach();
    L.on = true;
    this.moved();
  }

  /* some of it always stays where he can take hold of it: the spot of the piece nearest to its middle is never off it */
  inReach() {
    const L = this.look, { w, h } = this.lie(true), c = Math.cos(L.a), s = Math.sin(L.a), P = FEEL_PHOTO;
    const px = clamp(L.x, P.hold - W / 2, W / 2 - P.hold) - L.x, py = clamp(L.y, P.hold - H / 2, H / 2 - P.hold) - L.y;
    const u = c * px + s * py, v = c * py - s * px;
    const du = u - clamp(u, -w / 2, w / 2), dv = v - clamp(v, -h / 2, h / 2);
    L.x += c * du - s * dv;
    L.y += s * du + c * dv;
  }

  /* a tap that never moved goes back to drawing, as it does with every menu */
  up(e, lifted) {
    if (!this.fingers.delete(e.pointerId)) return false;
    const tap = this.still && lifted && !(this.app.ui.pen && isPalm(e));
    this.still = null;
    if (this.fingers.size) this.grab();
    else if (tap) this.app.ui.setMode('rest');
    else this.app.ui.render();
    return true;
  }

  /* ---------- 4. its menu ---------- */
  menu(P) {
    const add = (tag, cls, to, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      to.append(e);
      return e;
    };
    const g = add('div', 'mem group photo', P);
    g.dataset.tour = 'photo';
    add('div', 'head', g, 'a photo to draw over');
    if (this.busy) add('div', 'plain', g, 'bringing it in …');
    else if (!this.here) add('div', 'plain', g, 'It lies under your light while you draw. What you save stays your light alone, unless you ask for both.');
    if (this.word) add('div', 'photo-word', g, this.word).setAttribute('role', 'status');
    const pick = (to, cls, text) => {
      const b = add('label', cls, to, text);
      b.htmlFor = this.input.id;
      b.dataset.hit = 'photo-pick';
      b.setAttribute('role', 'button');
      b.tabIndex = 0;
      b.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        this.input.click();
      });
    };
    if (!this.here) {
      if (!this.busy) pick(g, 'go', 'choose a photo');
      return;
    }
    this.slide(add('div', 'photo-show', g));
    add('div', 'hint', g, 'drag it, pinch it, twist it into place');
    const keys = add('div', 'photo-keys', g);
    const key = (hit, text, fn, on) => {
      const b = add('button', 'chip' + (on ? ' on' : ''), keys, text);
      b.dataset.hit = 'photo-' + hit;
      b.addEventListener('click', fn);
    };
    key('whole', 'whole', () => this.fit(false));
    key('fill', 'fill', () => this.fit(true));
    key('turn', 'turn', () => this.quarter());
    key('hide', this.look.on ? 'hide' : 'show', () => this.toggle(), !this.look.on);
    pick(keys, 'chip', 'another');
    key('drop', 'take it away', () => this.drop());
  }

  /* how much of it shows: a rod to slide */
  slide(box) {
    const word = document.createElement('span'), rod = document.createElement('div'), lit = document.createElement('i');
    word.textContent = 'how much it shows';
    rod.className = 'photo-rod';
    rod.dataset.hit = 'photo-show';
    for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': word.textContent, 'aria-valuemin': 0, 'aria-valuemax': 100 })) rod.setAttribute(k, v);
    rod.append(lit);
    box.append(word, rod);
    /* the menu can be drawn again under his finger, so the rod that shows it is looked up each time */
    const low = FEEL_PHOTO.least, now = () => document.querySelector('#panel .photo-rod') || rod;
    const say = to => {
      const at = (this.look.show - low) / (1 - low);
      to.style.setProperty('--at', at);
      to.setAttribute('aria-valuenow', Math.round(at * 100));
    };
    const set = at => {
      this.look.show = low + (1 - low) * clamp(at, 0, 1);
      this.look.on = true;
      say(now());
      this.moved();
    };
    rod.addEventListener('pointerdown', e => {
      const was = this.look.show, b = rod.getBoundingClientRect();
      this.app.ui.drag(e, ev => set((ev.clientX - b.left - 12) / (b.width - 24)), () => this.app.ui.render(), () => {
        this.look.show = was;
        say(now());
        this.moved();
      });
    });
    rod.addEventListener('keydown', e => {
      const step = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05 }[e.key];
      if (!step) return;
      e.preventDefault();
      const out = !this.look.on;
      set((this.look.show - low) / (1 - low) + step);
      if (!out) return;
      this.app.ui.render();                  /* it shows again: the lamp and the word follow */
      now().focus();
    });
    say(rod);
  }
}
