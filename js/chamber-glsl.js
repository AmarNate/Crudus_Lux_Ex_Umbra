/* The chamber's light (α0.6): what every lamp, fold and bead looks like. chamber.js decides when they move.

   One light, the Core, and one material, Shadow. Nothing here glows by itself except the Core, the lamp in use, the beads
   of colour and the strings; everything else is only seen where the Core's light lands on it.
   All places are in screen points, y down. Every picture is premultiplied: light adds, shadow covers.

   Contents
   1. shared: the quad, the tame top of brightness, noise, the folds of Shadow
   2. the floor: the basin's cloth of Shadow round the Core, its lip, the veil that climbs when something opens
   3. the Core: raw light
   4. the leap: light running from the Core to the lamp it lights
   5. the lamps: solid things made of Shadow, lit by the Core
   6. the beads: the colours, one liquid
   7. the strings
   8. the colour circle
   9. the home: < of raw light, > of folded Shadow */

/* ---------- 1. shared ---------- */

export const VS_QUAD = `#version 300 es
uniform vec4 uRect;      // x y w h, in points
uniform vec2 uView;      // the view, in points
out vec2 vP;
void main() {
  vec2 C[4] = vec2[4](vec2(0.0, 0.0), vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(1.0, 1.0));
  vP = uRect.xy + uRect.zw * C[gl_VertexID];
  gl_Position = vec4(vP.x / uView.x * 2.0 - 1.0, 1.0 - vP.y / uView.y * 2.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 vP;
out vec4 o;
uniform float uPx;       // one drawn pixel, in points
uniform float uT;
const float PI = 3.14159265;
const vec3 DEEP = vec3(0.047, 0.09, 0.094);     // the deep teal
const vec3 BODY = vec3(0.17, 0.29, 0.306);      // a lamp switched off
const vec3 CATCH = vec3(0.56, 0.79, 0.807);     // what faces the Core
/* the chamber never shows white: the strongest channel bends under 0.89 and keeps its hue */
vec3 tame(vec3 c) {
  float m = max(max(c.r, c.g), c.b);
  if (m <= 0.62) return c;
  float t = 0.62 + 0.27 * (1.0 - exp(-(m - 0.62) / 0.27));
  c *= t / m;
  float low = min(min(c.r, c.g), c.b);
  return c - max(0.0, low - 0.8);
}
/* light laid on what is there already: it can add up, but never past the same top */
vec4 laid(vec3 c, float cover) {
  c = tame(c);
  return vec4(c, max(cover, max(max(c.r, c.g), c.b) / 0.89));
}
vec3 hotOf(vec3 c) { return mix(c, vec3(1.0, 0.95, 0.96), 0.62); }
/* squares by hand: the phone's graphics give no number at all for a negative raised to a power */
float sq(float x) { return x * x; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/* the folds: cloth drawn into the light in long spirals. Gives back its slope (x, y) and height (z) at d from the light;
   turn moves the whole fold round */
vec3 folds(vec2 d, float turn, float many) {
  float r2 = max(dot(d, d), 1.0), r = sqrt(r2), l = log(r), a = atan(d.y, d.x + 1e-4);
  float w = 0.55 * sin(a * 2.0 - l * 1.3 + turn * 0.5);
  float p1 = many * a + 7.2 * l + turn + w;
  float p2 = (many + 2.0) * a - 3.1 * l - turn * 0.7 + 1.3;
  float s1 = sin(p1), s2 = sin(p2);
  float h = 0.62 * (1.0 - pow(abs(s1), 0.62)) + 0.26 * s2;
  float k = -0.62 * 0.62 * pow(max(abs(s1), 0.05), -0.38) * sign(s1) * cos(p1);
  float dw_a = 1.1 * cos(a * 2.0 - l * 1.3 + turn * 0.5), dw_l = -0.715 * cos(a * 2.0 - l * 1.3 + turn * 0.5);
  float ha = k * (many + dw_a) + 0.26 * cos(p2) * (many + 2.0);
  float hl = k * (7.2 + dw_l) - 0.26 * cos(p2) * 3.1;
  vec2 er = d / r, ea = vec2(-er.y, er.x);
  return vec3((er * hl + ea * ha) / r, h);
}`;

/* ---------- 2. the floor ---------- */

