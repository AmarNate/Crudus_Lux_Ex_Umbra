/* The blend brush's paint (α0.9). His words, 30 Dec: "need it to blend not blur".
   Until α0.8 the brush laid one blur over the whole stroke: it mixed the empty space in with the colours, so outer edges went
   foggy, and the gradient it left was narrow. Now it works like a finger in wet paint, touch by touch along the line:
     - colour mixes only with colour: empty space weighs nothing, and a pixel keeps how much is on it, so an outer edge stays
     - every touch mixes a little and carries a little of the colour behind it along the way he goes
     - the touches overlap about ten deep, so one pass leaves a gradient as wide as the brush, without grain
   A line from before α0.9 has no `wet` in it and is still laid by the old melt (gl.js, uTool 5), so old pieces look the same.

   Contents: 1. the numbers  2. where the touches land  3. the shaders  4. Wet, which lays them */

import { DB } from './db.js';

const W = DB.story.w, H = DB.story.h;

/* ---------- 1. the numbers (of the brush's radius, unless named) ---------- */
export const FEEL_WET = {
  step: 0.2,          /* from one touch to the next */
  soft: 0.6,          /* how far past its size the brush fades out, at full softness: a hand never runs dead on an edge */
  reach: 0.7,        /* how far round a pixel one touch gathers colour */
  carry: 0.9,         /* how much of the step the colour travels with the hand */
  rest: 4,            /* touches where the pen lands, so a tap blends too */
  gap: [0.12, 2, 8],  /* a slit between two colours narrower than this closes: of the radius, at least and at most, in story px */
  /* the piece of the layer worked on at a time, in story px. The biggest, softest brush needs 610 with its reach; a thin one gets a small
     piece, because the phone loads and stores a whole piece for every touch (5 MB at 768, 0.1 at 128, the layer itself 20) */
  patches: [128, 256, 768]
};

/* ---------- 2. where the touches land ---------- */

/* the touches a line has earned since last time. They sit at even steps along the line, never per frame, so the live line,
   undo, reopening and the PC all lay the very same ones. run: { i, x, y, n }, kept between calls */
export function touches(pts, run, step) {
  const out = [];
  if (!run.n) {
    run.i = 0;
    run.x = pts[0];
    run.y = pts[1];
    for (let k = 0; k < FEEL_WET.rest; k++) out.push({ x: run.x, y: run.y, dx: 0, dy: 0, n: run.n++ });
  }
  while (run.i + 2 < pts.length) {
    const x = pts[run.i + 2], y = pts[run.i + 3], dx = x - run.x, dy = y - run.y, d = Math.hypot(dx, dy);
    if (!(d >= step)) {     /* too near for a touch yet, or no number at all */
      run.i += 2;
      continue;
    }
    const mx = dx / d * step, my = dy / d * step;
    run.x += mx;
    run.y += my;
    out.push({ x: run.x, y: run.y, dx: mx, dy: my, n: run.n++ });
  }
  return out;
}

/* ---------- 3. the shaders ---------- */

const VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/* a piece of one picture into another, moved by uOff; past the picture's edge there is nothing */
const FS_MOVE = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform ivec2 uOff;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) + uOff, s = textureSize(uTex, 0);
  bool past = any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, s));
  o = past ? vec4(0.0) : texelFetch(uTex, p, 0);
}`;

const FS_TOUCH = `#version 300 es
precision highp float;
uniform sampler2D uWet;      // the patch as the last touch left it
uniform sampler2D uDry;      // the whole layer from before the line: only its slits are read
uniform ivec2 uOff;          // where the patch lies in the layer
uniform vec2 uAt;            // the touch, in the patch
uniform vec2 uCarry;         // how far colour travels in this touch
uniform float uR, uEnd, uSoft, uStrength, uReach, uTurn, uGap;   // uEnd: where the brush has faded out
out vec4 o;

/* how much is on a pixel: matter by its cover, light by its brightness */
float on(vec4 c) { return clamp(max(c.a, max(c.r, max(c.g, c.b))), 0.0, 1.0); }

