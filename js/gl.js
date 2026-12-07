/* The renderer. Light is kept in 16-bit floating buffers so it can pile up past full brightness;
   it is bent softly toward near-white only at the very end, keeping its hue.
   Premultiplied colour does the light/matter split for free: light adds colour with no alpha,
   matter (pencil, mesh, shadow) covers what is under it, the eraser takes both away. */

import { DB, FEEL } from './db.js';

const W = DB.story.w, H = DB.story.h;

const VS_FULL = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/* one instanced quad per segment of a stroke, in story pixels (y down) */
const VS_SEG = `#version 300 es
layout(location = 0) in vec4 aSeg;   // a.x a.y b.x b.y
layout(location = 1) in vec2 aRad;   // radius at a, radius at b
uniform vec2 uRes;
uniform float uPad;                  // how far past the radius the light can reach
out vec2 vP;
flat out vec4 vSeg;
flat out vec2 vRad;
void main() {
  vec2 a = aSeg.xy, b = aSeg.zw;
  vec2 d = b - a;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);
  float ext = max(aRad.x, aRad.y) + uPad + 2.0;
  vec2 C[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
  vec2 k = C[gl_VertexID];
  vec2 p = (k.x < 0.0 ? a - dir * ext : b + dir * ext) + perp * ext * k.y;
  vP = p;
  vSeg = aSeg;
  vRad = aRad;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

/* writes three profiles of the stroke into the stroke buffer, blended by MAX so overlaps never bead:
   r = the hard body, g = the soft profile (glow or muted edge), b = the inner core */
const FS_SEG = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vSeg;
flat in vec2 vRad;
uniform float uSoft;
uniform int uGlow;
out vec4 o;
void main() {
  vec2 a = vSeg.xy, b = vSeg.zw, ab = b - a;
  float t = clamp(dot(vP - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float r = mix(vRad.x, vRad.y, t);
  float d = length(vP - (a + ab * t));
  float hard = 1.0 - smoothstep(r - 0.8, r + 0.8, d);
  float soft;
  if (uGlow == 1) {
    float sig = r * (0.35 + 1.5 * uSoft) + 1.0;
    float e = max(d - r * 0.6, 0.0) / sig;
    soft = exp(-e * e);
  } else {
    soft = 1.0 - smoothstep(r * (1.0 - 0.9 * uSoft), r * (1.0 + 1.2 * uSoft) + 0.8, d);
  }
  float rc = r * 0.38;
  float core = 1.0 - smoothstep(rc - 0.6, rc + 0.6, d);
  o = vec4(hard, soft, core, 1.0);
}`;

/* lays one finished stroke (from the stroke buffer) into a layer, per tool */
const FS_BAKE = `#version 300 es
precision highp float;
uniform sampler2D uStroke;
uniform int uTool;        // 0 pencil, 1 glow, 2 mesh, 3 shadow, 4 eraser
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOp, uSoft, uSeed, uSize, uCoreK, uHaloK;
uniform vec2 uRes;
out vec4 o;
float strands(vec2 p) {
  float sp = clamp(uSize * 0.3, 6.0, 18.0);
  float th = 1.6 + uSize * 0.03;
  float m = 0.0;
  for (int i = 0; i < 3; i++) {
    float ang = uSeed * 6.2831 + float(i) * 1.047 + 0.31 * sin(uSeed * 17.0 + float(i));
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 perp = vec2(-dir.y, dir.x);
    float u = dot(p, dir) / sp + 0.35 * sin(dot(p, perp) / (sp * 2.3) + uSeed * 40.0 + float(i) * 2.0);
    float dd = abs(fract(u + 0.5) - 0.5) * sp;
    m = max(m, 1.0 - smoothstep(th * 0.5 - 0.5, th * 0.5 + 0.5, dd));
  }
  return m;
}
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uStroke, ip, 0);
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  if (uTool == 1) {
    vec3 light = uOp * (uColor * (uHaloK * s.g + 0.35 * s.r) + uCore * uCoreK * s.b);
    o = vec4(light, 0.0);
  } else if (uTool == 0) {
    float a = uOp * s.r;
    o = vec4(uColor * a, a);
  } else if (uTool == 2) {
    float cover = mix(s.r, s.g, 0.5);
    float a = strands(p) * cover * mix(0.6, 1.0, uOp);
    vec3 c = uColor * mix(0.08, 1.0, uOp * uOp);   // a low opacity is a dark cage; a high one a shinier strand
    o = vec4(c * a, a);
  } else if (uTool == 3) {
    float a = uOp * mix(s.r, s.g, uSoft);
    o = vec4(0.0, 0.0, 0.0, a);
  } else {
    float a = uOp * mix(s.r, s.g, uSoft);
    o = vec4(0.0, 0.0, 0.0, a);
  }
}`;