export const FS_FLOOR = `${HEAD}
/* black satin drawn in round the light: broad folds, no two alike */
float satin(vec2 d, float turn) {
  float l = log(length(d) + 14.0), a = atan(d.y, d.x + 1e-4);
  float n = noise(d * 0.017 + vec2(turn * 0.12, 3.0)) - 0.5;
  float m = noise(d * 0.041 - vec2(5.0, turn * 0.2)) - 0.5;
  float p1 = a + 4.6 * l + turn * 0.5 + 2.6 * n + 0.6 * sin(2.0 * a - 1.7 * l + turn * 0.3);
  float p2 = 2.0 * a - 5.3 * l - turn * 0.35 + 3.4 * n + 1.2 * m;
  float s1 = abs(sin(p1)), s2 = abs(sin(p2 * 0.5 + 0.8));
  float big = 1.0 - pow(s1, 0.7), fine = 1.0 - pow(s2, 0.8);
  return big * (0.62 + 0.5 * n) + 0.42 * fine * (1.0 - big);
}
uniform vec2 uCore, uSeam;       // the Core; the lip's two half widths
uniform vec3 uInk, uWas;         // the pen's colour now, and the one before it
uniform float uFront;            // how far the new colour has run out from the Core
uniform float uTurn;             // how far the cloth has been turned
uniform float uWake;             // 0 dark, 1 the whole basin lit
uniform float uVeil;             // the cloth climbing over the drawing while something is open
uniform float uFoot;             // where the basin's foot is (it slides away with the lever)
uniform float uTop;              // the top of the view under the phone's own bar
uniform vec2 uPulse;             // a ring of light: how far, how strong
uniform float uOver;             // 1 while a photo lies under it: the cloth closes, so every word on it still reads (α1.1)
void main() {
  vec2 d = vP - uCore;
  float r = length(d);
  float ell = length(vec2(d.x / uSeam.x, min(d.y, 0.0) / uSeam.y));
  float inside = 1.0 - ell;
  float edge = clamp(inside * uSeam.y / uPx + 0.5, 0.0, 1.0);
  float reach = mix(40.0, 520.0, uWake);
  float woken = 1.0 - smoothstep(reach * 0.6, reach, r);
  float a = edge * mix(mix(0.5, 0.88, uOver), 0.965, smoothstep(0.0, 0.42, inside)) * smoothstep(0.0, 0.25, uWake);
  /* the veil: the same cloth, climbing. Its hem is folded, never a straight line */
  float hem = uCore.y - (uCore.y - uTop + 160.0) * uVeil + 26.0 * sin(d.x * 0.021 + uTurn) * uVeil * (1.0 - uVeil) * 4.0;
  float veil = uVeil <= 0.0 ? 0.0 : smoothstep(hem - 30.0, hem + 90.0, vP.y) * 0.95 * smoothstep(0.0, 0.15, uVeil);
  a = max(a, veil);

  float h0 = satin(d, uTurn), e = 1.2;
  vec2 f = vec2(satin(d + vec2(e, 0.0), uTurn) - h0, satin(d + vec2(0.0, e), uTurn) - h0) / e;
  vec3 n = normalize(vec3(-f * mix(16.0, 34.0, smoothstep(20.0, 160.0, r)), 1.0));
  vec3 L = normalize(vec3(-d, 24.0));
  float lit = max(dot(n, L), 0.0);
  float shine = pow(max(dot(n, normalize(L + vec3(0.0, -0.2, 1.0))), 0.0), 30.0) * smoothstep(0.1, 0.75, h0);
  float fall = 1.0 / (1.0 + sq(r / 62.0));
  vec3 ink = mix(uInk, uWas, smoothstep(uFront - 26.0, uFront + 26.0, r));
  vec3 tint = mix(ink, mix(ink, BODY * 1.7, 0.8), smoothstep(40.0, 170.0, r));
  float low = exp(-r / 46.0);
  vec3 light = tint * (0.1 * lit * fall + 0.42 * shine * pow(fall, 0.8) + 0.2 * low) * mix(1.0, 0.45, uVeil);
  light += tint * exp(-sq((r - uPulse.x) / 15.0)) * uPulse.y * (0.14 + 0.75 * lit);
  light += ink * exp(-sq((r - uFront) / 18.0)) * 0.34 * step(1.0, uFront) * (0.25 + lit) * (1.0 - smoothstep(120.0, 420.0, uFront));
  light *= woken * max(edge, veil * 0.75);
  /* the lip: where drawing stops being safe from the lamps. The Core's light runs along it and cools toward the walls */
  float lipD = abs(ell - 1.0) * uSeam.y * mix(1.0, 0.55, smoothstep(0.4, 1.0, abs(d.x) / uSeam.x));
  float along = 1.0 - smoothstep(0.0, uSeam.x * 0.82, abs(d.x));
  float lip = (exp(-lipD * lipD / 0.7) * 0.85 + exp(-lipD / 5.0) * 0.16 * step(ell, 1.0)) * step(d.y, 0.0) * along * uWake;
  light += mix(BODY, ink, 0.25 + 0.6 * along) * lip * (1.0 - smoothstep(0.0, 0.35, uVeil));
  o = laid(light, a);
}`;

/* ---------- 3. the Core ---------- */

export const FS_CORE = `${HEAD}
uniform vec2 uAt;
uniform float uR, uAlpha, uStir;     // its size; how much of it there is; how stirred the light is
uniform vec3 uInk;
uniform float uDark;                 // 1: the pen is black, and the Core is an eclipse
void main() {
  vec2 d = vP - uAt + 1e-3;
  float r = length(d), a = atan(d.y, d.x);
  float lick = noise(vec2(a * 2.2 + 9.0, r * 0.12 - uT * 1.7)) + 0.5 * noise(vec2(a * 5.0 - 4.0, r * 0.2 - uT * 2.6));
  float body = uR * (1.0 + 0.05 * sin(a * 3.0 + uT * 2.0) * uStir);
  float past = r - body;
  float disc = clamp(0.5 - past / uPx * 0.7, 0.0, 1.0);
  float x = clamp(r / body, 0.0, 1.0), z = sqrt(1.0 - x * x);
  float halo = exp(-max(past, 0.0) / (3.2 + 2.6 * lick * (0.4 + uStir))) * 0.8 + exp(-max(past, 0.0) / 13.0) * 0.24;
  halo *= 1.0 - smoothstep(38.0, 58.0, r);
  vec3 hot = mix(uInk * 1.05, hotOf(uInk) * 1.25, smoothstep(0.25, 0.95, z + 0.16 * (lick - 0.75)));
  vec3 light = mix(uInk * halo, hot, disc);
  float cover = disc;
  if (uDark > 0.5) {
    float rim = exp(-abs(past) / 1.3) + 0.35 * exp(-max(past, 0.0) / 5.0) * (0.5 + 0.7 * lick);
    light = CATCH * rim * 0.75 * (1.0 - disc * 0.35);
  }
  o = laid(light, cover) * uAlpha;
}`;

/* ---------- 4. the leap ---------- */

