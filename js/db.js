/* The metadata db: what must not drift. Counts, sizes, tools, colours and contracts the code reads.
   Every value here is ruled (see DESIGN.md and tools/settled.md). Tuning numbers still being played with live in FEEL. */

export const VERSION = 'α0.1.2';

export const DB = {
  story: { w: 1206, h: 2144 },               /* the saved story picture, 9:16, the pack's own size */
  layerCap: 12,                               /* the most layers ever offered; the phone's own ceiling is measured under it */
  tools: ['pencil', 'glow', 'mesh', 'shadow', 'eraser'],
  lux: ['pencil', 'glow'],
  umbra: ['mesh', 'shadow', 'eraser'],
  shelf: {                                    /* DESIGN.md rule 6 */
    rx: 150, ry: 62, scale: 1.45, target: 44,
    angles: { pencil: 168, glow: 136, mesh: 58, shadow: 26, eraser: -14 }
  },
  /* which strings each pen carries (DESIGN.md: pen settings) */
  strings: {
    pencil: ['size', 'opacity', 'taper'],
    glow: ['size', 'softness', 'opacity', 'taper'],
    mesh: ['size', 'opacity', 'catch', 'taper'],
    shadow: ['size', 'softness', 'opacity'],
    eraser: ['size', 'softness', 'opacity']
  },
  sizeRange: [0.45, 120],                     /* stroke radius in story pixels: the thinnest is a hair, one pixel on his screen */
  lamp: { off: '#2c4a4e', dim: '#3f6b70', catch: '#8fc9ce' },
  tones: {
    deep: { face: '#03080a', alpha: 0.88, edge: '#2c4a4e', text: '#5b8a8f', head: '#3f6b70' },
    dusk: { face: '#24393d', alpha: 0.62, edge: '#5f9095', text: '#a9cfd3', head: '#7fb0b5' }
  },
  defaultTone: 'deep',
  backgrounds: [
    { id: 'black', c: '#000000' },
    { id: 'teal', c: '#263c40' },
    { id: 'none', c: null }
  ],
  own: [
    { name: 'sapphire', c: '#4a8cff' }, { name: 'amethyst', c: '#9b5cff' }, { name: 'ametrine', c: '#d67ac8' },
    { name: 'prism orange', c: '#ffaa46' }, { name: 'citrine', c: '#ffd64a' },
    { name: 'Nate-RGB red', c: '#ac3827' }, { name: 'Nate-RGB cyan', c: '#65c8cf' },
    { name: 'deep cosmic teal', c: '#63b8be', ramp: ['#0c1718', '#263c40', '#476368', '#63b8be', '#86bbc0', '#b0d9dd', '#cae9ef'] }
  ],
  igNine: ['#ffffff', '#000000', '#4397ef', '#70c050', '#f6ca5b', '#ef8c34', '#eb4856', '#d12d69', '#a320ba'],
  /* white is never laid by a pen: the brightest a pen can reach is this (a placed Blind comes in a later version) */
  nearWhite: 0.97
};

/* Tuning: Claude's starting values, to be set by feel on Nate's phone. Each is a number between 0 and 1 unless named. */
export const FEEL = {
  defaults: {
    pencil: { size: 0.467, softness: 0.0, opacity: 1.0, taper: 0.0 },
    glow:   { size: 0.529, softness: 0.45, opacity: 0.85, taper: 0.0 },
    mesh:   { size: 0.749, softness: 0.0, opacity: 0.6, taper: 0.0, catch: 0.0 },   /* catch starts at zero: he raises it when the piece wants it */
    shadow: { size: 0.718, softness: 0.35, opacity: 1.0, taper: 0.0 },
    eraser: { size: 0.686, softness: 0.2, opacity: 1.0, taper: 0.0 }
  },
  glowCore: 1.6,      /* how bright the white tube inside the neon is (past the knee, so it reads white) */
  glowHalo: 1.0,      /* how strong the colour glow just outside the tube is */
  glowRim: 1.2,       /* how strong the colour edge of the tube is */
  shoulderKnee: 0.78, /* where bright light starts bending softly toward near-white */
  taperLen: 140,      /* story pixels the tail can thin over at full taper */
  taperSpeed: 0.35,   /* story pixels per millisecond: a lift faster than this counts as a flick */
  holdMs: 380         /* how long a press is a hold */
};
