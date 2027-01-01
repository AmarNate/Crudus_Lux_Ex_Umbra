/* The shapes (α0.5): a pen's tip can be a ball or a hexagon instead of a line. His words, 23 Dec 2026: "stamp a little
   hexagon or like a ball, but then we could have it like feather from the edges … it can look like 3D but on 2D".

   One rule for both: the light lands where the finger is. The ball's lit side faces the finger; the hexagon points one of
   its corners at it and its faces take the light by how far they turn away. Depth is only ever light falling off, in the
   pen's own colour: no outline, no grey.

   Contents
   1. placing: touch where it goes, drag out to size it, go round to turn it
   2. the outline, for the mesh to catch
   3. the light: what is written into the stroke buffer, and how the pencil and the glow pen lay it */

import { DB, FEEL } from './db.js';
import { heatOf, inkOfHeat } from './hues.js';

const TAU = Math.PI * 2;
const EYE = 0.5333;         /* a cat's eye: how far its two circles stand from its middle, in its own half lengths */

/* ---------- 1. placing ---------- */

/* the numbers a shape keeps are rounded as it is placed, so what he sees under the finger is what lands, to the pixel */
const tenth = v => Math.round(v * 10) / 10;
const fine = v => Math.round(v * 1e4) / 1e4;

/* the tip a pen has in hand, or null for a line */
export function tipOf(tool, settings) {
  const t = DB.tipped.includes(tool) ? settings.tip : null;
  return t && t !== 'line' && DB.tips.includes(t) ? t : null;
}

/* flat like bokeh, or a thing with light on it */
export const isFlat = tip => DB.flat.includes(tip);

/* the lamp a pen stands on: its own, or for a guest the one it shares (α1.0: the heat pen, on the glow pen's) */
export const lampFor = tool => DB.guests[tool] || tool;

/* what a pen can lay from its room: its tips, then the guests on its lamp */
export const tipsFor = lamp => (DB.tipped.includes(lamp) ? DB.tips.concat(Object.keys(DB.guests).filter(g => DB.guests[g] === lamp)) : []);

/* a string by the word he reads: the blend's opacity is how far it melts, the heat pen's how fast it climbs */
export const wordOf = (tool, name) => (name === 'opacity' && { blend: 'strength', heat: 'climb' }[tool]) || name;

/* the colour the chamber is lit in: the pen's, or the heat's while the heat pen is in hand */
export const inkOf = piece => (piece.tool === 'heat' ? inkOfHeat(heatOf(piece.tools.heat)) : piece.color);

/* the strings that do something for a pen as it is held: a shape has no tail and no waves, a flat one has a rim (α0.6) */
export function stringsOf(tool, settings, pen) {
  const tip = tipOf(tool, settings), all = pen ? DB.strings[tool].concat(['steady']) : DB.strings[tool];
  if (!tip) return all;
  const names = all.filter(n => !DB.tipDrops.includes(n));
  return isFlat(tip) ? names.concat(['rim']) : names;
}

/* the way a tapped shape faces: upright on the screen, also when the piece lies across it (screenTurn: how far the piece is
   turned there, in degrees), so a tap lays what the dab shows */
export const facing = (tip, screenTurn) => fine(DB.shape.turn[tip] - (screenTurn * Math.PI) / 180);

/* a shape begins under the finger, at the pen's size, facing the way a tap leaves it */
export function begin(live, radius) {
  live.pts = [tenth(live.pts[0]), tenth(live.pts[1])];
  live.rad = tenth(radius);
  if (live.turn === undefined) live.turn = DB.shape.turn[live.tip];
}

/* the finger moved: past a tap's reach (slop, in story pixels) the edge follows the finger, and so does the light */
export function follow(live, x, y) {
  /* rounded as the points travel to the PC, so both screens hold the very same shape */
  const dx = tenth(x) - live.pts[0], dy = tenth(y) - live.pts[1], d = Math.hypot(dx, dy);
  if (!live.sizing && d <= live.slop) return;
  live.sizing = true;
  live.rad = tenth(Math.min(DB.shape.most, Math.max(DB.sizeRange[0], d)));
  if (d > 1) live.turn = fine(Math.atan2(dy, dx));
}

/* how far a tap may slide, in story pixels, when one screen point is `per` of them */
export const slopFor = per => FEEL.tapSlop * per;

/* ---------- 2. the outline ---------- */