export const FS_LEAP = `${HEAD}
uniform vec2 uFrom, uVia, uTo;
uniform float uGo;                   // 0 leaving the Core, 1 landed; past 1 the trail burns out
uniform vec3 uInk;
void main() {
  float best = 1e5, at = 0.0;
  vec2 q = uFrom;
  for (int i = 1; i <= 14; i++) {
    float t = float(i) / 14.0, u = 1.0 - t;
    vec2 p = u * u * uFrom + 2.0 * u * t * uVia + t * t * uTo;
    p += (vec2(noise(vec2(t * 7.0, uT * 9.0)), noise(vec2(t * 7.0 + 40.0, uT * 9.0))) - 0.5) * 9.0 * t * (1.0 - t) * 4.0;
    vec2 e = p - q;
    float h = clamp(dot(vP - q, e) / max(dot(e, e), 1e-4), 0.0, 1.0);
    float d = length(vP - q - e * h);
    if (d < best) { best = d; at = (float(i) - 1.0 + h) / 14.0; }
    q = p;
  }
  float head = min(uGo, 1.0), tail = clamp((uGo - 0.35) / 0.9, 0.0, 1.0);
  float on = smoothstep(tail - 0.02, tail + 0.3, at) * (1.0 - smoothstep(head - 0.03, head, at)) * (1.0 - smoothstep(1.05, 1.35, uGo));
  float thick = 0.5 + 1.1 * at;
  float light = exp(-best * best / (thick * thick)) * 1.3 + exp(-best / 5.0) * 0.4;
  o = laid(mix(uInk, hotOf(uInk), exp(-best * best / 1.2)) * light * on, 0.0);
}`;

/* ---------- 5. the lamps ---------- */

