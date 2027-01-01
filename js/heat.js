/* The heat pen (α1.0). His yes, 31 Dec 2026: "Ooh! Okay, do the heat pen", to: you press and it climbs by itself, black, red, orange,
   yellow, white in the middle, and you never have to stop and pick anything.
   It lays warmth, not a colour, and the warmth picks the colour:
     - a line passing by leaves a red one; slower is hotter; held still it climbs, and spreads as it does
     - a line over a line adds their heat, so going over red gives orange, then yellow, then white in the middle
     - it starts from what is already on the layer: whatever part of a colour is on the way from black to white counts as heat, the
       rest stays under it. So the layer needs no memory of its own, and heat meets his other pens without a seam
   A line keeps how long the hand took from point to point (dt, whole milliseconds). Points and times make the same heat everywhere:
   under the finger, after undo, on reopening, on the PC.

   Contents: 1. the numbers  2. the heat a line has earned  3. the shaders  4. Heat, which lays it
   Its colours are in js/hues.js (α1.2) */

import { DB } from './db.js';
import { wayOf } from './hues.js';

const W = DB.story.w, H = DB.story.h;

/* ---------- 1. the numbers ---------- */
export const FEEL_HEAT = {
  step: 0.2,          /* from one breath of heat to the next, in radii of the pen */
  pass: [0.3, 0.8],   /* the heat one quick line leaves in its middle, by the climb string (0 to 1) */
  land: 0.33,         /* of a pass, where the pen lands: a tap shows, and a line starts as warm as it goes on */
  climb: 3.2,         /* heat a second at the most, by the same string */
  tick: 24,           /* a slow or still hand breathes at least this often, in milliseconds */
  gap: 400,           /* the longest pause between two points that still counts: a phone that hung never burns a hole */
  wide: [0.78, 1.1],  /* how wide a breath is, in radii: at no softness, at full */
  edge: [5, 1.7],     /* how its edge falls: steep, long */
  reach: [1.5, 3.2],  /* where it has gone out, in its own widths */
  still: 30,          /* a hand held still is given a point this often, in milliseconds */
  move: 1.5,          /* a hand that strays less than this, in screen points, is still: a held finger is never quite */
  hung: 150,          /* a frame later than this hung, in milliseconds */
  enough: 12,         /* a hold stops adding here: long past white, and a line must not grow for ever */
  full: 0.985         /* as hot as the picture can still tell */
};

/* ---------- 2. the heat a line has earned ---------- */

/* a number between two, by the softness string */
const soft = (pair, stroke) => pair[0] + (pair[1] - pair[0]) * stroke.softness;

/* the breaths of heat a line has earned since last time: x, y and how much, three numbers each. They stand at even steps along the
   line, and by the clock where the hand is slow, never per frame. run: { n, i, x, y, need, t }, kept between calls */
export function breaths(stroke, run, R) {
  const { pts, dt } = stroke, F = FEEL_HEAT, v = stroke.opacity, out = [];
  const step = Math.max(0.5, R * F.step), pass = F.pass[0] + (F.pass[1] - F.pass[0]) * v, rate = F.climb * v / 1000;
  /* 1.8 widths: what a line through the middle of one breath adds up to */
  const each = pass * step / (1.8 * R * soft(F.wide, stroke));
  if (!run.n) {
    Object.assign(run, { n: 1, i: 1, x: pts[0], y: pts[1], need: step, t: 0 });
    out.push(pts[0], pts[1], pass * F.land);
  }
  for (; run.i < pts.length / 2; run.i++) {
    const x = pts[run.i * 2], y = pts[run.i * 2 + 1], far = Math.hypot(x - run.x, y - run.y), took = dt[run.i] || 0;
    let gone = 0;
    while (far - gone >= run.need) {
      run.t += took * run.need / far;
      gone += run.need;
      out.push(run.x + (x - run.x) * gone / far, run.y + (y - run.y) * gone / far, each + rate * run.t);
      Object.assign(run, { need: step, t: 0 });
    }
    run.need -= far - gone;
    run.t += far ? took * (far - gone) / far : took;
    if (run.t >= F.tick) {
      out.push(x, y, rate * run.t);
      run.t = 0;
    }
    Object.assign(run, { x, y });
  }
  return out;
}

/* ---------- 3. the shaders ---------- */

const VS = `#version 300 es
layout(location = 0) in vec3 aAt;    // x, y in story pixels (y down), how much heat
uniform vec2 uRes;
uniform float uReach;
out vec2 vP;
flat out float vHow;
void main() {
  vec2 C[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
  vP = C[gl_VertexID] * uReach;
  vHow = aAt.z;
  vec2 p = aAt.xy + vP;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

/* one breath of heat, added to the ones before it */
const FS_BREATH = `#version 300 es
precision highp float;
in vec2 vP;
flat in float vHow;
uniform float uWide, uEdge, uReach;
out vec4 o;
void main() {
  float d = length(vP);
  float k = exp(-pow(max(d / uWide, 1e-4), uEdge)) * (1.0 - smoothstep(0.7 * uReach, uReach, d));
  o = vec4(vHow * k, 0.0, 0.0, 0.0);
}`;

const VS_ALL = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/* the line's heat into the layer. Heat adds without end (0, 1, 2 …); how hot it looks (0 to 1) nears white and never passes it */
const FS_WARM = `#version 300 es
precision highp float;
uniform sampler2D uStroke, uUnder;
uniform vec2 uR, uG, uB;      // where each of red, green and blue begins on the way from black to white, and where it is full
uniform vec3 uTop;            // how bright each is there: past the screen's own, so white heat outshines red
uniform float uFull;
out vec4 o;