/* points along the edge, about `step` story pixels apart */
export function outline(op, step) {
  const [cx, cy] = op.pts, R = op.rad, out = [];
  const n = Math.max(12, Math.min(400, Math.ceil((TAU * R) / step)));
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    let r = R;
    if (op.tip === 'eye') {
      const up = Math.abs(Math.sin(a)) * EYE * R;          /* two circles crossing: the nearer one that way */
      r = Math.sqrt(up * up + R * R) - up;
    }
    if (op.tip === 'hexagon' || op.tip === 'plate') {
      const side = ((a % (TAU / 6)) + TAU / 6) % (TAU / 6);
      r = (R * Math.cos(TAU / 12)) / Math.cos(side - TAU / 12);
    }
    out.push(cx + r * Math.cos(a + op.turn), cy + r * Math.sin(a + op.turn));
  }
  return out;
}

/* ---------- 3. the light ---------- */

/* one square round the shape, in story pixels (y down) */
export const VS_SHAPE = `#version 300 es
uniform vec2 uRes, uAt;
uniform float uReach;
out vec2 vP;
void main() {
  vec2 C[6] = vec2[6](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(1.0, 1.0));
  vec2 k = C[gl_VertexID] * uReach;
  vP = k;
  vec2 p = uAt + k;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

/* what the stroke buffer holds for a shape: r = how much of it covers (the feather runs from the edge inward), g = the glow
   past its edge, b = how much light its surface takes, a = where that light goes toward white (or the light pen's core) */
export const FS_SHAPE = `#version 300 es
precision highp float;
in vec2 vP;
uniform float uR, uTurn, uSoft, uScale;
uniform int uTip;       // 1 ball, 2 hexagon; flat: 3 disc, 4 ring, 5 plate (a hexagon), 6 a cat's eye
uniform float uRim;     // a flat shape: how much of its light gathers at its edge
uniform int uGlow;      // 1 glow pen, 0 pencil
uniform int uCoreOn;
out vec4 o;

/* the distance to a hexagon's edge, minus inside; ap = from its middle to a side, a corner on the x axis */
float hexagon(vec2 p, float ap) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.5773503);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * ap, k.z * ap), ap);
  return length(p) * sign(p.y);
}

/* a cut hexagon: a flat table in the middle, six faces falling away from it. Gives back the light it takes (x), how close
   this point is to a seam (y) and how much of the table it is (z) */
vec3 facets(vec2 q, float ap, vec3 L) {
  float seam = 0.6 + 0.014 * uR, top = 0.0;
  float h[6];
  for (int i = 0; i < 6; i++) {
    float a = 0.5235988 + 1.0471976 * float(i);
    h[i] = dot(q, vec2(cos(a), sin(a)));
    top = max(top, h[i]);
  }
  float sum = 0.0, light = 0.0, most = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = 0.5235988 + 1.0471976 * float(i);
    float w = exp((h[i] - top) / seam);
    vec3 n = vec3(cos(a) * 0.74, sin(a) * 0.74, 0.672);
    light += w * pow(clamp((dot(n, L) + 0.12) / 1.12, 0.0, 1.0), 1.25);
    sum += w;
    most = max(most, w);
  }
  light /= sum;
  float between = 1.0 - most / sum;
  float edge = 0.54 * ap;
  float table = 1.0 - smoothstep(edge - seam, edge + seam, top);
  float onTable = 1.0 - abs(table * 2.0 - 1.0);
  light = mix(light, pow(L.z, 1.25), table);
  return vec3(light, max(between * 1.6 * (1.0 - table), onTable * 0.8), table);
}

/* a flat shape (α0.6): one even sheet of light in the shape of a lens's opening. Softness blurs its edge both ways, as focus
   does; the rim gathers its light toward the edge, like a soap bubble */
vec4 flatShape(vec2 q, float l) {
  float inner = uR, past = l - uR;
  if (uTip == 4) {
    inner = uR * 0.29;
    past = abs(l - uR * 0.71) - inner;
  } else if (uTip == 5) {
    inner = uR * 0.8660254;
    past = hexagon(q, inner);
  } else if (uTip == 6) {
    inner = uR * 0.6;
    past = max(length(q - vec2(0.0, 0.5333 * uR)), length(q + vec2(0.0, 0.5333 * uR))) - 1.13333 * uR;
  }
  float cover = 1.0 - smoothstep(-0.8 - 0.6 * uSoft * inner, 0.8 + 0.32 * uSoft * inner, past);
  float w = 0.055 * uR + 0.22 * uSoft * inner + 0.6;
  float in_ = (past + 0.75 * w + 0.12 * uSoft * inner) / w;       // squared by hand: some graphics give no number for pow of a negative
  float band = exp(-in_ * in_);
  float gather = uRim * (1.0 - uSoft * uSoft);           // blurred all the way there is no edge left to gather at
  float level = mix(1.0, 0.4 + 1.05 * band, gather);
  float kept = smoothstep(0.03, 0.14, -past / inner);
  return vec4(cover, 0.0, level, uGlow == 1 ? (uCoreOn == 1 ? kept : 0.3 * gather * band) : 0.0);
}