export const FS_LAMP = `${HEAD}
uniform vec2 uAt;
uniform float uR;                    // half its size, in points
uniform int uKind;
uniform vec2 uCore;
uniform vec3 uInk;
uniform float uOn, uLit, uAlpha;     // in use; how much of the Core's light reaches it; how much of it there is
uniform vec3 uTilt;                  // how it is turned: over, round, in its own plane
uniform float uVar;                  // its own moving part
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 e = b - a, k = p - a; return length(k - e * clamp(dot(k, e) / dot(e, e), 0.0, 1.0)) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

float chisel(vec3 p) {
  p.xy = rot(-0.785) * p.xy;
  float d = box(p, vec3(0.2, 0.86, 0.13), 0.035);
  float cut = dot(p - vec3(0.0, 0.62, 0.0), normalize(vec3(0.62, 0.78, 0.0)));
  float bevel = dot(p - vec3(0.0, -0.3, 0.13), normalize(vec3(0.0, -0.12, 1.0))) - 0.02;
  return max(max(d, cut), bevel);
}
float tube(vec3 p) {
  p.xy = rot(-0.785) * p.xy;
  float d = rod(p, vec3(0.0, -0.8, 0.0), vec3(0.0, 0.86, 0.0), 0.095);
  float cap = rod(p, vec3(0.0, -0.84, 0.0), vec3(0.0, -0.66, 0.0), 0.16);
  return min(d, cap);
}
float drops(vec3 p) {
  float gap = 0.36 - 0.16 * uVar;
  return melt(length(p - vec3(-gap, 0.03, 0.0)) - 0.45, length(p - vec3(gap, -0.03, 0.0)) - 0.4, 0.34);
}
/* strands over and under each other, uneven: a web, not a net */
float web(vec3 p) {
  float d = 1e3;
  p.xy = rot(0.42) * p.xy;
  for (int i = -2; i <= 2; i++) {
    float k = float(i), s = k * 0.31 + 0.05 * sin(k * 2.7);
    float up = (i == -2 || i == 0 || i == 2) ? 1.0 : -1.0, reach = 0.86 - 0.05 * k * k;
    float wx = 0.085 * up * cos(p.x * PI / 0.31), wy = -0.085 * up * cos(p.y * PI / 0.31);
    float bow = 0.09 * sin(p.x * 1.7 + k), bow2 = 0.09 * sin(p.y * 1.9 - k);
    vec2 h = vec2(p.y - s - bow, p.z - wx), v = vec2(p.x - s - bow2, p.z - wy);
    d = min(d, max(length(h) - 0.05 - 0.012 * k, abs(p.x) - reach));
    d = min(d, max(length(v) - 0.05 + 0.01 * k, abs(p.y) - reach));
  }
  return d * 0.8;
}
float crescent(vec3 p) {
  vec3 q = p * vec3(1.0, 1.0, 1.35);
  float d = (length(q) - 0.84) / 1.35;
  return max(d, 0.76 - length(p - vec3(0.4, 0.27, 0.16)));
}
float broken(vec3 p) {
  float a = atan(p.y, p.x), n = 8.0, id = floor(a / (2.0 * PI) * n + 0.5);
  float loose = (fract(sin(id * 12.9) * 43.7) - 0.5) * 0.16 * (1.0 + 2.5 * uVar);
  float mid = id / n * 2.0 * PI;
  p.xy = rot(mid) * p.xy;
  p.x -= 0.64 + loose;
  p.yz = rot(loose * 3.0) * p.yz;
  return box(p, vec3(0.085, 0.165, 0.085), 0.05);
}
float turnBack(vec3 p) {
  float a = atan(p.y, p.x), r = 0.55;
  float s = clamp(a, -0.55, 2.75);
  if (a < -1.9) s = 2.75;
  vec3 c = vec3(cos(s) * r, sin(s) * r, 0.0);
  float d = length(p - c) - 0.085;
  vec3 tip = vec3(-0.58, 0.06, 0.0);
  d = min(d, rod(p, tip, tip + vec3(-0.28, 0.3, 0.0), 0.085));
  d = min(d, rod(p, tip, tip + vec3(0.32, 0.24, 0.0), 0.085));
  return d;
}
float sheet(vec3 p, float k) {
  p.yz = rot(-1.02) * p.yz;
  p.z -= k * (0.36 + 0.14 * uVar);
  p.xy = rot(0.785) * p.xy;
  return box(p, vec3(0.5, 0.5, 0.045), 0.04);
}
float fingertip(vec3 p) {
  float d = rod(p, vec3(0.0, 0.3, 0.0), vec3(0.0, -1.2, 0.0), 0.44);
  float ridge = 0.025 * cos(length(p - vec3(0.0, 0.18, 0.44)) * 34.0) * smoothstep(-0.55, 0.1, p.y);
  return max(d + ridge, -p.y - 0.82) * 0.8;
}
float nib(vec3 p) {
  float w = p.y > 0.1 ? 0.3 : 0.3 * smoothstep(-0.95, 0.1, p.y);
  float d = max(length(vec2(p.x, p.z * 1.7)) - w, abs(p.y + 0.02) - 0.9);
  float slit = max(abs(p.x) - 0.022, p.y - 0.02);
  float eye = length(p.xy - vec2(0.0, 0.06)) - 0.08;
  return max(d, -min(slit, eye)) * 0.52;
}
float book(vec3 p) {
  p.yz = rot(-0.5) * p.yz;
  p.x = abs(p.x);
  float a = 0.62 - 0.4 * uVar;
  p.xz = rot(-a) * (p.xz + vec2(0.0, 0.18));
  p.z += 0.09 * sin(p.x * 3.6);
  float leaf = box(p - vec3(0.42, 0.0, 0.0), vec3(0.42, 0.56, 0.05), 0.04);
  float under = box(p - vec3(0.44, 0.0, -0.15), vec3(0.44, 0.62, 0.035), 0.03);
  return min(leaf, under) * 0.75;
}
float moon(vec3 p) { return length(p) - 0.66; }
float falls(vec3 p) {
  vec3 q = p - vec3(0.0, 0.12 - 0.2 * uVar, 0.0);
  float d = rod(q, vec3(0.0, 0.68, 0.0), vec3(0.0, -0.32, 0.0), 0.085);
  d = min(d, rod(vec3(abs(q.x), q.yz), vec3(0.0, -0.34, 0.0), vec3(0.38, 0.06, 0.0), 0.085));
  return min(d, rod(p, vec3(-0.68, -0.76, 0.0), vec3(0.68, -0.76, 0.0), 0.085));
}
float halves(vec3 p) {
  float gap = 0.5 + 0.12 * (1.0 - uVar);
  vec3 q = vec3(abs(p.x) - gap, p.yz);
  float d = (abs(q.x) + abs(q.y) - 0.42) * 0.7071;
  return length(vec2(d, q.z)) - 0.075;
}
/* a photo (α1.1): a frame, a hill and a sun in it */
float framed(vec3 p) {
  float d = max(box(p, vec3(0.88, 0.7, 0.1), 0.12), -max(abs(p.x) - 0.72, abs(p.y) - 0.54));
  float hill = max(0.66 * (abs(p.x + 0.22) + p.y - 0.06), -p.y - 0.6);
  hill = min(hill, max(0.66 * (abs(p.x - 0.34) + p.y + 0.2), -p.y - 0.6));
  d = min(d, max(max(hill, abs(p.x) - 0.74), abs(p.z) - 0.06));
  return min(d, length(p - vec3(0.34, 0.2, 0.0)) - 0.13);
}
float map(vec3 p) {
  if (uKind == 0) return chisel(p);
  if (uKind == 1) return tube(p);
  if (uKind == 2) return drops(p);
  if (uKind == 3) return web(p);
  if (uKind == 4) return crescent(p);
  if (uKind == 5) return broken(p);
  if (uKind == 6) return turnBack(p);
  if (uKind == 7) return turnBack(vec3(-p.x, p.yz));
  if (uKind == 8) return min(min(sheet(p, -1.0), sheet(p, 1.0)), sheet(p, 0.0));
  if (uKind == 9) return fingertip(p);
  if (uKind == 10) return nib(p);
  if (uKind == 11) return book(p);
  if (uKind == 12) return moon(p);
  if (uKind == 13) return falls(p);
  if (uKind == 15) return framed(p);
  return halves(p);
}
vec3 turned(vec3 v) {
  v.xy = rot(uTilt.z) * v.xy;
  v.xz = rot(uTilt.y) * v.xz;
  v.yz = rot(uTilt.x) * v.yz;
  return v;
}
void main() {
  vec2 q = (vP - uAt) / uR;
  q.y = -q.y;
  float px = uPx / uR, far = 1e3, z = 1.5;
  vec3 dir = turned(vec3(0.0, 0.0, -1.0)), p = vec3(0.0);
  bool hit = false;
  for (int i = 0; i < 40; i++) {
    p = turned(vec3(q, z));
    float d = map(p);
    far = min(far, d);
    if (d < 0.004) { hit = true; break; }
    z -= d;
    if (z < -1.5) break;
  }
  vec2 toCore = (uCore - uAt) * vec2(1.0, -1.0);
  float away = length(toCore);
  /* the lamp in use gives light off; the rest only take it */
  vec3 glow = uInk * uOn * (exp(-max(far, 0.0) * 9.0) * 0.5 + exp(-max(far, 0.0) * 3.0) * 0.16);
  glow *= 1.0 - smoothstep(1.35, 2.15, length(q));
  float cover = hit ? 1.0 : clamp(0.6 - far / px, 0.0, 1.0);
  if (cover <= 0.0) { o = laid(glow, 0.0) * uAlpha; return; }
  if (!hit) p = turned(vec3(q, 0.0));
  const vec2 e = vec2(0.012, 0.0);
  vec3 g = vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx));
  /* back out of the thing's own turn, so the light stays where the Core is */
  vec3 n = normalize(g + 1e-6);
  vec3 ax = turned(vec3(1.0, 0.0, 0.0)), ay = turned(vec3(0.0, 1.0, 0.0)), az = turned(vec3(0.0, 0.0, 1.0));
  n = vec3(dot(n, ax), dot(n, ay), dot(n, az));
  vec3 L = normalize(vec3(toCore / max(away, 1.0), 0.62));
  float side = max(dot(n, L), 0.0);
  float edge = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
  float shine = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 34.0);
  float near = uLit * mix(1.0, 0.8, smoothstep(80.0, 210.0, away)) * mix(1.0, 1.35, smoothstep(300.0, 500.0, away));   // the top row is far, and still has to be found
  vec3 lightC = mix(CATCH, uInk, 0.42);
  float faces = smoothstep(-0.25, 0.8, dot(n.xy, normalize(L.xy + 1e-4)));
  vec3 body = BODY * (0.5 + 1.25 * side * near) + lightC * (0.85 * shine + (0.3 * side + 0.95 * edge) * faces) * near;
  body += CATCH * 0.3 * edge;
  float lamp = uOn;
  if (uKind == 8) lamp = max(uOn, 0.75 * step(sheet(p, 0.0), 0.02));       // the sheet in the middle is the one drawn on
  if (uKind == 2) lamp *= (1.0 - smoothstep(-0.5, 0.5, p.x)) * 0.75 + 0.25;
  if (uKind == 12) body = mix(body, CATCH * (0.12 + 0.75 * max(dot(n, normalize(vec3(mix(-1.0, 1.0, uVar), 0.15, 0.25))), 0.0)), 0.8);
  vec3 lit = mix(uInk * (0.5 + 0.55 * n.z), hotOf(uInk) * 1.1, smoothstep(0.45, 1.0, n.z) * 0.85) + uInk * edge * 0.6;
  vec3 c = mix(body, lit, lamp);
  o = laid(mix(glow, c, cover), cover) * uAlpha;
}`;

