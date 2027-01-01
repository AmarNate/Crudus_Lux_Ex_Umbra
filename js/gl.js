/* The renderer. Light is kept in 16-bit floating buffers so it can pile up past full brightness;
   it is bent softly toward near-white only at the very end, keeping its hue.
   Premultiplied colour does the light/matter split for free: light adds colour with no alpha,
   matter (pencil, mesh, shadow) covers what is under it, the eraser takes both away. */

import { DB, FEEL } from './db.js';
import { spineRadius, padFor } from './web.js';
import { VS_SHAPE, FS_SHAPE, BAKE_SHAPE } from './shapes.js';
import { Wet } from './wet.js';
import { Heat, reachOf } from './heat.js';
import { PhotoLight } from './photo.js';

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
uniform float uScale;   // a line drawn zoomed in (α0.4.2): its glow keeps its size on screen too
uniform int uGlow;
out vec4 o;
void main() {
  vec2 a = vSeg.xy, b = vSeg.zw, ab = b - a;
  float t = clamp(dot(vP - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float r = mix(vRad.x, vRad.y, t);
  float d = length(vP - (a + ab * t));
  float hard = 1.0 - smoothstep(r - 0.8, r + 0.8, d);
  if (uGlow == 1) {
    /* neon, measured off the IG pen: a white tube, colour held in a thin edge that stays a few
       pixels wide however big the pen gets, and a glow that grows only a little with size */
    float rim = clamp(r * 0.14, 0.6, 5.0);
    float inner = 1.0 - smoothstep(r - rim - 0.7, r - rim * 0.3, d);
    inner = max(inner, hard * (1.0 - smoothstep(0.4, 1.8, r)));   /* a hair-thin neon is a white thread */
    float x = clamp(d / max(r - rim, 0.5), 0.0, 1.0);
    float cen = sqrt(1.0 - x * x);   /* the tube is round: brightest along its centre line */
    float sig = (8.0 * uScale + 0.4 * r) * (0.4 + 1.3 * uSoft);
    float e = max(d - r, 0.0) / sig;
    float glow = exp(-e * e);
    o = vec4(hard, glow, inner, cen);
    return;
  }
  if (uGlow == 2) {   /* the mesh's spine: its body and the hairline band inside its edge */
    o = vec4(hard, clamp((r - d - 0.3) / 1.7, 0.0, 1.0), 0.0, 0.0);   /* depth inside the edge: MAX of it is the union's, so joints never ring */
    return;
  }
  float soft = 1.0 - smoothstep(r * (1.0 - 0.9 * uSoft), r * (1.0 + 1.2 * uSoft) + 0.8, d);
  float rc = r * 0.38;
  float core = 1.0 - smoothstep(rc - 0.6, rc + 0.6, d);
  o = vec4(hard, soft, core, 0.0);
}`;

/* the mesh's strands: one curved strand per instance (a, a pull point c, b; a radius at each end) */
const VS_STR = `#version 300 es
layout(location = 0) in vec4 aAC;    // a.x a.y c.x c.y
layout(location = 1) in vec4 aBR;    // b.x b.y ra rb
uniform vec2 uRes;
out vec2 vP;
flat out vec4 vAC;
flat out vec4 vBR;
void main() {
  vec2 a = aAC.xy, c = aAC.zw, b = aBR.xy;
  float e = max(aBR.z, aBR.w) + 2.0;
  vec2 lo = min(min(a, b), c) - e, hi = max(max(a, b), c) + e;
  vec2 C[6] = vec2[6](vec2(0.0, 0.0), vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, 1.0), vec2(1.0, 0.0), vec2(1.0, 1.0));
  vec2 p = mix(lo, hi, C[gl_VertexID]);
  vP = p; vAC = aAC; vBR = aBR;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

/* coverage of one strand (silk thins toward where it attaches), and a hairline band just inside its edge */
const FS_STR = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vAC;
flat in vec4 vBR;
out vec4 o;
vec2 bez(float t) { vec2 a = vAC.xy, c = vAC.zw, b = vBR.xy; float u = 1.0 - t; return u * u * a + 2.0 * u * t * c + t * t * b; }
void main() {
  float best = 1e9, bt = 0.0;
  vec2 q0 = bez(0.0);
  for (int i = 1; i <= 12; i++) {
    float t1 = float(i) / 12.0;
    vec2 q1 = bez(t1), d = q1 - q0;
    float h = clamp(dot(vP - q0, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
    float dist = length(vP - q0 - d * h);
    if (dist < best) { best = dist; bt = t1 - (1.0 - h) / 12.0; }
    q0 = q1;
  }
  float r = mix(vBR.z, vBR.w, bt) * mix(0.65, 1.0, sin(3.14159 * bt));
  float rr = max(r, 0.35);
  float cov = (1.0 - smoothstep(rr - 0.75, rr + 0.75, best)) * min(1.0, r / 0.35);
  float band = cov * (1.0 - smoothstep(0.3, 2.0, rr - best)) * smoothstep(1.2, 3.2, rr);   /* only strands wide enough to have an edge catch light */
  o = vec4(0.0, 0.0, band, cov);
}`;

/* lays one finished stroke (from the stroke buffer) into a layer, per tool */
const FS_BAKE = `#version 300 es
precision highp float;
uniform sampler2D uStroke;
uniform sampler2D uUnder;   // the layer as it was before this stroke (what the mesh's strands can catch)
uniform float uCatch, uSpineK;
uniform int uTool;        // 0 pencil, 1 glow, 2 mesh, 3 shadow, 4 eraser, 5 blend
uniform vec3 uColor;
uniform vec3 uCore;       // the glow pen's core colour (α0.4, the light pen); used when uCoreOn is 1
uniform int uCoreOn;
uniform float uOp, uSoft, uSeed, uSize, uCoreK, uHaloK, uRimK, uGlowAmp;
uniform vec2 uRes;
uniform int uShape;       // 1 when the stroke is a ball or a hexagon (α0.5, js/shapes.js)
out vec4 o;
${BAKE_SHAPE}
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uStroke, ip, 0);
  if (uShape == 1) {
    o = uTool == 1 ? layGlow(s) : laySolid(s);
    return;
  }
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  if (uTool == 1) {
    /* the mass is a glass tube: white along its centre line, tinted toward the edge as the glass turns away,
       a crisp colour edge, a tight glow hugging it, and a barely-there wide halo feathering into black */
    float edge = s.r * (1.0 - s.b);
    float outside = 1.0 - s.r;
    float wide = max(pow(max(s.g, 1e-12), 0.16) - 0.25, 0.0) / 0.75;   /* ends while the glow is still a normal half-float: no ring on phones that flush tiny values */
    float tintEdge = mix(0.6, 0.22, smoothstep(10.0, 90.0, uSize));
    vec3 white = mix(uColor, vec3(1.0), mix(tintEdge, 0.97, s.a));
    if (uCoreOn == 1) {
      /* the light pen (α0.4, after Instagram's): the core is his own colour and covers what lies under it, so a dark
         core still gives off the pen's coloured edge and glow */
      vec3 glow = uColor * (uRimK * edge + uGlowAmp * outside * (uHaloK * s.g + 0.1 * wide));
      float cover = uOp * s.b;
      o = vec4(uOp * glow + uCore * cover, cover);
    } else {
      vec3 light = uOp * (uColor * (uRimK * edge + uGlowAmp * outside * (uHaloK * s.g + 0.1 * wide)) + white * uCoreK * s.b * mix(0.8, 1.0, s.a));
      o = vec4(light, 0.0);
    }
  } else if (uTool == 0) {
    float a = uOp * mix(s.r, s.g, uSoft);   /* softness (α0.4.1); at zero it is the hard edge exactly as before */
    o = vec4(uColor * a, a);
  } else if (uTool == 2) {
    /* every strand is see-through by the opacity; where strands cross they stack darker */
    float n = s.a + s.r;
    float a = 1.0 - pow(1.0 - clamp(uOp, 0.02, 0.98), n);
    float edge = clamp(max(s.b, s.r * (1.0 - s.g) * uSpineK), 0.0, 1.0);
    vec3 under = min(texelFetch(uUnder, ip, 0).rgb, vec3(1.6));
    o = vec4(uColor * a + under * edge * uCatch * 1.2 * a, a);
  } else if (uTool == 5) {
    /* the blend brush as it was from α0.4.2 to α0.8, kept only so lines from then look the same (js/wet.js lays the new ones):
       under the brush the layer melts into a blur of itself, so two colours meeting there become a gradient; the strength (opacity) says how far, the softness how gently it fades into what it leaves */
    float a = uOp * mix(s.r, s.g, uSoft);
    vec4 here = texelFetch(uUnder, ip, 0);
    if (a <= 0.0) { o = here; return; }
    float R = clamp(uSize * 0.42, 2.0, 48.0);
    ivec2 hi = ivec2(uRes) - 1;
    vec4 acc = here;
    for (int i = 0; i < 31; i++) {
      float f = (float(i) + 0.5) / 31.0;
      float ang = float(i) * 2.39996 + uSeed * 6.2832 + fract(sin(dot(vec2(ip), vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;   /* turned per pixel: no ghost copies */
      vec2 d = vec2(cos(ang), sin(ang)) * sqrt(f) * R;
      acc += texelFetch(uUnder, clamp(ip + ivec2(round(d)), ivec2(0), hi), 0);
    }
    o = mix(here, acc / 32.0, a);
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
uniform vec3 uView;      // the zoom (α0.4.2): z, and the piece point at the view's top left (story px, y down)
uniform vec2 uSize;
${SHOULDER}
out vec4 o;
vec4 at(ivec2 i) { return texelFetch(uTex, clamp(i, ivec2(0), ivec2(uSize) - 1), 0); }
void main() {
  vec4 c;
  if (uView.x <= 1.0) c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0);   // the whole piece: one pixel each, as always
  else {
    vec2 q = uView.yz + vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uView.x;
    vec2 t = vec2(q.x, uSize.y - q.y) - 0.5;
    ivec2 i = ivec2(floor(t));
    vec2 f = fract(t);
    c = mix(mix(at(i), at(i + ivec2(1, 0)), f.x), mix(at(i + ivec2(0, 1)), at(i + ivec2(1, 1)), f.x), f.y);
  }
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

/* one pixel of the picture as drawn, for the colour scoop */
const FS_PICK = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform ivec2 uAt;
${SHOULDER}
out vec4 o;
void main() { o = vec4(shoulder(max(texelFetch(uTex, uAt, 0).rgb, 0.0)), 1.0); }`;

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
      shape: this.program(VS_SHAPE, FS_SHAPE),
      bake: this.program(VS_FULL, FS_BAKE),
      copy: this.program(VS_FULL, FS_COPY),
      present: this.program(VS_FULL, FS_PRESENT),
      exp: this.program(VS_FULL, FS_EXPORT),
      thumb: this.program(VS_FULL, FS_THUMB),
      str: this.program(VS_STR, FS_STR),
      pick: this.program(VS_FULL, FS_PICK)
    };
    this.vao = gl.createVertexArray();
    this.segVao = gl.createVertexArray();
    this.segBuf = gl.createBuffer();
    gl.bindVertexArray(this.segVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.strVao = gl.createVertexArray();
    this.strBuf = gl.createBuffer();
    gl.bindVertexArray(this.strVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.stroke = this.target();
    this.scratch = this.target();
    this.comp = this.target();
    this.wet = new Wet(this);     /* the blend brush's paint (α0.9) */
    this.heat = new Heat(this);   /* the heat pen (α1.0) */
    this.photo = new PhotoLight(this);   /* the photo he draws over (α1.1) */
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

  /* a 16-bit floating render target, at story size unless told */
  target(fmt, w = W, h = H) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (fmt === 'u8') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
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

  free(t) {
    if (!t) return;
    this.gl.deleteFramebuffer(t.fb);
    this.gl.deleteTexture(t.tex);
    this.free(t.warmth);                /* what it remembers of its heat (α1.2) */
  }

  clear(t, c) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(c[0], c[1], c[2], c[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (t && t.warmth) {
      this.clear(t.warmth, [0, 0, 0, 0]);
      t.warmth.heats = [];
    }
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

  /* a line drawn zoomed in carries its zoom (α0.4.2, his pick: "same size on screen"): its radius in the piece is the
     screen size divided by the zoom; lines without one are as they always were */
  radius(stroke) {
    if (stroke.tip && stroke.rad) return stroke.rad;      /* a shape keeps its own (α0.5) */
    const [a, b] = DB.sizeRange;
    const r = a * Math.pow(b / a, stroke.size);
    /* zoomed in, never thinner than the hair the piece can still hold (thinner would only turn see-through) */
    return stroke.scale ? Math.max(a, r * stroke.scale) : r;
  }

  /* the reach of a stroke's soft profile past its radius */
  pad(stroke, r) {
    if (DB.flat.includes(stroke.tip)) return 2 + 0.34 * r * stroke.softness;   /* a flat one blurs past its edge (α0.6) */
    if (stroke.tip && stroke.tool !== 'glow') return 2;   /* a pencil shape feathers inward: nothing past its edge */
    if (stroke.tool === 'glow') return (8 * (stroke.scale || 1) + 0.4 * r) * (0.4 + 1.3 * stroke.softness) * 3.2 + 2;
    if (stroke.tool === 'mesh') return padFor(this.radius(stroke));
    if (stroke.tool === 'heat') return reachOf(stroke, r) - r;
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
    if (stroke.wet) return;     /* wet paint is laid straight into the layer, touch by touch (α0.9) */
    if (stroke.tip) {
      this.drawShape(stroke);
      return;
    }
    if (stroke.tool === 'heat') {
      this.drawHeat(stroke);
      return;
    }
    const gl = this.gl, pts = stroke.pts, w = stroke.w;
    const nPts = pts.length / 2;
    to = Math.min(to ?? nPts - 1, nPts - 1);
    if (nPts === 1 && from === 0) { from = 0; to = 1; }
    const n = Math.max(0, to - from);
    if (!n) return;
    const r = stroke.tool === 'mesh' ? spineRadius(this.radius(stroke)) : this.radius(stroke);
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
    /* the spine of a mesh needs no reach past itself (its strands have their own quads) */
    gl.uniform1f(u.uPad, stroke.tool === 'mesh' ? 2 : this.pad(stroke, r));
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1f(u.uScale, stroke.scale || 1);
    gl.uniform1i(u.uGlow, stroke.tool === 'glow' ? 1 : stroke.tool === 'mesh' ? 2 : 0);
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

  /* the heat a line has earned into the stroke buffer (α1.0). A line under the finger keeps its place in `run`; a kept one is laid
     whole */
  drawHeat(stroke) {
    this.heat.draw(stroke, stroke.run || {});
    const bx = this.box(stroke);
    this.lastBox = this.lastBox ? unionBox(this.lastBox, bx) : bx;
  }

  /* a ball or a hexagon into the stroke buffer (α0.5) */
  drawShape(stroke) {
    const gl = this.gl, { p, u } = this.p.shape, r = this.radius(stroke);
    gl.useProgram(p);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform2f(u.uAt, stroke.pts[0], stroke.pts[1]);
    gl.uniform1f(u.uReach, r + this.pad(stroke, r) + 2);
    gl.uniform1f(u.uR, r);
    gl.uniform1f(u.uTurn, stroke.turn || 0);
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1f(u.uScale, stroke.scale || 1);
    gl.uniform1i(u.uTip, DB.tips.indexOf(stroke.tip));
    gl.uniform1f(u.uRim, stroke.rim || 0);
    gl.uniform1i(u.uGlow, stroke.tool === 'glow' ? 1 : 0);
    gl.uniform1i(u.uCoreOn, stroke.core ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stroke.fb);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    const bx = this.box(stroke);
    this.lastBox = this.lastBox ? unionBox(this.lastBox, bx) : bx;
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  /* draws strands [from, to) of a mesh stroke: the body by MAX, the stacking count added up */
  drawStrands(stroke, from, to) {
    const st = stroke.strands; if (!st) return;
    const total = st.length / 8;
    to = Math.min(to ?? total, total);
    const n = Math.max(0, to - (from || 0));
    if (!n) return;
    const gl = this.gl;
    const data = new Float32Array(st.slice((from || 0) * 8, to * 8));
    const { p, u } = this.p.str;
    gl.useProgram(p);
    gl.uniform2f(u.uRes, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stroke.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquationSeparate(gl.MAX, gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    const bx = this.box(stroke);
    this.lastBox = this.lastBox ? unionBox(this.lastBox, bx) : bx;
    gl.bindVertexArray(this.strVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strBuf);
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
  bake(stroke, t, under) {
    if (stroke.wet) {
      this.layWet(stroke, t);
      return;
    }
    const gl = this.gl, landing = !under;      /* under given: a line still under the finger, shown but not laid */
    const b = this.box(stroke);
    if (['mesh', 'blend', 'heat'].includes(stroke.tool) && !under) {
      /* the strands can catch the light already on the layer: set it aside first (never read what is being written) */
      if (!this.below) { this.below = this.target(); this.above = this.target(); }
      /* the blend reads around each pixel as far as its melt reaches: set that much aside too */
      const m = stroke.tool === 'blend' ? 50 : 0;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(b[0] - m, b[1] - m, b[2] + 2 * m, b[3] + 2 * m);
      this.copyInto(t, this.below, false);
      under = this.below;
    }
    if (stroke.tool === 'heat') {
      this.heat.bake(t, under, b, stroke.heat, landing ? t : under, landing);
      return;
    }
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(b[0], b[1], b[2], b[3]);
    const { p, u } = this.p.bake;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stroke.tex);
    gl.uniform1i(u.uStroke, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (under || this.stroke).tex);
    gl.uniform1i(u.uUnder, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uCatch, stroke.catch || 0);
    { const sr = spineRadius(this.radius(stroke)), q = Math.max(0, Math.min(1, (sr - 1.2) / 2)); gl.uniform1f(u.uSpineK, q * q * (3 - 2 * q)); }
    const tools = { pencil: 0, glow: 1, mesh: 2, shadow: 3, eraser: 4, blend: 5 };
    gl.uniform1i(u.uTool, tools[stroke.tool]);
    gl.uniform1i(u.uShape, stroke.tip ? 1 : 0);
    const c = hex3(stroke.color);
    gl.uniform3fv(u.uColor, c);
    const coreOn = stroke.tool === 'glow' && !!stroke.core;
    gl.uniform1i(u.uCoreOn, coreOn ? 1 : 0);
    gl.uniform3fv(u.uCore, coreOn ? hex3(stroke.core) : [1, 1, 1]);
    gl.uniform1f(u.uOp, stroke.opacity);
    gl.uniform1f(u.uSoft, stroke.softness);
    gl.uniform1f(u.uSeed, stroke.seed);
    gl.uniform1f(u.uSize, this.radius(stroke) * 2);
    gl.uniform1f(u.uCoreK, FEEL.glowCore);
    gl.uniform1f(u.uHaloK, FEEL.glowHalo);
    gl.uniform1f(u.uRimK, FEEL.glowRim);
    /* a hair-thin neon keeps a faint glow, not a fuzzy band wider than itself */
    const rr = this.radius(stroke);
    gl.uniform1f(u.uGlowAmp, 0.45 + 0.55 * Math.min(1, rr / 4));
    gl.uniform2f(u.uRes, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    if (stroke.tool === 'glow' && stroke.core) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   /* a light pen's core covers */
    else if (stroke.tool === 'glow') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    else if (stroke.tool === 'eraser') gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else if (stroke.tool === 'blend') gl.disable(gl.BLEND);   /* the blend writes the melted layer itself */
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }

  /* a whole line of the blend brush into a layer (α0.9): the layer as it was is set aside, then the touches */
  layWet(stroke, t) {
    if (!this.below) {
      this.below = this.target();
      this.above = this.target();
    }
    const gl = this.gl, b = this.box(stroke), m = 20;     /* m: the slits are read this far out at most */
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(b[0] - m, b[1] - m, b[2] + 2 * m, b[3] + 2 * m);
    this.copyInto(t, this.below, false);
    gl.disable(gl.SCISSOR_TEST);
    this.wet.lay(stroke, { n: 0 }, t, this.below);
  }

  /* the blend brush under his hand (α0.9): the layer is copied once as the line begins, and each frame lays only the new touches */
  liveWet(stroke, L) {
    const gl = this.gl;
    gl.disable(gl.SCISSOR_TEST);
    if (!stroke.run) {
      stroke.run = { n: 0 };
      this.copyInto(L.t, this.scratch, false);
    }
    this.wet.lay(stroke, stroke.run, this.scratch, L.t);
  }

  /* draws a whole stroke into a layer (used when replaying) */
  paintStroke(stroke, t) {
    this.beginStroke();
    this.drawSegments(stroke, 0);
    this.drawStrands(stroke, 0);
    this.bake(stroke, t);
  }

  /* a few strokes alone, as see-through pixels, w by h: what the pen lays right now, by the pen's own light (α0.5; a whole
     swash of it since α0.6). Their points are counted from the top left of a w by h picture */
  sample(strokes, w, h) {
    const gl = this.gl;
    this.clear(this.scratch, [0, 0, 0, 0]);
    for (const s of strokes) {
      const at = Object.assign({}, s, { pts: s.pts.map((v, i) => (i % 2 ? v + H - h : v)) });
      if (at.strands) at.strands = s.strands.map((v, i) => ([1, 3, 5].includes(i % 8) ? v + H - h : v));
      this.paintStroke(at, this.scratch);
    }
    this.copyInto(this.scratch, this.comp, false);
    const px = this.readPicture(true, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px;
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

  /* layers bottom to top over the background. opts.photo: the photo lying on it, as Photo.lie() tells it (α1.1) */
  compose(layers, bg, opts = {}) {
    const c = bg ? hex3(bg) : [0, 0, 0];
    this.clear(this.comp, [c[0], c[1], c[2], bg ? 1 : 0]);
    if (opts.photo) this.photo.draw(this.comp, opts.photo);
    for (const L of layers) {
      if (!L.visible && !opts.ignoreVisibility) continue;
      if (opts.only && L.id !== opts.only) continue;
      if (opts.skipSketch && L.sketch) continue;
      this.copyInto(L.t, this.comp, true);
    }
  }

  /* when a finger goes down: what lies under and over the layer being drawn on is set aside once */
  beginLive(layers, bg, activeId, photo) {
    if (!this.below) { this.below = this.target(); this.above = this.target(); }
    const c = bg ? hex3(bg) : [0, 0, 0];
    this.clear(this.below, [c[0], c[1], c[2], bg ? 1 : 0]);
    if (photo) this.photo.draw(this.below, photo);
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
      if (stroke.wet) this.liveWet(stroke, L);
      else {
        this.copyInto(L.t, this.scratch, false);
        gl.enable(gl.SCISSOR_TEST);
        this.bake(stroke, this.scratch, L.t);
      }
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
    const v = this.view || { z: 1, x: 0, y: 0 };
    gl.uniform3f(u.uView, v.z, v.x, v.y);
    gl.uniform2f(u.uSize, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* the colour of one story pixel of the composite, as 0-255 rgb */
  pick(x, y) {
    const gl = this.gl;
    if (!this.pickT) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.pickT = { tex, fb };
    }
    const { p, u } = this.p.pick;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.comp.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2i(u.uAt, Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, H - 1 - Math.floor(y))));
    gl.uniform1f(u.uKnee, FEEL.shoulderKnee);
    gl.uniform1f(u.uTop, DB.nearWhite);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickT.fb);
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [px[0], px[1], px[2]];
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

  /* the composite turned into 8-bit pixels, top row first. seeThrough keeps light as coverage. wide, high: only that much of
     the bottom left */
  readPicture(seeThrough, wide, high) {
    const gl = this.gl, w = wide || W, h = high || H;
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
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    this.free(out);
    /* GL rows run bottom-up; a picture runs top-down */
    const flipped = new Uint8ClampedArray(w * h * 4), row = w * 4;
    for (let y = 0; y < h; y++) flipped.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    return flipped;
  }
}

export { W as STORY_W, H as STORY_H };