void main() {
  vec2 way = vec2(cos(uTurn), sin(uTurn));
  float l = length(vP), inner = uR, past = l - uR;      // past: how far outside the edge
  vec2 q = vec2(dot(vP, way), dot(vP, vec2(-way.y, way.x)));   // turned so the finger's side is +x
  if (uTip >= 3) {
    o = flatShape(q, l);
    return;
  }
  float x = clamp(l / uR, 0.0, 1.0), z = sqrt(max(1.0 - x * x, 0.0));
  vec3 L = normalize(vec3(0.75, 0.0, 0.66)), n = vec3(q / max(uR, 1e-3), z);
  vec3 cut = vec3(0.0);
  if (uTip == 2) {
    inner = uR * 0.8660254;
    past = hexagon(q, inner);
    L = normalize(vec3(0.72, -0.24, 0.66));             // a little to one side of the corner, so no two faces match
    cut = facets(q, inner, L);
  }
  float body = 1.0 - smoothstep(-0.8, 0.8, past);
  float deep = clamp(-past / inner, 0.0, 1.0);          // 0 at the edge, 1 in the middle

  if (uGlow == 1) {
    /* the ball: light held in a round body, white-hot where it leans toward the finger, its own colour at the limb.
       The hexagon: the same light in cut glass, its seams and its table the brightest */
    float sig = (8.0 * uScale + 0.4 * uR) * (0.4 + 1.3 * uSoft);
    float e = max(past, 0.0) / sig;
    float hot = exp(-1.9 * dot(q / uR - vec2(0.2, 0.0), q / uR - vec2(0.2, 0.0)));
    float level = 0.6 + 0.72 * z, white = smoothstep(0.42, 1.12, 0.62 * z + 0.62 * hot);
    if (uTip == 2) {
      level = 0.6 + smoothstep(0.0, 0.16, deep) * 0.62 * cut.x + 0.35 * cut.y * smoothstep(0.0, 0.1, deep);
      white = clamp(cut.z * (0.42 + 0.5 * hot) + 0.42 * cut.y * hot, 0.0, 0.96) * smoothstep(0.0, 0.2, deep);
    }
    float kept = smoothstep(0.02, 0.2, deep);
    /* the glow starts at the limb's own brightness (0.6), so no ring shows where the body ends, and falls fast, then long */
    float glow = exp(-1.75 * e) * (1.0 - smoothstep(1.9, 3.1, e));
    o = vec4(body, glow, level, uCoreOn == 1 ? kept : white);
    return;
  }
  /* the pencil: matter with light on it. The feather is steep at the edge and flat where it ends, so the outline stays
     readable and no ring shows where it stops */
  float t = clamp((0.8 - past) / max(uSoft * inner, 1e-3), 0.0, 1.0);   // from the smoothed edge's outer end, so it stays smooth
  float cover = body * (1.0 - (1.0 - t) * (1.0 - t));
  float lit, sheen;
  if (uTip == 2) {
    lit = 0.2 + 0.92 * cut.x + 0.15 * dot(q / uR, L.xy) + 0.16 * cut.y * cut.x;
    sheen = 0.3 * cut.y * cut.x + 0.1 * cut.x * cut.x;
  } else {
    float f = pow(clamp((dot(n, L) + 0.22) / 1.22, 0.0, 1.0), 1.45);
    float back = pow(1.0 - z, 3.0) * (1.0 - f);         // light coming back round the dark side
    lit = 0.08 + 1.0 * f + 0.34 * back;
    sheen = 0.55 * pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
  }
  o = vec4(cover, 0.0, max(lit, 0.0), sheen);
}`;

/* the part of the baking shader that lays a shape, for the pencil (tool 0) and the glow pen (tool 1) */
export const BAKE_SHAPE = `
vec4 laySolid(vec4 s) {
  float a = uOp * s.r;
  float own = smoothstep(0.0, 0.25, max(max(uColor.r, uColor.g), uColor.b));   // black stays black: no grey sheen on it
  return vec4(mix(uColor * min(s.b, 1.15), vec3(1.3), clamp(s.a * own, 0.0, 0.9)) * a, a);
}
vec4 layGlow(vec4 s) {
  float halo = (1.0 - s.r) * uGlowAmp * 0.6 * s.g;
  vec3 light = uColor * (s.r * s.b + halo);
  if (uCoreOn == 1) {
    float cover = uOp * s.r * s.a;
    return vec4(uOp * light * (1.0 - s.r * s.a) + uCore * cover, cover);
  }
  return vec4(uOp * mix(light, vec3(1.35), s.r * s.a), 0.0);
}`;