/* ---------- 6. the beads ---------- */

export const BEADS = 28;
export const FS_BEADS = `${HEAD}
uniform int uN;
uniform vec4 uBead[${BEADS}];            // x y size, how much of it there is
uniform vec4 uHue[${BEADS}];             // its colour; 1 when it is the one in use
uniform vec2 uCore;
uniform vec3 uInk;
void main() {
  float f = 0.0, ws = 0.0, sel = 0.0, there = 0.0, near = 1e5, nr = 1.0;
  vec2 slope = vec2(0.0), nc = vec2(0.0);
  vec3 c = vec3(0.0);
  for (int i = 0; i < uN; i++) {
    vec4 b = uBead[i];
    vec2 d = vP - b.xy;
    float r2 = max(dot(d, d), 0.01), k = b.z * b.z / r2, w = k * k * k;
    f += k * k;
    slope -= d * k * k / r2;
    c += uHue[i].rgb * w;
    there += b.w * w;
    ws += w;
    float past = sqrt(r2) - b.z;
    if (past < near) { near = past; nr = b.z; nc = b.xy; sel = uHue[i].a; }
  }
  c /= max(ws, 1e-6);
  there /= max(ws, 1e-6);
  /* f is 1 on the skin of the liquid, more inside */
  float reach = pow(max(f, 1e-5), -0.25);          // 1 on the skin, under 1 inside
  float past = (reach - 1.0) * nr;
  float cover = clamp(0.5 - past / uPx, 0.0, 1.0);
  float z = sqrt(max(1.0 - reach * reach, 0.0));
  vec3 n = normalize(vec3(-normalize(slope + 1e-6) * reach, z + 0.05));
  vec3 L = normalize(vec3(uCore - vP, 60.0) / 60.0);
  float side = max(dot(n, L), 0.0);
  float shine = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.4))), 0.0), 30.0);
  float dark = 1.0 - smoothstep(0.02, 0.16, max(max(c.r, c.g), c.b));
  float rim = pow(1.0 - z, 2.6);
  vec3 body = c * (0.5 + 0.5 * side + 0.28 * z) + mix(c, vec3(1.0, 0.96, 0.97), 0.5) * (0.5 * shine) + c * rim * 0.35;
  body += dark * (CATCH * (0.5 * rim * (0.35 + side) + 0.4 * shine));
  vec3 glow = c * (exp(-max(past, 0.0) / 4.5) * 0.34 + exp(-max(past, 0.0) / 14.0) * 0.12) * (1.0 - smoothstep(26.0, 50.0, near));
  float ring = exp(-sq((length(vP - nc) - nr - 5.5) / 0.85)) + 0.3 * exp(-abs(length(vP - nc) - nr - 5.5) / 3.0);
  glow += mix(mix(c, CATCH, dark), vec3(1.0, 0.95, 0.96), 0.25) * ring * sel * 0.9;
  o = laid(mix(glow, body, cover), cover) * there;
}`;

/* ---------- 7. the strings ---------- */

export const STRINGS = 7;
export const FS_STRINGS = `${HEAD}
uniform int uN;
uniform vec4 uStr[${STRINGS}];           // where it stands, its value, how much it hums, how far it has risen
uniform vec2 uSpan;                      // the strings' foot and head
uniform vec2 uPen;                       // the lamp they rise from
uniform vec3 uInk;
void main() {
  vec3 light = vec3(0.0);
  float cover = 0.0, len = uSpan.x - uSpan.y;
  for (int i = 0; i < uN; i++) {
    vec4 s = uStr[i];
    float head = uSpan.x - len * s.w, u = clamp((uSpan.x - vP.y) / len, 0.0, 1.0), x = s.x;
    float hum = s.z * sin(PI * u) * (sin(uT * 46.0) * 0.8 + 0.35 * sin(3.0 * PI * u) * sin(uT * 97.0));
    float slant = 1.0;
    if (vP.y > uSpan.x) {
      float k = clamp((vP.y - uSpan.x) / max(uPen.y - uSpan.x, 1.0), 0.0, 1.0), e = k * k * (3.0 - 2.0 * k);
      x = mix(s.x, uPen.x, e);
      slant = 1.0 / sqrt(1.0 + sq((uPen.x - s.x) * 6.0 * k * (1.0 - k) / max(uPen.y - uSpan.x, 1.0)));
    }
    float d = abs(vP.x - x - hum) * slant;
    float on = step(head, vP.y) * step(vP.y, uPen.y);
    float bead = uSpan.x - len * s.y * s.w;
    float below = smoothstep(bead - 1.0, bead + 1.0, vP.y);
    vec3 c = mix(uInk, mix(uInk, BODY, 0.6), smoothstep(0.0, 1.0, (uSpan.x - vP.y) / max(len, 1.0)));
    float line = exp(-d * d / 0.75);
    light += on * below * (mix(c, hotOf(c), 0.45) * line + c * exp(-d / 3.4) * 0.3);
    light += on * (1.0 - below) * BODY * (line * 0.95 + exp(-d / 3.0) * 0.08);
    /* the bead: a drop of the light held on its string */
    vec2 b = vP - vec2(s.x + s.z * sin(PI * clamp(s.y, 0.0, 1.0)) * sin(uT * 46.0) * 0.8, bead);
    float r = length(b), R = 8.5 * smoothstep(0.0, 0.6, s.w), past = r - R;
    float disc = clamp(0.5 - past / uPx, 0.0, 1.0), k = clamp(r / max(R, 0.1), 0.0, 1.0), z = sqrt(1.0 - k * k);
    vec3 drop = uInk * (0.16 + 0.8 * pow(1.0 - z, 1.6)) + hotOf(uInk) * (1.2 * (1.0 - smoothstep(0.0, 0.5, k)) + 0.5 * pow(max(dot(vec3(b / max(R, 0.1), z), normalize(vec3(0.1, 0.75, 0.6))), 0.0), 12.0));
    light = mix(light + uInk * exp(-max(past, 0.0) / 4.0) * 0.4 * step(0.1, R), drop, disc);
    cover = max(cover, disc);
  }
  o = laid(light, cover);
}`;