const FS_COPY = `#version 300 es
precision highp float;
uniform sampler2D uTex;
out vec4 o;
void main() { o = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0); }`;

/* bright light bends toward near-white without losing its hue (Frequency Realism: never clip to white) */
const SHOULDER = `
uniform float uKnee, uTop;
vec3 shoulder(vec3 c) {
  float m = max(max(c.r, c.g), c.b);
  if (m <= uKnee) return c;
  float span = uTop - uKnee;
  float nm = uKnee + span * (1.0 - exp(-(m - uKnee) / span));
  return c * (nm / m);
}`;

const FS_PRESENT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uBright;
${SHOULDER}
out vec4 o;
void main() {
  vec4 c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0);
  o = vec4(shoulder(max(c.rgb, 0.0)) * uBright, 1.0);
}`;

/* the saved picture: as drawn (on the background), on black, or see-through (light turned into coverage) */
const FS_EXPORT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform int uMode;        // 0 opaque as composed, 1 see-through
${SHOULDER}
out vec4 o;
void main() {
  vec4 c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0);
  vec3 rgb = shoulder(max(c.rgb, 0.0));
  if (uMode == 0) { o = vec4(rgb, 1.0); return; }
  float a = clamp(max(c.a, max(max(rgb.r, rgb.g), rgb.b)), 0.0, 1.0);
  o = a > 0.0 ? vec4(min(rgb / a, vec3(uTop)), a) : vec4(0.0);
}`;

