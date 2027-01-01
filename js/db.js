/* The metadata db: what must not drift. Counts, sizes, tools, colours and contracts the code reads.
   Every value here is ruled (see DESIGN.md and tools/settled.md). Tuning numbers still being played with live in FEEL. */

export const VERSION = 'α1.2';

export const DB = {
  /* the piece's own version: 1, or 2 as soon as a shape is in it (α0.5), so an app from before the shapes never draws one
     wrong and saves over it */
  /* 3: a flat shape is in it (α0.6); 4: a line of the blend brush's paint (α0.9); 5: heat (α1.0);
     6: heat that says which one it is (α1.2) */
  piece: { plain: 1, shapes: 2, flat: 3, wet: 4, heat: 5, hues: 6 },
  story: { w: 1206, h: 2144 },               /* the saved story picture, 9:16, the pack's own size */
  layerCap: 12,                               /* the most layers ever offered; the phone's own ceiling is measured under it */
  tools: ['pencil', 'glow', 'blend', 'mesh', 'shadow', 'eraser'],   /* the blend brush: α0.4.2, his ask for a gradient between colours */
  /* a pen without a lamp of its own (α1.0): it stands on another one's. The heat pen shares the glow pen's, the last of its tips */
  guests: { heat: 'glow' },
  /* the heat pen's colours (α1.0: "black, red, orange, yellow, white in the middle").
     climb: on the way from black (0) to white (1), where each of the screen's three lights begins and where it is full.
     top: how bright each is there. ember: how the chamber is lit while the pen is in hand.
     mark: its own small sign, from the outside in */
  heat: { climb: { red: [0, 0.42], green: [0.24, 0.86], blue: [0.64, 1] }, top: [1.35, 1.29, 1.19], ember: '#ff6a1c',
    mark: ['#c2140c', '#ff8a1e', '#ffe9a8'],
    /* the whole spectrum (α1.2), as a heat camera shows it: nine colours from cold to white, even steps apart. ink: the one colour
       that stands for all of it, for the chamber's light. js/hues.js makes the same kind of way out of any colour */
    all: {
      way: ['#000000', '#14105a', '#243ce6', '#7828eb', '#d628aa', '#f02c28', '#ff8214', '#ffde46', '#fffaec'],
      ink: '#b03ae0', mark: ['#2f48ea', '#f02c28', '#ffde46']
    }
  },
  lux: ['pencil', 'glow'],
  umbra: ['mesh', 'shadow', 'eraser'],
  shelf: {                                    /* DESIGN.md rule 6: the pens stand on the basin's slope round the Core (α0.3) */
    rx: 128, ry: 70, scale: 1.45, target: 44,
    angles: { pencil: 184, glow: 146, blend: 106, mesh: 66, shadow: 32, eraser: -6 }
  },
  /* the basin's rim (α0.3, DESIGN.md rule 14): what he reaches for mid-drawing, up the two walls.
     inset: points from the side of the view; low and high: points up from the bottom of the view */
  rim: { inset: 30, low: 30, high: 82, left: ['undo', 'redo'], right: ['layers', 'pen'] },
  /* the basin's seam clears every lamp's touch reach by this many points (α0.3) */
  basinClear: 6,
  basinWide: 0.6,                            /* the seam's arc is this many view-widths wide (α0.3) */
  /* REAL LUX (α0.3, DESIGN.md rule 15): obsidian and one light. floor / ceiling: how strongly the two bands outside the
     drawing carry the pen's tint and the deep teal; catchFrom → catchTo: where across a lamp its satin face turns into
     the sharp catch facing the Core; grain: how much of the teal grain shows in a membrane's face */
  realLux: { deep: '#0c1718', floor: 0.3, ceiling: 0.85, catchFrom: 0.52, catchTo: 0.64, grain: 0.22 },
  /* which strings each pen carries (DESIGN.md: pen settings) */
  /* the tips (α0.5, his ask: "change the pen shape … stamp a little hexagon or a ball"): what a light pen lays. line is the
     pen as it always was. One more shape is one entry here, its light in js/shapes.js, its glyph in js/ui.js */
  tips: ['line', 'ball', 'hexagon', 'disc', 'ring', 'plate', 'eye'],
  /* the flat ones (α0.6, his words: "just 2D pen shapes too … bokeh can only be 2D"): light out of focus is printed in the shape
     of the lens's opening, so it has no side to turn. disc: the lens wide open. ring: a mirror lens. plate: a hexagon, six
     blades half closed. eye: a cat's eye, what a disc becomes near the edge of a photo */
  flat: ['disc', 'ring', 'plate', 'eye'],
  tipNames: { plate: 'hexagon', eye: 'cat\'s eye' },      /* where the word on the screen isn't the name in here */
  tipped: ['pencil', 'glow'],                 /* the pens that carry a tip */
  /* turn: which way a shape faces when it is only tapped, in radians, upright on the screen (0 right, -1.57 up); most: the widest
     radius a drag can give, in story pixels; least: a tap that would lay one smaller than this, in screen points from its middle to
     its edge, lays nothing and says how (α0.7: a stray tap left a speck) */
  shape: { turn: { ball: -2.2, hexagon: -1.5708, disc: 0, ring: 0, plate: -1.5708, eye: 0 }, most: 2400, least: 1.2 },
  /* a flat shape has no tail and no waves; it has a rim instead: how much of its light gathers at its edge (α0.6) */
  tipDrops: ['taper', 'steady'],
  strings: {
    pencil: ['size', 'softness', 'opacity', 'taper'],
    glow: ['size', 'softness', 'opacity', 'taper'],
    heat: ['size', 'softness', 'opacity'],      /* its opacity is how fast it climbs, and says so */
    mesh: ['size', 'opacity', 'catch', 'taper'],
    blend: ['size', 'softness', 'opacity'],
    shadow: ['size', 'softness', 'opacity'],
    eraser: ['size', 'softness', 'opacity']
  },
  /* the zoom (α0.4.2): up to max times; under snap it is the whole piece again; a line younger than grace ms is taken
     back when a second finger lands to pinch */
  zoom: { max: 6, snap: 1.06, grace: 220, penGrace: 90 },
  /* the lever (α0.4.2): the bar's width, its touch box, how far a pull goes before it moves the basin, the slide's
     time, and how far up from the bottom the bar waits when the basin is down */
  lever: { w: 34, hitW: 72, hitH: 44, pull: 18, ms: 220, low: 10, drop: 2 },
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
    { name: 'Nate-RGB red', c: '#ac3827' }, { name: 'red red', c: '#ff0a14' }, { name: 'crimson', c: '#c8001e' },   /* α0.7: "I need red red" */
    { name: 'Nate-RGB cyan', c: '#65c8cf' },
    { name: 'deep cosmic teal', c: '#63b8be', ramp: ['#0c1718', '#263c40', '#476368', '#63b8be', '#86bbc0', '#b0d9dd', '#cae9ef'] }
  ],
  /* the inner arc's angles: ten stand on it since the two reds, so it opens a little under the Core's height (α0.7) */
  ownArc: { from: 190, to: -10 },
  /* the colour circle (α0.7), in points. r: its radius at most; tube: half as thick as the circle is; touch: how wide the band is
     that takes the finger; knob: the drop on it; drop: the one in the middle, as a share of the radius; hint, air: the line of
     words over the dots and the room over that; top: how far under the safe top it may reach; side: from the walls to the slides;
     dot: the room a dot of the outer arc keeps */
  wheel: { r: 104, tube: 12, touch: 44, knob: 16, drop: 0.42, hint: 32, air: 16, top: 62, side: 8, dot: 26 },
  /* the outer colours' arc: its radius and angles, how far a dot's centre stays from the side of the view, and how much it
     rises for every point it is drawn in under rise; inner: the inner arc's radius, and its share of the outer one when there
     is less room (α0.4.4, measured: every dot keeps 41 points or more to its neighbours from 320 wide up) */
  outerArc: { r: 182, from: 166, to: 14, side: 24, rise: 160, lift: 2.4, inner: 118, share: 0.786 },
  igNine: ['#ffffff', '#000000', '#4397ef', '#70c050', '#f6ca5b', '#ef8c34', '#eb4856', '#d12d69', '#a320ba'],
  /* white is never laid by a pen: the brightest a pen can reach is this (a placed Blind comes in a later version) */
  nearWhite: 0.97,
  /* the pens by name, as the shelf says them for a moment when one is picked (α0.2) */
  toolNames: {
    pencil: 'pencil', glow: 'glow pen', heat: 'heat pen', blend: 'blend brush', mesh: 'mesh marker', shadow: 'shadow tool', eraser: 'eraser'
  },
  /* pen mode (α0.2), from the pen proof on his iPhone 16 Pro, 19 Dec 2026 (proof/, results in tools/pen_proof_2026-12-19.json) */
  pen: {
    /* the phone reports contact sizes in steps of about 12 points: his pen tip read 24.3 or 36.4, his fingertip 36.4,
       so size cannot tell a pen from a finger; a contact past this radius (points) is a hand resting and never draws */
    palmR: 54,
    /* where the line lands against the tip: 0.3 mm off on his phone, less than the line's own width, so no correction */
    offset: [0, 0],
    /* steady (rebuilt in α0.8), in screen points.
       back, fore: how far the stretches it looks at reach behind a point and ahead of it. The furthest fore is what it trails
         the tip by (21 points, 3.5 mm: "I gotta know what I drew"), plus the gap to the next touch.
       wide: the same, both ways, once the pen has lifted and the whole line is known. settle: the furthest the lift may still move
         a point (a quarter of a millimetre), worked out every so many points, at so many stops at most;
         a line so long that they would stand further than `apart` stays as it lies.
       wave: how far a line may stray from a gentle curve and still be taken for one with a wave on it. length: about one wave;
       missed: averaged over that length, what is still off to one side is a bend of his that the curve missed. Up to the first
         number the curve is trusted, from the second on it is not used.
       bend: how many times better a curve has to fit than a straight line before it is believed.
       least: the shortest stretch. middle: how much a stretch counts that only just reaches the point. samples: points read on it.
       ends: over how much line it leaves its exact start and lands on the tip.
       turn: what turns this many degrees, read over each of the chords, is a corner of his. corner: over how much line it leans to
         the corner's own point.
       crest, crests, round: read over `crest`, his small round strokes turn 56 degrees or more at the top and the glass's waves
         under 50 nearly everywhere on his lines. From the first number to the second the line is let go, fully within `round`
         of the crest, not at all past the second.
       slow, fast: points a second. Below slow it works fully, above fast not at all.
       Chosen 30 Dec 2026 on hills, slopes, brackets, rounds, corners and teeth with the wobble of his own recorded lines laid on
       them (tools/pen_check.py). */
    steady: {
      back: [0, 8, 16, 26, 38, 52, 70], fore: [0, 7, 14, 21], ends: 22, slow: 400, fast: 1200,
      wide: [0, 8, 16, 26, 38, 52, 70], settle: 1.5, every: 3, stops: 700, apart: 6,
      wave: 8, length: 30, missed: [1.6, 2.6], bend: 4, least: 10, middle: 0.2, samples: 17,
      turn: 56, chords: [7, 12, 18], corner: 10,
      crest: 6, crests: [52, 62], round: [6, 14]
    },
    /* a resting hand (α0.4.3): a contact down longer than ms (milliseconds) that has moved less than move (points, about
       1.7 mm on his phone) since it landed is the hand, not the pen; the next contact to land draws and its dot is taken back */
    rest: { ms: 250, move: 10 }
  },
  /* keeping the piece (α0.4.4), in milliseconds. soon: after a change of colour, pen or layer; rest: after a line, so no
     save starts under the next one; longest: sketching without a rest, the newest lines are kept at least this often;
     lift: how soon to look again when a save finds a line down. tries, again: opening the kept piece, before giving up */
  keep: { soon: 400, rest: 600, longest: 5000, lift: 500, tries: 3, again: 300 },
  /* key colour for the save: one flat colour a video editor can cut out; the save proposes the one furthest from the piece's colours */
  keys: [
    { id: 'green', c: '#00ff00' },
    { id: 'blue', c: '#0000ff' },
    { id: 'magenta', c: '#ff00ff' }
  ],
  /* on a key, ground the light covers less than this (2%, about 5 of 255) is bare and becomes the key;
     everything else is the piece on black */
  keyEdge: 0.02,
  /* the link (α0.4): the phone as a drawing tablet, the PC as the big screen. Lines go device to device, never through a server */
  link: {
    /* the handshake helper: PeerJS's free public one (his ruling, 20 Dec 2026). It introduces the two devices and sees only
       their network addresses and the handshake, never a line. Swappable for his own (a Cloudflare Worker) before the product. */
    helper: { host: '0.peerjs.com', port: 443, secure: true, path: '/' },
    /* the whole connection config, so PeerJS's own default relays (TURN) never come in: from the link probe, 20 Dec 2026,
       on his network the phone and the PC linked directly once the phone showed its real address (the camera allows that) */
    ice: [{ urls: 'stun:stun.l.google.com:19302' }],
    prefix: 'culx',                 /* the PC's name on the helper: this, then six letters */
    letters: 'abcdefghjkmnpqrstuvwxyz23456789',
    codeLen: 6,
    connectMs: 12000,               /* how long one try to link gets */
    retryMs: [400, 1000, 2000, 4000, 8000],   /* the waits before each try to link again after a drop, the last one repeating */
    chunk: 15000,                   /* bytes per message at most, under PeerJS's 16300 (it drops bigger ones silently) */
    slice: 6000,                    /* characters a part starts from; halved until the packed part fits under chunk */
    pingMs: 1000,                   /* how often the two clocks are compared */
    /* α0.4.5. quiet: this many beats missed (a beat is one pingMs) and the PC shows its code again. byeMs: a goodbye gets
       this long to arrive before the wire closes. nameTries, nameMs: the PC asks for its own name this often before it takes
       another one for this tab. darkMs: graphics taken away and not given back after this long, the PC opens itself again.
       speaks: goes up when the lines sent carry something an older app cannot draw */
    quiet: 5,
    byeMs: 500,
    saidMs: 6000,                   /* how long the phone says that another one took the PC */
    nameTries: 3,
    nameMs: 2000,
    darkMs: 5000,
    /* 2: the shapes (α0.5); 3: the flat ones (α0.6); 4: the blend brush's paint (α0.9); 5: heat (α1.0); 6: its colours (α1.2) */
    speaks: 6
  },
  /* the PC (α0.4, statute Art. 8): a fixed 1920 x 1080 stage scaled to the window; every piece at its seat.
     frame: the story frame's height upright; wide: its width when the phone is held sideways (the frame turns with it) */
  /* the phone held sideways (α0.4, his ruling 20 Dec: "Need special hud layout for 16:9"; the piece lies across the screen).
     The 9:16 piece turns to fill the wide screen; the basin flattens along the bottom; the rim stands on the side walls.
     rx, ry, angles: the pens' ellipse, spread wider so no two touch areas meet; coreUp: the Core's height over the bottom;
     wide: the seam's width in view-widths */
  land: {
    rx: 210, ry: 60, coreUp: 48, wide: 0.9, rampTop: 92,
    angles: { pencil: 190, glow: 150, blend: 104, mesh: 58, shadow: 30, eraser: -10 }
  },
  pc: { stage: { w: 1920, h: 1080 }, frame: 980, wide: 1100, side: 300, margin: 60 }
};