/* ---------- 8. the colour circle (α0.7) ---------- */

/* the Core's light, split: a glass ring holding every colour, one beam from the drop in the middle to the colour in hand, and
   two glass rods, pale to vivid and dark to light, that show what each place on them would give */
export const FS_WHEEL = `${HEAD}
uniform vec3 uAt;                        // its middle, and its radius
uniform vec3 uSize;                      // half the ring's thickness, the knob, the drop in the middle
uniform vec4 uSlide;                     // where the two rods stand, their head and foot
uniform vec3 uHsv;                       // the colour in hand: its place, how vivid, how light
uniform vec3 uCol;                       // and as it is
uniform vec2 uPart;                      // 1 with the two rods, 1 with a colour picked on the ring: heat may have neither (α1.2)
uniform float uOpen;
uniform vec2 uCore;
vec3 hsv(float h, float s, float v) {
  vec3 k = mod(vec3(5.0, 3.0, 1.0) + h * 6.0, 6.0);
  return v * (1.0 - s * clamp(min(k, 4.0 - k), 0.0, 1.0));
}
/* the very brightness a pen lays it at, so what he sees here is what he draws; only near-white is held back */
vec3 asLaid(vec3 c) {
  float m = max(max(c.r, c.g), c.b);
  if (m > 0.78) c *= (0.78 + 0.19 * (1.0 - exp(-(m - 0.78) / 0.19))) / m;
  return c - max(0.0, min(min(c.r, c.g), c.b) - 0.8);
}
/* a round thing of glass seen from above. at: from its middle (0) to its edge (1), and which way */
vec3 glass(vec3 c, vec2 at, vec3 L) {
  float k = min(length(at), 1.0), z = sqrt(1.0 - k * k);
  vec3 n = vec3(at, z);
  float side = max(dot(n, L), 0.0), shine = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.4))), 0.0), 26.0);
  float dark = 1.0 - smoothstep(0.02, 0.22, max(max(c.r, c.g), c.b));
  return c * (0.66 + 0.4 * side + 0.26 * z) + mix(c, vec3(1.0, 0.96, 0.97), 0.5) * 0.34 * shine + dark * CATCH * (0.42 * sq(1.0 - z) + 0.3 * shine);
}
void rod(float x, vec3 c, float value, vec3 L, inout vec3 light, inout float cover) {
  const float T = 5.5, B = 10.0;
  float y0 = uSlide.w, y1 = mix(uSlide.w, uSlide.z, uOpen);
  vec2 d = vec2(vP.x - x, vP.y - clamp(vP.y, y1, y0));
  float past = length(d) - T, c0 = clamp(0.5 - past / uPx, 0.0, 1.0);
  light = mix(light + c * exp(-max(past, 0.0) / 5.0) * 0.2, glass(c, d / T, L), c0);
  cover = max(cover, c0);
  /* the drop that is slid: the colour in hand, held clear of its rod by a ring of dark */
  vec2 b = vP - vec2(x, mix(uSlide.w, uSlide.z, value * uOpen));
  float r = length(b), gap = clamp(0.5 - (r - B - 2.5) / uPx, 0.0, 1.0), on = clamp(0.5 - (r - B) / uPx, 0.0, 1.0);
  light = mix(light, vec3(0.0), gap);
  cover = max(cover, gap);
  light += CATCH * exp(-sq((r - B - 3.2) / 0.8)) * 0.75;
  light = mix(light, glass(uCol, b / B, L), on);
}
void main() {
  vec2 p = vP - uAt.xy;
  float r = length(p), a = atan(p.x, -p.y), h = fract(a / (2.0 * PI));
  vec2 way = p / max(r, 0.01);
  vec3 L = normalize(vec3((uCore - vP) / 160.0, 1.0)), all = hsv(h, 1.0, 1.0), light = vec3(0.0);
  float cover = 0.0;
  /* the light runs up both sides of the ring from the foot of it, where the Core is */
  float run = (PI - abs(a)) * uAt.z, end = uOpen * PI * uAt.z, there = 1.0 - smoothstep(end - 14.0, end + 1.0, run) * step(uOpen, 0.995);
  float past = abs(r - uAt.z) - uSize.x, ring = clamp(0.5 - past / uPx, 0.0, 1.0) * there;
  float vein = noise(p * 0.055 + 3.0) * 0.6 + noise(p * 0.16) * 0.4;
  light += all * there * (exp(-max(past, 0.0) / 5.0) * 0.26 + exp(-max(past, 0.0) / 17.0) * 0.09);
  /* inside, the light on its way out to the ring: faint rays, and the one beam that is his */
  float inner = smoothstep(uSize.z, uSize.z + 12.0, r) * (1.0 - smoothstep(uAt.z - uSize.x - 6.0, uAt.z, r));
  light += all * inner * there * 0.13 * sq(noise(way * 5.0 + 9.0) * 0.55 + noise(way * 13.0) * 0.45);
  float to = uHsv.x * 2.0 * PI;
  vec2 aim = vec2(sin(to), -cos(to));
  float along = dot(p, aim), off = abs(dot(p, vec2(-aim.y, aim.x)));
  vec3 mine = hsv(uHsv.x, 1.0, 1.0);
  float beam = step(0.0, along) * smoothstep(uSize.z - 2.0, uSize.z + 6.0, along) * step(along, uAt.z) * uOpen * uPart.y;
  light += beam * mine * (exp(-sq(off / 1.1)) * 0.9 + exp(-off / 5.0) * 0.24);
  light = mix(light, glass(all * (0.84 + 0.24 * vein), way * (r - uAt.z) / uSize.x, L), ring);
  cover = max(cover, ring);
  /* the knob on the ring */
  vec2 k = p - aim * uAt.z;
  float aim_ = uOpen * uPart.y, kr = length(k), K = uSize.y * uOpen + 0.01, gap = clamp(0.5 - (kr - K - 2.5) / uPx, 0.0, 1.0) * aim_;
  light = mix(light, vec3(0.0), gap);
  cover = max(cover, gap);
  light += mix(mine, vec3(1.0, 0.95, 0.96), 0.3) * exp(-sq((kr - K - 3.4) / 0.9)) * 0.85 * aim_;
  light = mix(light, glass(mine, k / K, L), clamp(0.5 - (kr - K) / uPx, 0.0, 1.0) * aim_);
  if (uPart.x > 0.5) rod(uSlide.x, hsv(uHsv.x, clamp((uSlide.w - vP.y) / (uSlide.w - uSlide.z), 0.0, 1.0), max(uHsv.z, 0.3)), uHsv.y, L, light, cover);
  if (uPart.x > 0.5) rod(uSlide.y, hsv(uHsv.x, uHsv.y, clamp((uSlide.w - vP.y) / (uSlide.w - uSlide.z), 0.0, 1.0)), uHsv.z, L, light, cover);
  o = laid(light, cover) * smoothstep(0.0, 0.25, uOpen);
  /* the drop in the middle: his colour as the pen lays it, flat where he reads it, glass only at its edge */
  float D = uSize.z * uOpen + 0.01, dr = r / D, mid = clamp(0.5 - (r - D) / uPx, 0.0, 1.0);
  vec3 c = asLaid(uCol), edge = min(glass(c, p / D, L), vec3(0.83));
  float dim = 1.0 - smoothstep(0.02, 0.22, max(max(c.r, c.g), c.b));
  vec3 halo = (c * 0.34 + CATCH * dim * 0.12) * exp(-max(r - D, 0.0) / 7.0) * uOpen;
  o.rgb += halo * (1.0 - o.a);
  o = mix(o, vec4(mix(c, edge, smoothstep(0.8, 1.0, dr)) + CATCH * dim * 0.5 * smoothstep(0.88, 1.0, dr), 1.0), mid * uOpen);
}`;