const FS_THUMB = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
${SHOULDER}
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 px = 1.0 / vec2(textureSize(uTex, 0));
  vec4 c = 0.25 * (texture(uTex, uv + px * vec2(-2.0, -2.0)) + texture(uTex, uv + px * vec2(2.0, -2.0)) + texture(uTex, uv + px * vec2(-2.0, 2.0)) + texture(uTex, uv + px * vec2(2.0, 2.0)));
  o = vec4(shoulder(max(c.rgb, 0.0)), 1.0);
}`;

function unionBox(a, b) {
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]);
  return [x0, y0, Math.max(a[0] + a[2], b[0] + b[2]) - x0, Math.max(a[1] + a[3], b[1] + b[3]) - y0];
}

function hex3(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W; canvas.height = H;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('This phone browser has no WebGL 2.');
    this.gl = gl;
    this.half = !!gl.getExtension('EXT_color_buffer_half_float') || !!gl.getExtension('EXT_color_buffer_float');
    if (!this.half) throw new Error('This browser cannot keep light in floating buffers.');
    this.p = {
      seg: this.program(VS_SEG, FS_SEG),
      bake: this.program(VS_FULL, FS_BAKE),
      copy: this.program(VS_FULL, FS_COPY),
      present: this.program(VS_FULL, FS_PRESENT),
      exp: this.program(VS_FULL, FS_EXPORT),
      thumb: this.program(VS_FULL, FS_THUMB)
    };
    this.vao = gl.createVertexArray();
    this.segVao = gl.createVertexArray();
    this.segBuf = gl.createBuffer();
    gl.bindVertexArray(this.segVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.stroke = this.target();
    this.scratch = this.target();
    this.comp = this.target();
    this.bright = 1;
  }

  program(vs, fs) {
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }

  /* a 16-bit floating render target at story size */
  target(fmt) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (fmt === 'u8') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); return null; }
    const t = { tex, fb };
    this.clear(t, [0, 0, 0, 0]);
    return t;
  }

  free(t) { if (!t) return; this.gl.deleteFramebuffer(t.fb); this.gl.deleteTexture(t.tex); }

  clear(t, c) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(c[0], c[1], c[2], c[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /* how many story-size layers this phone can hold, under the cap. Allocated, then freed straight away. */
  measureCeiling(cap) {
    const held = [];
    for (let i = 0; i < cap + 3; i++) {
      const t = this.target();
      if (!t || this.gl.getError() !== this.gl.NO_ERROR) { this.free(t); break; }
      held.push(t);
    }
    const n = held.length;
    held.forEach(t => this.free(t));
    /* keep room for the two buffers set aside while drawing (under and over the layer drawn on) */
    return Math.max(1, Math.min(cap, n - 2));
  }

  radius(stroke) { const [a, b] = DB.sizeRange; return a * Math.pow(b / a, stroke.size); }

  /* the reach of a stroke's soft profile past its radius */
  pad(stroke, r) {
    if (stroke.tool === 'glow') return (r * (0.35 + 1.5 * stroke.softness) + 1) * 3.2 + r * 0.6;
    return r * 1.2 * stroke.softness + 2;
  }

  beginStroke() {
    const gl = this.gl, b = this.lastBox;
    if (b) { gl.enable(gl.SCISSOR_TEST); gl.scissor(b[0], b[1], b[2], b[3]); }
    this.clear(this.stroke, [0, 0, 0, 0]);
    gl.disable(gl.SCISSOR_TEST);
    this.lastBox = null;
  }

  /* draws segments [from, to) of a stroke into the stroke buffer */
  drawSegments(stroke, from, to) {
    const gl = this.gl, pts = stroke.pts, w = stroke.w;
    const nPts = pts.length / 2;
    to = Math.min(to ?? nPts - 1, nPts - 1);
    if (nPts === 1 && from === 0) { from = 0; to = 1; }
    const n = Math.max(0, to - from);
    if (!n) return;
    const r = this.radius(stroke);
    const data = new Float32Array(n * 6);
    for (let k = 0; k < n; k++) {
      const i = from + k, j = Math.min(i + 1, nPts - 1);
      data[k * 6] = pts[i * 2]; data[k * 6 + 1] = pts[i * 2 + 1];
      data[k * 6 + 2] = pts[j * 2]; data[k * 6 + 3] = pts[j * 2 + 1];
      data[k * 6 + 4] = r * (w ? w[i] : 1); data[k * 6 + 5] = r * (w ? w[j] : 1);
    }
    const { p, u } = this.p.seg;
    gl.useProgram(p);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uPad, this.pad(stroke, r));
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1i(u.uGlow, stroke.tool === 'glow' ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stroke.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    /* remember how far this stroke has reached, so the next one only clears that much */
    const bx = this.box(stroke);
    this.lastBox = this.lastBox ? unionBox(this.lastBox, bx) : bx;
    gl.bindVertexArray(this.segVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.bindVertexArray(null);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
  }

  /* the part of the story a stroke can touch, in GL pixels (y up) */
  box(stroke) {
    const pts = stroke.pts, r = this.radius(stroke), pad = this.pad(stroke, r) + r + 4;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]);
      y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
    }
    const gx0 = Math.max(0, Math.floor(x0 - pad)), gx1 = Math.min(W, Math.ceil(x1 + pad));
    const gy0 = Math.max(0, Math.floor(H - (y1 + pad))), gy1 = Math.min(H, Math.ceil(H - (y0 - pad)));
    return [gx0, gy0, Math.max(0, gx1 - gx0), Math.max(0, gy1 - gy0)];
  }

  /* lays the stroke buffer into a target with the stroke's own blend */
  bake(stroke, t) {
    const gl = this.gl;
    const b = this.box(stroke);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(b[0], b[1], b[2], b[3]);
    const { p, u } = this.p.bake;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stroke.tex);
    gl.uniform1i(u.uStroke, 0);
    const tools = { pencil: 0, glow: 1, mesh: 2, shadow: 3, eraser: 4 };
    gl.uniform1i(u.uTool, tools[stroke.tool]);
    const c = hex3(stroke.color);
    gl.uniform3fv(u.uColor, c);
    gl.uniform3fv(u.uCore, c.map(v => v + (1 - v) * 0.62));
    gl.uniform1f(u.uOp, stroke.opacity);
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1f(u.uSeed, stroke.seed);
    gl.uniform1f(u.uSize, this.radius(stroke) * 2);
    gl.uniform1f(u.uCoreK, FEEL.glowCore);
    gl.uniform1f(u.uHaloK, FEEL.glowHalo);
    gl.uniform2f(u.uRes, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    if (stroke.tool === 'glow') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    else if (stroke.tool === 'eraser') gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }

  /* draws a whole stroke into a layer (used when replaying) */
  paintStroke(stroke, t) {
    this.beginStroke();
    this.drawSegments(stroke, 0);
    this.bake(stroke, t);
  }

  copyInto(src, dst, blend) {
    const gl = this.gl;
    const { p, u } = this.p.copy;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(u.uTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, W, H);
    if (blend) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /* layers bottom to top over the background */
  compose(layers, bg, opts = {}) {
    const c = bg ? hex3(bg) : [0, 0, 0];
    this.clear(this.comp, [c[0], c[1], c[2], bg ? 1 : 0]);
    for (const L of layers) {
      if (!L.visible && !opts.ignoreVisibility) continue;
      if (opts.only && L.id !== opts.only) continue;
      if (opts.skipSketch && L.sketch) continue;
      this.copyInto(L.t, this.comp, true);
    }
  }

  /* when a finger goes down: what lies under and over the layer being drawn on is set aside once */
  beginLive(layers, bg, activeId) {
    if (!this.below) { this.below = this.target(); this.above = this.target(); }
    const c = bg ? hex3(bg) : [0, 0, 0];
    this.clear(this.below, [c[0], c[1], c[2], bg ? 1 : 0]);
    this.clear(this.above, [0, 0, 0, 0]);
    let seen = false;
    this.liveLayer = null;
    for (const L of layers) {
      if (L.id === activeId) { seen = true; this.liveLayer = L; continue; }
      if (!L.visible) continue;
      this.copyInto(L.t, seen ? this.above : this.below, true);
    }
    this.liveBox = null;
  }

  /* each frame while drawing: only the part the stroke has reached is rebuilt */
  composeLive(stroke) {
    const gl = this.gl, L = this.liveLayer;
    const b = this.box(stroke);
    this.liveBox = this.liveBox ? unionBox(this.liveBox, b) : b;
    const k = this.liveBox;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(k[0], k[1], k[2], k[3]);
    this.copyInto(this.below, this.comp, false);
    gl.enable(gl.SCISSOR_TEST);
    if (L && L.visible !== false) {
      this.copyInto(L.t, this.scratch, false);
      gl.enable(gl.SCISSOR_TEST);
      this.bake(stroke, this.scratch);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(k[0], k[1], k[2], k[3]);
      this.copyInto(this.scratch, this.comp, true);
      gl.enable(gl.SCISSOR_TEST);
    }
    this.copyInto(this.above, this.comp, true);
    gl.disable(gl.SCISSOR_TEST);
  }

  present() {
    const gl = this.gl;
    const { p, u } = this.p.present;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.comp.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform1f(u.uBright, this.bright);
    gl.uniform1f(u.uKnee, FEEL.shoulderKnee);
    gl.uniform1f(u.uTop, DB.nearWhite);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* a small picture of the composite, for the layer rows */
  thumb(tw, th) {
    const gl = this.gl;
    if (!this.thumbT || this.thumbT.w !== tw) {
      if (this.thumbT) { gl.deleteFramebuffer(this.thumbT.fb); gl.deleteTexture(this.thumbT.tex); }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.thumbT = { tex, fb, w: tw, h: th };
    }
    const { p, u } = this.p.thumb;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.comp.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uSize, tw, th);
    gl.uniform1f(u.uKnee, FEEL.shoulderKnee);
    gl.uniform1f(u.uTop, DB.nearWhite);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.thumbT.fb);
    gl.viewport(0, 0, tw, th);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, this.comp.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const px = new Uint8Array(tw * th * 4);
    gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const out = new Uint8ClampedArray(tw * th * 4), row = tw * 4;
    for (let y = 0; y < th; y++) out.set(px.subarray((th - 1 - y) * row, (th - y) * row), y * row);
    return out;
  }

  /* the composite turned into 8-bit pixels, top row first. seeThrough keeps light as coverage */
  readPicture(seeThrough) {
    const gl = this.gl;
    const out = this.target('u8');
    const { p, u } = this.p.exp;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.comp.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform1i(u.uMode, seeThrough ? 1 : 0);
    gl.uniform1f(u.uKnee, FEEL.shoulderKnee);
    gl.uniform1f(u.uTop, DB.nearWhite);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.free(out);
    /* GL rows run bottom-up; a picture runs top-down */
    const flipped = new Uint8ClampedArray(W * H * 4), row = W * 4;
    for (let y = 0; y < H; y++) flipped.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row);
    return flipped;
  }
}

export { W as STORY_W, H as STORY_H };