vec3 look(float h) { return uTop * vec3(smoothstep(uR.x, uR.y, h), smoothstep(uG.x, uG.y, h), smoothstep(uB.x, uB.y, h)); }

/* how hot one channel says it is: smoothstep, turned round. One as good as full only says "at least this hot", so the next one
   decides: its curve is flat there, and the buffer's rounding would read as cold (going over a line turned it green) */
float back(float c, vec2 way) {
  if (c >= 0.995) return 1.0;
  return mix(way.x, way.y, 0.5 - sin(asin(clamp(1.0 - 2.0 * c, -1.0, 1.0)) / 3.0));
}

void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 under = texelFetch(uUnder, ip, 0);
  float more = texelFetch(uStroke, ip, 0).r;
  o = under;
  if (more <= 0.0) return;
  /* the most heat that is wholly in the colour already there; what is left of that colour stays under */
  float was = min(min(back(under.r / uTop.r, uR), back(under.g / uTop.g, uG)), min(back(under.b / uTop.b, uB), uFull));
  float now = min(1.0 - (1.0 - was) * exp(-more), max(was, uFull));
  o.rgb = max(under.rgb - look(was), 0.0) + look(now);
}`;

/* heat in colours (α1.2). Its way can go up and down in one channel (blue rises, sinks and comes back), so the picture alone can't say
   how hot a spot is. So a layer with heat on it remembers it, spot by spot: the light that was there before, how hot it is, and which
   heat. The same heat over it goes on from there. Another heat, or a spot erased or covered since: what is there now is just light, and
   the new heat starts on it from cold. A faint light that came over it since stays. What is under heat gives way as that gets bright,
   so heat always reads */
const HUES = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uStroke, uUnder, uKept;
uniform vec3 uWay[9];
uniform float uFull;
uniform uint uTag;              // which of the layer's heats this is: another one's heat is just light to it
out vec4 o;

vec3 look(float h) {
  float at = clamp(h, 0.0, 1.0) * 8.0;
  int i = min(int(at), 7);
  return mix(uWay[i], uWay[i + 1], at - float(i));
}
/* how far what is under it gives way: as much as the heat is bright, so a dark edge never cuts a dark line into another light */
float over(float h) {
  vec3 c = look(h);
  return 0.94 * smoothstep(0.0, 0.62, max(c.r, max(c.g, c.b)));
}
vec3 laid(vec3 ground, float h) { return ground * (1.0 - over(h)) + look(h); }

/* what a spot remembers, in the 32 bits of one small pixel: its light (6 bits each, up to 2), its heat (9), which heat (5) */
vec4 pack(vec3 ground, float h) {
  uvec3 g = uvec3(clamp(ground * 31.5, 0.0, 63.0) + 0.5);
  uint all = g.r | (g.g << 6) | (g.b << 12) | (uint(h * 511.0 + 0.5) << 18) | (uTag << 27);
  return vec4(uvec4(all, all >> 8, all >> 16, all >> 24) & 255u) / 255.0;
}
vec4 unpack(vec4 p, out uint tag) {
  uvec4 b = uvec4(p * 255.0 + 0.5);
  uint all = b.r | (b.g << 8) | (b.b << 16) | (b.a << 24);
  tag = all >> 27;
  return vec4(vec3(uvec3(all, all >> 6, all >> 12) & 63u) / 31.5, float((all >> 18) & 511u) / 511.0);
}

void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  uint tag;
  vec4 under = texelFetch(uUnder, ip, 0), was = texelFetch(uKept, min(ip, textureSize(uKept, 0) - 1), 0), kept = unpack(was, tag);
  float more = texelFetch(uStroke, ip, 0).r;
  if (more <= 0.0) { PASSED }
  /* since heat left it: light that came over it stays, as long as it is faint; light that went says it was erased or covered */
  vec3 since = under.rgb - laid(kept.rgb, kept.a);
  float same = (tag == uTag && kept.a > 0.0 ? 1.0 : 0.0) * (1.0 - smoothstep(0.06, 0.3, length(min(since, 0.0)))) * (1.0 - smoothstep(0.3, 0.9, length(max(since, 0.0))));
  /* on: hotter than it was. anew: heat on what is there now */
  float on = min(1.0 - (1.0 - kept.a) * exp(-more), max(kept.a, uFull)), anew = min(1.0 - exp(-more), uFull);
  LAID
}`;
/* into the layer: the light, and how much of the ground under the layer it hides */
const FS_HUES = HUES.replace('PASSED', 'o = under; return;').replace('LAID', `
  o = vec4(mix(laid(under.rgb, anew), max(laid(kept.rgb, on) + since, 0.0), same), max(under.a, over(mix(anew, on, same))));`);