/* Tuning: Claude's starting values, to be set by feel on Nate's phone. Each is a number between 0 and 1 unless named. */
export const FEEL = {
  /* steady starts all the way up since α0.8 (his yes, 30 Dec); it only works in pen mode */
  defaults: {
    pencil: { size: 0.467, softness: 0.0, opacity: 1.0, taper: 0.0, steady: 1.0, rim: 0.35 },
    glow:   { size: 0.529, softness: 0.45, opacity: 0.85, taper: 0.0, steady: 1.0, rim: 0.35 },
    /* the heat pen (α1.0): opacity is how fast it climbs; its own numbers are in js/heat.js */
    heat:   { size: 0.78, softness: 0.55, opacity: 0.5, taper: 0.0, steady: 1.0 },
    /* catch starts at zero: he raises it when the piece wants it */
    mesh:   { size: 0.749, softness: 0.0, opacity: 0.6, taper: 0.0, catch: 0.0, steady: 1.0 },
    /* the blend brush (α0.4.2, wet paint since α0.9): opacity is its strength, softness how gently its edge fades into what it
       leaves alone; the paint's own numbers are in js/wet.js */
    blend:  { size: 0.78, softness: 0.7, opacity: 0.85, taper: 0.0, steady: 1.0 },
    shadow: { size: 0.718, softness: 0.35, opacity: 1.0, taper: 0.0, steady: 1.0 },
    eraser: { size: 0.686, softness: 0.2, opacity: 1.0, taper: 0.0, steady: 1.0 }
  },
  glowCore: 1.6,      /* how bright the white tube inside the neon is (past the knee, so it reads white) */
  glowHalo: 1.0,      /* how strong the colour glow just outside the tube is */
  glowRim: 1.2,       /* how strong the colour edge of the tube is */
  shoulderKnee: 0.78, /* where bright light starts bending softly toward near-white */
  taperLen: 140,      /* story pixels the tail can thin over at full taper */
  taperSpeed: 0.35,   /* story pixels per millisecond: a lift faster than this counts as a flick */
  holdMs: 380,        /* how long a press is a hold */
  noteMs: 1200,       /* how long "pen mode" / "finger mode" stays under the switch (α0.2) */
  steadyPauseMs: 100, /* the pen still this long: the line steady was holding back lands at the tip (α0.2) */
  tapSlop: 10         /* screen points a press may slide and still be a tap; past it, on a shelf lamp in pen mode, it is a line */
};