vec4 dry(vec2 p) {
  ivec2 s = textureSize(uDry, 0) - 1;
  return texelFetch(uDry, clamp(ivec2(p), ivec2(0), s), 0);
}

/* a thin slit between two different colours he laid side by side is closed. Past an outer edge one side is always empty, and a
   notch or a gap inside one colour is his drawing: both stay */
float slit(vec2 p) {
  float best = 0.0;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 0.785398;
    vec2 d = vec2(cos(a), sin(a)) * uGap;
    vec4 one = dry(p + d * 2.0), two = dry(p - d * 2.0);
    float cover = min(min(on(dry(p + d)), on(one)), min(on(dry(p - d)), on(two)));
    vec4 apart = abs(one / max(on(one), 0.01) - two / max(on(two), 0.01));
    best = max(best, cover * smoothstep(0.02, 0.12, max(apart.r, max(apart.g, apart.b))));
  }
  return best;
}

void main() {
  vec4 here = texelFetch(uWet, ivec2(gl_FragCoord.xy), 0);
  float d = length(gl_FragCoord.xy - uAt);
  float there = 1.0 - smoothstep(uR * (0.8 - 0.65 * uSoft), uEnd, d), m = uStrength * there;
  o = here;
  if (m <= 0.0) return;
  vec4 sum = vec4(0.0);
  float weight = 0.0, reach = uReach * (0.25 + 0.75 * there);   /* gathers from less far where it fades: no line at its border */
  vec2 size = vec2(textureSize(uWet, 0)), from = gl_FragCoord.xy - uCarry;
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.39996 + uTurn;
    vec4 s = textureLod(uWet, (from + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 24.0) * reach) / size, 0.0);
    sum += s;
    weight += on(s);
  }
  if (weight < 0.02) return;
  vec4 mixed = sum / weight;
  float h = on(here), full = h;
  if (h < 0.98) full = max(h, slit(gl_FragCoord.xy + vec2(uOff)));
  if (full < 0.002) return;
  vec4 own = h > 0.002 ? here / h : mixed;
  /* two hues of light averaged have a lower brightest channel than either (blue and red: half of each), so the mix is brought back
     to what was on the pixel. Without this, light meeting light sank to black, touch by touch (the cold review, α0.9) */
  vec4 both = mix(own, mixed, m);
  float keep = mix(h, full, m);
  o = both * keep / max(min(on(both), 1.0), 0.002);
  /* matter stays as solid as it was beside pure light: its cover never drops, the light only lends it colour */
  o.a = max(o.a, here.a);
  /* a change smaller than the buffer can hold is no change: rounded touch after touch it would creep the colour he already had */
  vec4 change = abs(o - here);
  if (max(max(change.r, change.g), max(change.b, change.a)) < 0.0012) o = here;
}`;

/* ---------- 4. laying them ---------- */

export class Wet {
  constructor(renderer) {
    const gl = this.gl = renderer.gl;
    this.r = renderer;
    this.move = renderer.program(VS, FS_MOVE);
    this.touch = renderer.program(VS, FS_TOUCH);
    /* a pixel is read between its neighbours, so colour carried by less than a pixel still travels */
    this.smooth = gl.createSampler();
    gl.samplerParameteri(this.smooth, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.samplerParameteri(this.smooth, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(this.smooth, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(this.smooth, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.pairs = FEEL_WET.patches.map(size => ({ size, a: this.patch(size), b: this.patch(size) }));
  }

  /* a small floating picture */
  patch(size) {
    const t = this.r.target(null, size, size);
    if (!t) throw new Error('No room for the blend brush on this phone.');
    return t;
  }

  /* lays every touch the line has earned since last time into t. dry: the layer from before the line. Gives back nothing */
  lay(stroke, run, t, dry) {
    const R = Math.max(1, this.r.radius(stroke)), step = Math.max(1, R * FEEL_WET.step);
    const list = touches(stroke.pts, run, step);
    const margin = Math.ceil(ends(R, stroke) + R * FEEL_WET.reach + step + 3);
    /* the smallest pair the brush fits with room to move */
    this.pair = this.pairs.find(k => k.size >= margin * 2.8) || this.pairs[this.pairs.length - 1];
    for (let i = 0; i < list.length;) {
      const box = [list[i].x, list[i].y, list[i].x, list[i].y];
      let j = i + 1;
      while (j < list.length && grown(box, list[j], this.pair.size - 2 * margin)) j++;
      this.work(stroke, list.slice(i, j), box, margin, R, t, dry);
      i = j;
    }
  }

  /* the touches that fit one patch: lifted out of the layer, worked, put back */
  work(stroke, list, box, margin, R, t, dry) {
    const gl = this.gl, pair = this.pair, S = pair.size;
    const x = Math.floor(box[0]) - margin, y = Math.floor(H - box[3]) - margin;
    const w = Math.min(S, Math.ceil(box[2] - box[0]) + 2 * margin + 1);
    const h = Math.min(S, Math.ceil(box[3] - box[1]) + 2 * margin + 1);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.bindVertexArray(this.r.vao);
    this.carry(t, pair.a, [x, y], [0, 0, w, h], S, S);
    this.ready(stroke, R, [x, y], dry);
    for (const at of list) this.lay1(at, x, y);
    gl.bindSampler(0, null);
    gl.activeTexture(gl.TEXTURE0);
    this.carry(pair.a, t, [-x, -y], [x, y, w, h], W, H);
    gl.disable(gl.SCISSOR_TEST);
  }

  /* what every touch of this line shares */
  ready(stroke, R, off, dry) {
    const gl = this.gl, { p, u } = this.touch, [k, least, most] = FEEL_WET.gap;
    gl.useProgram(p);
    gl.uniform1i(u.uWet, 0);
    gl.uniform1i(u.uDry, 1);
    gl.uniform2i(u.uOff, off[0], off[1]);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uEnd, ends(R, stroke));
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1f(u.uStrength, stroke.opacity);
    gl.uniform1f(u.uReach, Math.max(1, R * FEEL_WET.reach));
    gl.uniform1f(u.uGap, Math.min(most, Math.max(least, R * k)));
    this.seed = stroke.seed * 6.2832;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dry.tex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindSampler(0, this.smooth);
  }

  /* one touch: read from one patch, written whole into the other, and they change places */
  lay1(at, x, y) {
    const gl = this.gl, { u } = this.touch, pair = this.pair;
    gl.bindTexture(gl.TEXTURE_2D, pair.a.tex);
    gl.uniform2f(u.uAt, at.x - x, H - at.y - y);
    gl.uniform2f(u.uCarry, at.dx * FEEL_WET.carry, -at.dy * FEEL_WET.carry);
    gl.uniform1f(u.uTurn, this.seed + at.n * 1.7);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair.b.fb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [pair.a, pair.b] = [pair.b, pair.a];
  }

  /* a piece from one picture to another: box is where it lands, off where it is read, from there */
  carry(src, dst, off, box, w, h) {
    const gl = this.gl, { p, u } = this.move;
    gl.useProgram(p);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2i(u.uOff, off[0], off[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, w, h);
    gl.scissor(box[0], box[1], box[2], box[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/* where the brush has faded out, from the middle of a touch */
function ends(R, stroke) {
  return R * (1 + FEEL_WET.soft * stroke.softness);
}

/* takes one more touch into the box if it still fits the room; says whether it did */
function grown(box, at, room) {
  const x0 = Math.min(box[0], at.x), y0 = Math.min(box[1], at.y), x1 = Math.max(box[2], at.x), y1 = Math.max(box[3], at.y);
  if (x1 - x0 > room - 2 || y1 - y0 > room - 2) return false;
  Object.assign(box, [x0, y0, x1, y1]);
  return true;
}