/* ---------- 9. the home ---------- */

export const FS_HOME = `${HEAD}
uniform vec2 uAt, uSeat;                 // the diamond's middle; where the Core will sit in the chamber
uniform float uR;
uniform vec4 uIs;                        // the Core, the light half, the shadow half, its mesh: how much of each there is
uniform float uOpen;                     // 0 closed; the halves part and the light falls to its seat; 1 gone
uniform float uSpark;                    // where the spark runs on the light's edge, under 0 when it doesn't
uniform vec3 uInk;                       // the pen's own colour, which the Core takes on as it falls
const vec3 PINK = vec3(1.0, 0.31, 0.541), RED = vec3(0.78, 0.2, 0.13), TEAL = vec3(0.388, 0.722, 0.745);
float seg(vec2 p, vec2 a, vec2 b, out float t) {
  vec2 e = b - a;
  t = clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0);
  return length(p - a - e * t);
}
void main() {
  float go = uOpen, part = 1.5 * go * go * (3.0 - 2.0 * go), zoom = 1.0 + 3.2 * go * go;
  vec2 mid = mix(uAt, vec2(uAt.x, mix(uAt.y, uSeat.y, go * go)), go);
  vec2 q = (vP - mid) / (uR * zoom);
  float px = uPx / (uR * zoom), gone = 1.0 - smoothstep(0.55, 0.95, go);
  vec3 light = vec3(0.0);

  /* the left half: raw light. A fan of it between the Core and the edge, and the edge itself, white-hot and never still */
  vec2 l = q + vec2(part, 0.0);
  /* only as far as it is drawn: its end is a round tip, and its glow ends with it */
  float t1, t2, g1 = clamp(uIs.y * 2.0, 0.001, 1.0), g2 = clamp(uIs.y * 2.0 - 1.0, 0.0, 1.0);
  float d1 = seg(l, vec2(0.0, -1.0), mix(vec2(0.0, -1.0), vec2(-1.0, 0.0), g1), t1), d2 = 1e3;
  if (g2 > 0.0) d2 = seg(l, vec2(-1.0, 0.0), mix(vec2(-1.0, 0.0), vec2(0.0, 1.0), g2), t2);
  float d = min(d1, d2), u = d1 < d2 ? t1 * g1 * 0.5 : 0.5 + t2 * g2 * 0.5;
  float grown = smoothstep(0.0, 0.04, uIs.y);
  float flow = d < 0.8 ? noise(vec2(u * 11.0 - uT * 0.7, d * 9.0)) * 0.65 + noise(vec2(u * 29.0 - uT * 1.5, d * 20.0 + 7.0)) * 0.35 : 0.5;
  float within = step(l.x, 0.0) * step(-1.0, -(abs(l.x) + abs(l.y)));
  float thick = 0.016 + 0.014 * flow;
  vec3 c = mix(PINK, mix(RED, PINK, 0.2) * 1.25, smoothstep(0.2, 0.5, 0.5 - abs(u - 0.5)));
  float outer = 1.0 - within;
  light += grown * (c * exp(-d / (0.05 + 0.05 * flow)) * 0.9 + hotOf(c) * exp(-d * d / (thick * thick)) * 1.15 + vec3(1.0, 0.86, 0.9) * exp(-d * d / (0.16 * thick * thick)) * 0.9 + c * exp(-d / 0.24) * 0.15 * (0.5 + outer));
  float ang = atan(l.y, -l.x + 1e-4), rad = length(l), rays = 0.0;
  if (within > 0.0 && uIs.y > 0.75) rays = pow(noise(vec2(ang * 9.0, uT * 0.22)) * 0.6 + noise(vec2(ang * 27.0 + 5.0, uT * 0.35 + rad * 0.7)) * 0.4, 2.4);
  float fan = within * rays * smoothstep(0.0, 0.25, uIs.y - 0.75) * (0.12 + 0.75 * exp(-rad * 2.2) + 0.55 * exp(-d * 6.0));
  light += mix(PINK, RED * 1.2, smoothstep(0.1, 0.9, rad)) * fan * 1.1;
  if (uSpark >= 0.0) {
    float run = u - uSpark;
    light += hotOf(PINK) * exp(-d * d / 0.0012) * exp(-sq(max(run, 0.0) / 0.012)) * exp(min(run, 0.0) / 0.05) * 1.2 * grown;
  }

  /* the right half: Shadow, folded and caged in mesh, lit by the Core and by the light beside it */
  vec2 s = q - vec2(part, 0.0);
  float inS = (1.0 - (abs(s.x) + abs(s.y))) * 0.7071;
  float clothA = clamp(min(inS, s.x) / px + 0.5, 0.0, 1.0) * smoothstep(-0.05, 0.05, uIs.z * 1.15 - length(s));
  if (clothA > 0.0) {
  vec3 f = folds(s * 300.0 + vec2(26.0, 0.0), uT * 0.16 + (1.0 - uIs.z) * 2.6 + go * 3.0, 4.0);
  vec3 n = normalize(vec3(-f.xy * 46.0, 1.0));
  vec3 toL = normalize(vec3(-s + vec2(-0.06, 0.0), 0.24));
  float lit = max(dot(n, toL), 0.0), fall = 1.0 / (1.0 + dot(s, s) * 5.5);
  float shine = pow(max(dot(n, normalize(toL + vec3(0.0, 0.0, 1.0))), 0.0), 22.0);
  vec3 cloth = mix(PINK, TEAL, smoothstep(0.05, 0.55, length(s))) * (0.5 * lit * lit * fall + 0.5 * shine * fall) + TEAL * 0.035 * f.z;
  cloth += TEAL * 0.2 * pow(max(dot(n, normalize(vec3(0.8, -0.35, 0.35))), 0.0), 5.0);
  /* the mesh lies on the folds, so it rides up and down with them */
  vec2 w = s + vec2(0.05, 0.035) * (f.z - 0.4) + 0.02 * vec2(sin(s.y * 7.0), sin(s.x * 6.0));
  vec2 cell = w * 8.5, near = abs(fract(cell) - 0.5), fw = vec2(px * 8.5);
  vec2 strand = 1.0 - smoothstep(vec2(0.0), fw * 1.1 + 0.02, 0.5 - near);
  float order = fract(sin(floor(cell.x + 0.5) * 12.3) * 43.0) * 0.5 + 0.5 * s.x;
  float woven = max(strand.x, strand.y) * smoothstep(order - 0.1, order + 0.1, uIs.w * 1.3);
  cloth += TEAL * woven * (0.1 + 0.85 * lit * fall + 0.35 * shine);
  light += cloth * clothA;
  }
  float e1, e2, de = min(seg(s, vec2(0.0, -1.0), vec2(1.0, 0.0), e1), seg(s, vec2(1.0, 0.0), vec2(0.0, 1.0), e2));
  light += TEAL * (exp(-de * de / 0.00012) * 0.75 + exp(-de / 0.035) * 0.16) * uIs.w * step(-0.002, s.x);
  light += TEAL * 0.35 * exp(-s.x * s.x / 0.00004) * step(abs(s.y), 1.0) * uIs.w;
  light *= gone;

  /* the Core: the one light. As the halves part it swells, falls, and takes the colour of the pen in hand */
  float r = length(vP - mid) / uR;
  float size = 0.052 * (1.0 + 1.4 * sin(PI * clamp(go * 1.4, 0.0, 1.0)));
  vec3 own = mix(PINK, uInk, smoothstep(0.35, 0.9, go));
  float lick = noise(vec2(atan(vP.y - mid.y, vP.x - mid.x + 1e-3) * 2.5, r * 6.0 - uT * 1.4));
  float core = exp(-sq(r / size)) * 1.5 + exp(-r / (0.075 + 0.05 * lick)) * 0.8 + exp(-r / 0.33) * (0.18 + 0.3 * sin(PI * clamp(go * 1.3, 0.0, 1.0)));
  float trail = go > 0.0 ? exp(-abs(vP.x - mid.x) / (3.0 + 5.0 * go)) * smoothstep(uAt.y - 20.0, mid.y, vP.y) * step(vP.y, mid.y) * sin(PI * go) * 0.55 : 0.0;
  light += (mix(own, hotOf(own), exp(-r / 0.05)) * core + own * trail) * uIs.x * (1.0 - smoothstep(0.86, 1.0, go));
  o = vec4(tame(light), 1.0 - smoothstep(0.45, 0.85, go));
}`;