/* and what the layer remembers of it */
const FS_KEEP = HUES.replace('PASSED', 'o = was; return;').replace('LAID', `
  o = same > 0.5 ? pack(kept.rgb, on) : pack(under.rgb, anew);`);

/* ---------- 4. laying it ---------- */

/* how far from its line heat can be seen, in story pixels */
export function reachOf(stroke, R) {
  return Math.max(R * soft(FEEL_HEAT.wide, stroke) * soft(FEEL_HEAT.reach, stroke), 1.5);
}

export class Heat {
  constructor(renderer) {
    const gl = this.gl = renderer.gl;
    this.r = renderer;
    this.breath = renderer.program(VS, FS_BREATH);
    this.warm = renderer.program(VS_ALL, FS_WARM);
    this.hues = renderer.program(VS_ALL, FS_HUES);
    this.keep = renderer.program(VS_ALL, FS_KEEP);
    this.vao = gl.createVertexArray();
    this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
  }

  /* what the line has earned since last time, added to the stroke buffer */
  draw(stroke, run) {
    const gl = this.gl, R = this.r.radius(stroke), list = breaths(stroke, run, R), { p, u } = this.breath, F = FEEL_HEAT;
    if (!list.length) return;
    gl.useProgram(p);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uReach, reachOf(stroke, R));
    gl.uniform1f(u.uWide, Math.max(R * soft(F.wide, stroke), 0.7));
    gl.uniform1f(u.uEdge, soft(F.edge, stroke));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.r.stroke.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, list.length / 3);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  /* the stroke buffer's heat into a layer, over the layer as it was before the line. box: the part it can touch. of: the line's mark,
     which heat it is; a line without one is ember from before α1.2, laid as it always was. layer: the one that remembers its heat;
     landing: the line is laid for good, so it does */
  bake(t, under, box, of, layer, landing) {
    const gl = this.gl, keeps = landing && this.canKeep(layer);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(box[0], box[1], box[2], box[3]);
    [this.r.stroke, under, layer.warmth || this.none()].forEach((from, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, from && from.tex);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.r.vao);
    gl.viewport(0, 0, W, H);
    const tag = this.tagOf(layer, of || 'ember');
    if (of) this.pass(this.hues, t, of, tag);
    else this.ember(t);
    if (keeps) {                         /* an old line is remembered too, so new heat goes on from it */
      this.pass(this.keep, this.next, of || 'ember', tag);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.next.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, layer.warmth.fb);
      const to = [box[0], box[1], box[0] + box[2], box[1] + box[3]];
      gl.blitFramebuffer(...to, ...to, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.SCISSOR_TEST);
  }

  ember(t) {
    const gl = this.gl, { p, u } = this.warm, C = DB.heat.climb;
    gl.useProgram(p);
    gl.uniform1i(u.uStroke, 0);
    gl.uniform1i(u.uUnder, 1);
    gl.uniform2fv(u.uR, C.red);
    gl.uniform2fv(u.uG, C.green);
    gl.uniform2fv(u.uB, C.blue);
    gl.uniform3fv(u.uTop, DB.heat.top);
    gl.uniform1f(u.uFull, FEEL_HEAT.full);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* which of the layer's heats one is, from 1 to 31, in the order they came onto it. Past that the oldest number is used again */
  tagOf(layer, of) {
    const M = layer.warmth;
    if (!M) return 1;
    M.heats = M.heats || [];
    const at = M.heats.lastIndexOf(of), n = M.heats.length;
    if (at >= 0 && n - at <= 31) return 1 + at % 31;
    M.heats.push(of);
    return 1 + n % 31;
  }

  pass({ p, u }, into, of, tag) {
    const gl = this.gl;
    gl.useProgram(p);
    gl.uniform1i(u.uStroke, 0);
    gl.uniform1i(u.uUnder, 1);
    gl.uniform1i(u.uKept, 2);
    gl.uniform3fv(u['uWay[0]'], wayOf(of).flat());
    gl.uniform1f(u.uFull, FEEL_HEAT.full);
    gl.uniform1ui(u.uTag, tag);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* room for what a layer remembers, and for writing it beside itself first (it can't be read while it is written). A phone without
     that room: the layer's heat starts over with every line */
  canKeep(layer) {
    if (layer === this.r.scratch) return false;            /* a pen's swash: shown once, nothing goes over it */
    layer.warmth = layer.warmth || this.r.target('u8');    /* half the size of a layer */
    this.next = this.next || this.r.target('u8');
    return !!(layer.warmth && this.next);
  }

  /* a layer with no heat on it: one empty spot */
  none() {
    this.empty = this.empty || this.r.target(undefined, 1, 1);
    return this.empty;
  }
}
