"""The heat pen (α1.0, his words, 31 Dec: "you press and it climbs by itself, black, red, orange, yellow, white in the middle").
Every line draws a real case in the app and measures the picture.
Run: python3 tools/heat_check.py [<folder of an α0.9 build>]   (CUL_ROOT=<folder> checks another copy)
The older build proves that it never opens a piece with heat in it and saves over it."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import ARGS, ROOT, URL, phone
from localserve import serve
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OLD = sys.argv[1] if len(sys.argv) > 1 else None
OUT = []


def line(what, ok, note=''):
    OUT.append({'what': what, 'result': 'PASS' if ok else 'FAIL', 'note': str(note)})
    print('PASS' if ok else 'FAIL', what, ' ·', note, flush=True)


TOOLS = open(os.path.join(HERE, 'blend_check.py')).read().split('HAND = """')[1].split('"""')[0]
HAND = TOOLS + """;(() => { const A = __app;
  /* a line of heat: each point with the milliseconds it took. frames: drawn as it goes, or all at once */
  window.hot = (pts, ms, set = {}, o = {}) => { A.piece.tool = 'heat'; Object.assign(A.piece.tools.heat, { size: 0.78, softness: 0.55, opacity: 0.5, of: 'ember' }, set);
    let t = 5000; A.mirror = true; A.startStroke(pts[0][0], pts[0][1], t); if (o.frames) A.frame(t);
    for (const p of pts.slice(1)) { A.addPoint(p[0], p[1], t += ms); if (o.frames) A.frame(t); }
    if (o.hold) return; A.endStroke(false); A.mirror = false; };
  window.shot = () => { A.snapshot(); return A._snap; };
  window.at = (s, x, y) => { const i = (Math.round(y) * 1206 + Math.round(x)) * 4; return [s[i], s[i + 1], s[i + 2]]; };
  window.down = (s, x, y0, y1) => { const out = []; for (let y = y0; y <= y1; y++) out.push(at(s, x, y)); return out; };
})()"""


def ready(pg):
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate('window.__home && __home.dismiss(true)')
    pg.wait_for_timeout(60)


def heat(p):
    """one number for how hot a colour is: its three lights together"""
    return sum(p)


def colours(pg):
    ev = pg.evaluate
    r = ev("""(() => { const out = []; [4, 20, 60, 160].forEach(ms => { hot(ln(200, 600, 1000, 600, 40), ms); out.push(at(shot(), 600, 600)); wipe(); }); return out; })()""")
    line('a quick line is red', r[0][0] > 220 and r[0][1] < 0.35 * r[0][0] and r[0][2] < 12, r[0])
    line('slower is hotter, every step of the way', all(heat(b) > heat(a) + 8 for a, b in zip(r, r[1:])), r)
    r = ev("""(() => { const out = []; let odd = 0; for (let k = 0; k < 9; k++) { hot(ln(200, 600, 1000, 600, 40), 10); const s = shot(); out.push(at(s, 600, 600));
        for (const c of down(s, 600, 480, 720)) if (c[1] > c[0] || c[2] > c[1]) odd++; }
      return { out, odd, across: down(shot(), 600, 480, 600), most: A_most() }; })()""".replace('A_most()', '__app.maxChannel()'))
    line('going over it again adds up: red, orange, yellow, white', all(heat(b) >= heat(a) for a, b in zip(r['out'], r['out'][1:])) and heat(r['out'][1]) > heat(r['out'][0]) + 40, r['out'])
    line('never a colour that is not on the way from black to white (no green, no blue), after every one of nine passes', r['odd'] == 0, f"{r['odd']} pixels off")
    line('white in the middle, and never the screen\'s own white', min(r['out'][-1]) > 190 and r['most'] <= 247, f"{r['out'][-1]}, most {r['most']}")
    first = [next(i for i, c in enumerate(r['across']) if c[k] > 40) for k in range(3)]
    line('from the outside in: black, then red, then yellow, then white', first[0] < first[1] < first[2], f'lit from pixel {first}')
    ev('wipe()')
    r = ev("(() => { hot(ln(200, 600, 1000, 600, 40), 10); hot(ln(200, 600, 1000, 600, 40), 10); return down(shot(), 600, 480, 600); })()")
    jump = max(abs(a[k] - b[k]) for a, b in zip(r, r[1:]) for k in range(3))
    line('no hard step between two warmths, gone over twice', jump < 30, f'biggest step {jump} of 255')
    ev('wipe()')
    r = ev("""(() => { const out = []; for (const size of [0, 0.1, 0.3, 0.6, 0.78, 1]) { hot(ln(150, 600, 1050, 600, 90), 12, { size }); const s = shot(), row = [];
        for (let x = 350; x < 850; x++) row.push(at(s, x, 600).reduce((a, b) => a + b, 0)); out.push([size, Math.min(...row), Math.max(...row)]); wipe(); } return out; })()""")
    line('no beads along a line, from a hair to the widest', all(hi - lo <= 0.06 * hi + 3 and lo > 60 for _, lo, hi in r), r)
    r = ev("""(() => { hot(ln(200, 600, 1000, 600, 50), 12, { softness: 0 }); const a = down(shot(), 600, 440, 600); wipe();
      hot(ln(200, 600, 1000, 600, 50), 12, { softness: 1 }); const b = down(shot(), 600, 440, 600); wipe(); return [a, b].map(c => c.filter(p => p[0] > 12 && p[0] < 215).length); })()""")
    line('softness: a steep edge at the bottom, a long one at the top', r[1] > 2 * r[0], f'the edge is {r[0]} and {r[1]} pixels')
    r = ev("""(() => { const out = []; for (const opacity of [0, 0.5, 1]) { hot(Array.from({ length: 21 }, () => [600, 600]), 30, { opacity }); out.push(at(shot(), 600, 600)); wipe(); } return out; })()""")
    line('climb: the same 0.6 seconds held, hotter the higher the string; all the way down it does not climb', heat(r[0]) < heat(r[1]) < heat(r[2]) and r[2][2] > 100 and r[0][1] < 12, r)


def hues(pg):
    """heat in colours (α1.2)"""
    ev = pg.evaluate
    ev("""import('./js/hues.js').then(m => { window.H = m;
      /* how hot a light is on a way, and how far off the way it lies */
      window.onWay = (c, of) => { const w = m.wayOf(of); let best = [0, 9]; for (let i = 0; i < 8; i++) { const e = w[i + 1].map((v, k) => v - w[i][k]), q = e.reduce((a, v) => a + v * v, 0);
          const t = Math.min(1, Math.max(0, e.reduce((a, v, k) => a + v * (c[k] - w[i][k]), 0) / q)), d = Math.hypot(...e.map((v, k) => c[k] - w[i][k] - v * t)); if (d < best[1]) best = [(i + t) / 8, d]; } return best; };
      window.raw = (p, x, y) => { const i = ((2143 - y) * 1206 + x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; }; })""")
    flip = ev("""(() => { hot(ln(200, 300, 1000, 300, 30), 20, { of: 'all' }); const p = layerPx(), a = raw(p, 600, 300), b = (() => { const i = (300 * 1206 + 600) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; })(); wipe(); return a[0] + a[1] + a[2] > b[0] + b[1] + b[2]; })()""")
    if not flip: ev("window.raw = (p, x, y) => { const i = (y * 1206 + x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; }")
    for of in ('all', 'ember', '#4a8cff', '#63b8be', '#ffffff', '#ac3827'):
        r = ev("""of => { const out = []; for (let k = 0; k < 9; k++) { hot(ln(200, 600, 1000, 600, 40), 10, { of }); out.push(onWay(raw(layerPx(), 600, 600), of)); } const most = __app.maxChannel(); wipe(); return { out, most }; }""", of)
        ok = all(b[0] > a[0] or b[0] > 0.98 for a, b in zip(r['out'], r['out'][1:])) and all(d < 0.01 for _, d in r['out']) and r['out'][-1][0] > 0.95
        line(f'heat in {"the whole spectrum" if of == "all" else of}: nine passes climb its own way to white, never off it', ok, [[round(h, 2), round(d, 3)] for h, d in r['out']])
    r = ev("""(() => { for (let k = 0; k < 4; k++) hot(ln(200, 600, 1000, 600, 40), 30, { of: 'all' }); shot(); const c = down(__app._snap, 600, 460, 600), most = __app.maxChannel(); wipe(); return { c, most }; })()""")
    first = [next((i for i, c in enumerate(r['c']) if ok(c)), 999) for ok in (lambda c: c[2] > 90 and c[0] < 90, lambda c: c[0] > 150 and c[2] > 100, lambda c: c[0] > 200 and c[2] < 70 and c[1] < 90, lambda c: c[0] > 200 and c[1] > 150)]
    line('the spectrum from the outside in: blue, violet and magenta, red, yellow', first == sorted(first) and first[-1] < 999 and r['most'] <= 247, f"first seen at pixel {first}, most {r['most']}")
    jump = max(abs(a[k] - b[k]) for a, b in zip(r['c'], r['c'][1:]) for k in range(3))
    line('no hard step between two of its colours', jump < 40, f'biggest step {jump} of 255')
    r = ev("""(() => { const w = Array.from({ length: 90 }, (_, i) => [200 + 9 * i, 700 + 120 * Math.sin(i / 11)]), L = __app.activeLayer(), seed = Math.random; Math.random = () => 0.4; wipe();
      hot(ln(200, 640, 1000, 760, 40), 20, { of: '#63b8be' }); hot(w, 14, { of: 'all' }, { frames: true }); hot(w, 14, { of: 'all' }, { frames: true }); const a = hash(layerPx()); __app.undo(); const none = hash(layerPx()); __app.redo(); const c = hash(layerPx());
      __app.rebuild(L); const d = hash(layerPx()); wipe(); Math.random = seed; return { a, c, d, none }; })()""")
    line('over other heat, frame by frame, after undo and redo, painted again: the very same picture', r['a'] == r['c'] == r['d'] != r['none'], r)
    r = ev("""(() => { const w = Array.from({ length: 60 }, (_, i) => [220 + 12 * i, 700 + 90 * Math.sin(i / 8)]); hot(w, 16, { of: 'all' });
      hot(w, 16, { of: 'all' }, { hold: true }); __app.frame(9000); const a = compPx(); __app.endStroke(false); __app.mirror = false; __app.frame(9010); const b = compPx(); wipe(); return far(a, b, 3); })()""")
    line('what he sees under the finger is what lands, also over heat', r == 0, r)
    r = ev("""(() => { pen('glow', '#4a8cff', { size: 0.8, softness: 0.45, opacity: 0.85 }, ln(200, 700, 1000, 700)); hot(ln(600, 400, 600, 1000, 40), 20, { of: 'all' }); const p = layerPx(); let most = 0, at = 0;
      for (let y = 480; y < 920; y++) { const a = raw(p, 600, y), b = raw(p, 600, y + 1), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > most) [most, at] = [d, y]; } const o = onWay(raw(p, 600, 700), 'all'); wipe(); return { most, at, o }; })()""")
    line('over the glow pen: it reads as heat, with no seam where the two meet', r['most'] < 0.02 and r['o'][1] < 0.25, r)
    r = ev("""(() => { let low = 9; for (const [a, b] of [['all', '#4a8cff'], ['#263c40', '#ffffff'], ['#ffd64a', 'all'], ['#70c050', '#d12d69']]) { const lit = of => { for (let k = 0; k < 6; k++) hot(ln(300, 700, 900, 700, 30), 30, { of }); };
        lit(a); const p = layerPx(); hot(ln(600, 400, 600, 1000, 40), 20, { of: b }); const q = layerPx(); for (let y = 660; y < 740; y += 2) for (let x = 560; x < 640; x += 2) low = Math.min(low, Math.max(...raw(q, x, y).slice(0, 3))); wipe(); } return low; })()""")
    line('two heats crossing leave no dark spot', r > 0.4, r)
    r = ev("""(() => { for (let k = 0; k < 5; k++) hot(ln(300, 700, 900, 700, 40), 30, { of: 'all' }); pen('eraser', 0, { size: 0.9, softness: 0, opacity: 1 }, ln(600, 500, 600, 900)); hot(ln(300, 700, 900, 700, 40), 10, { of: 'all' }); const p = layerPx();
      const a = onWay(raw(p, 600, 700), 'all'); wipe(); hot(ln(300, 700, 900, 700, 40), 10, { of: 'all' }); const b = onWay(raw(layerPx(), 600, 700), 'all'); wipe(); return [a, b]; })()""")
    line('erased, a spot is cold again: the next line starts there from nothing', abs(r[0][0] - r[1][0]) < 0.01 and r[0][1] < 0.01, r)
    r = ev("""(() => { const A = __app; hot(ln(300, 700, 900, 700, 40), 20, { of: 'all' }); const v = A.plain().v, k = A.proposeKey(), o = A.piece.ops[0]; hot(ln(600, 400, 600, 1000, 40), 20, { of: 'ember' }); const c = at(shot(), 600, 700); wipe();
      const old = Object.assign({}, o, { heat: undefined, color: '#ff6a1c' }); A.r.paintStroke(old, A.activeLayer().t); const p = at((A._snap = null, shot()), 600, 700); A.rebuild(A.activeLayer()); return { v, k, c, p }; })()""")
    line('the piece says it has heat in colours; the key offered with the spectrum is green; ember over it stays warm', r['v'] == 6 and r['k'] == 'green' and r['c'][0] > r['c'][1] > r['c'][2], r)
    line('a line from before says nothing, and is ember as it was', r['p'][0] > 220 and r['p'][2] < 12, r['p'])
    r = ev("""(() => { const A = __app, L = A.activeLayer(), q = ln(300, 700, 900, 700, 40), out = {}; for (let k = 0; k < 7; k++) hot(q, 40, { of: 'ember' }); for (const o of A.piece.ops) delete o.heat; A.rebuild(L); out.old = raw(layerPx(), 600, 700);
      hot(q, 10, { of: 'ember' }); out.now = raw(layerPx(), 600, 700); wipe();
      for (let k = 0; k < 4; k++) hot(q, 30, { of: 'all' }); pen('glow', '#4a8cff', { size: 0.8, softness: 0.9, opacity: 0.85 }, ln(300, 860, 900, 860)); out.lit = raw(layerPx(), 600, 712); hot(q, 10, { of: 'all' }); out.on = raw(layerPx(), 600, 712); wipe();
      let snap = 0; pen('glow', '#4a8cff', { size: 0.8, softness: 0.9, opacity: 0.85 }, ln(600, 400, 600, 1000)); const a = layerPx(); hot(ln(300, 700, 900, 700, 40), 10, { of: 'all' }); const b = layerPx();
      for (const x of [440, 470, 500, 530, 560]) for (let y = 560; y < 700; y++) { const d = Math.max(...[0, 1, 2].map(k => Math.abs(raw(b, x, y)[k] - raw(a, x, y)[k]))); if (d > 0) { snap = Math.max(snap, d); break; } } out.snap = snap; wipe();
      hot(q, 10, { of: 'all' }); out.keeps = !!L.t.warmth; A.undo(); out.free = !L.t.warmth; wipe(); return out; })()""")
    line('ember over the white heat of an old line stays white', min(r['now'][:3]) > 0.9 * min(r['old'][:3]) > 0.8, [r['old'], r['now']])
    line('a faint light beside it since doesn\'t make hot heat cold', sum(r['on'][:3]) > 0.97 * sum(r['lit'][:3]), [r['lit'], r['on']])
    line('at the far edge of a glow, heat begins without a step', 0 < r['snap'] < 0.006, r['snap'])
    line('a layer without heat left on it remembers nothing', r['keeps'] and r['free'])
    r = ev("""(() => { const A = __app; A.piece.bg = 'teal'; for (let k = 0; k < 3; k++) hot(ln(300, 700, 900, 700, 40), 30, { of: 'all' }); const a = at(shot(), 600, 700); A.piece.bg = 'black'; const b = at(shot(), 600, 700); wipe(); return [a, b]; })()""")
    line('on a lighter ground its hot middle stays the colour it is', max(abs(x - y) for x, y in zip(*r)) < 12, r)


def wheel(pg):
    """the heat pen's own circle (α1.2)"""
    ev = pg.evaluate
    now = lambda: ev("[__app.piece.tool, __app.piece.tools.heat.of || 'all', __app.ui.mode, __app.piece.color]")
    colour = now()[3]
    ev("delete __app.piece.tools.heat.of; __app.ui.setMode('strings')")
    tap(pg, 'heat-colour')
    hits = ev("[...document.querySelectorAll('#chrome [data-hit]')].map(e => e.dataset.hit)")
    line('the chip beside its strings opens its colours: the ring, the spectrum, ember, no rods, no black', now()[2] == 'colours' and {'wheel-ring', 'heat-all', 'heat-ember', 'own-0', 'ig-0'} <= set(hits) and not {'wheel-vivid', 'wheel-light', 'ig-1'} & set(hits), [h for h in hits if h[:4] in ('whee', 'heat')])
    line('until he picks another one it is the whole spectrum', ev("__app.ui.scene.wheel.aim") is False and now()[1] == 'all')
    tap(pg, 'own-0')
    line('a colour picked: heat in that colour, and the heat pen stays in his hand', now() == ['heat', '#4a8cff', 'rest', colour], now())
    tap(pg, 'core')
    x, y = spot(pg, 'wheel-ring')
    r = float(pg.locator('[data-hit="wheel-ring"]').first.get_attribute('r'))
    pg.mouse.move(x + r, y)
    pg.mouse.down()
    pg.mouse.move(x + r * 0.7, y + r * 0.7, steps=4)
    pg.mouse.up()
    n = now()
    line('slid round the ring: heat in that colour, the other pens keep theirs', n[0] == 'heat' and n[1] not in ('#4a8cff', 'all') and n[2] == 'colours' and n[3] == colour, n)
    tap(pg, 'wheel-take')
    line('the drop goes back to drawing with it', now()[:3] == ['heat', n[1], 'rest'])
    tap(pg, 'core')
    tap(pg, 'heat-ember')
    line('ember is one tap away', now()[:3] == ['heat', 'ember', 'rest'])
    tap(pg, 'core')
    tap(pg, 'heat-all')
    line('and so is the whole spectrum', now()[:3] == ['heat', 'all', 'rest'])
    ev("__app.ui.takeColour('#000000')")
    line('black scooped up is no heat: he keeps the one he had', now()[1] == 'all')
    tap(pg, 'tool-pencil')
    tap(pg, 'core')
    line('the pencil\'s circle is the one it was, with its rods', pg.locator('[data-hit="wheel-vivid"]').count() == 1 and pg.locator('[data-hit="heat-all"]').count() == 0)
    ev("__app.ui.setMode('rest')")
    tap(pg, 'tool-glow')


def same(pg):
    ev = pg.evaluate
    r = ev("""(() => { const w = Array.from({ length: 90 }, (_, i) => [200 + 9 * i, 700 + 120 * Math.sin(i / 11)]);
      __app.piece.ops.length = 0; const seed = Math.random; Math.random = () => 0.4;
      hot(w, 14, {}, { frames: true }); const a = hash(layerPx()); wipe(); hot(w, 14); const b = hash(layerPx()); __app.undo(); const none = hash(layerPx()); __app.redo(); const c = hash(layerPx());
      __app.rebuild(__app.activeLayer()); const d = hash(layerPx()); wipe(); Math.random = seed; return { a, b, c, d, none }; })()""")
    line('drawn frame by frame, all at once, after undo and redo, painted again: the very same picture', r['a'] == r['b'] == r['c'] == r['d'] != r['none'], r)
    r = ev("""(() => { const w = Array.from({ length: 60 }, (_, i) => [220 + 12 * i, 700 + 90 * Math.sin(i / 8)]);
      hot(w, 16, {}, { hold: true }); __app.frame(9000); const a = compPx(); __app.endStroke(false); __app.mirror = false; __app.frame(9010); const b = compPx(); wipe(); return far(a, b, 3); })()""")
    line('what he sees under the finger is what lands', r == 0, r)
    r = ev("""(() => { const go = n => { const p = Array.from({ length: n + 1 }, (_, i) => [200 + 800 * i / n, 700]); hot(p, 960 / n); const s = [300, 600, 900].map(x => at(shot(), x, 700)); wipe(); return s; };
      return [go(60), go(120), go(30)]; })()""")
    d = max(abs(a - b) for one in r[1:] for p, q in zip(r[0], one) for a, b in zip(p, q))
    line('a phone that feels the finger 60 or 120 times a second, or half that: the same warmth', d <= 6, f'biggest difference {d} of 255')
    r = ev("""(() => { hot([[600, 700], [600, 700]], 30000); const s = at(shot(), 600, 700); wipe(); return s; })()""")
    line('a phone that hung for half a minute burns no hole', r[2] < 60, r)


def meets(pg):
    ev = pg.evaluate
    r = ev("""(() => { pen('glow', '#4a8cff', { size: 0.7, softness: 0.45, opacity: 0.85 }, ln(600, 400, 600, 1000)); pen('pencil', '#ffd64a', { size: 0.9, softness: 0, opacity: 1 }, ln(800, 400, 800, 1000));
      const was = at(shot(), 640, 500), a = layerPx(); hot(ln(300, 700, 1000, 700, 40), 20); const b = layerPx(); let less = 0, cover = 0;
      for (let i = 0; i < a.length; i++) if (i % 4 < 3) less = Math.max(less, a[i] - b[i]); else cover = Math.max(cover, Math.abs(a[i] - b[i]));
      const out = { less, cover, on: at(shot(), 640, 700), off: at(shot(), 640, 500), way: [onWay(raw(b, 600, 700), 'ember'), onWay(raw(b, 800, 700), 'ember')], was }; wipe(); return out; })()""")
    line('over his other pens it reads as heat: what is under it gives way, and a little beside it nothing changed (α1.2; ember used to add to them)', all(d < 0.2 for _, d in r['way']) and r['off'] == r['was'], r)
    r = ev("""(() => { hot(ln(300, 700, 900, 700, 40), 40); const a = at(shot(), 600, 700); pen('eraser', 0, { size: 0.8, softness: 0, opacity: 1 }, ln(600, 500, 600, 900)); const b = at(shot(), 600, 700);
      __app.undo(); const c = at(shot(), 600, 700); pen('shadow', 0, { size: 0.8, softness: 0, opacity: 1 }, ln(600, 500, 600, 900)); const d = at(shot(), 600, 700); __app.undo();
      pen('blend', 0, { size: 0.9, softness: 0.7, opacity: 0.85 }, ln(600, 500, 600, 900)); const e = at(shot(), 600, 700); wipe(); return { a, b, c, d, e }; })()""")
    line('the eraser takes it away, undo brings it back, shadow covers it, the blend brush works in it', heat(r['b']) == 0 and r['a'] == r['c'] and heat(r['d']) == 0 and r['e'][0] > 100, r)
    r = ev("""(() => { hot(ln(300, 700, 900, 700, 40), 20); __app.piece.tool = 'mesh'; __app.startStroke(300, 760, 1); for (let x = 310; x < 900; x += 10) __app.addPoint(x, 760, x); __app.endStroke(false);
      const st = __app.piece.ops[1].strands; let on = 0; for (let i = 0; i < st.length; i += 8) if (Math.abs(st[i + 5] - 700) < 3 || Math.abs(st[i + 1] - 700) < 3) on++; wipe(); return on; })()""")
    line('the mesh catches it like any line', r > 3, f'{r} strands')
    r = ev("""(() => { const go = rest => { const p = ln(300, 700, 900, 700, 40); for (let i = 0; i < rest; i++) p.push([900, 700]); hot(p, 30); __app.piece.tool = 'mesh'; const seed = Math.random; Math.random = () => 0.4;
        __app.startStroke(700, 760, 1); for (let x = 710; x < 1100; x += 10) __app.addPoint(x, 760, x); __app.endStroke(false); Math.random = seed;
        const st = __app.piece.ops[1].strands; let on = 0; for (let i = 0; i < st.length; i += 8) if (Math.hypot(st[i + 4] - 900, st[i + 5] - 700) < 2) on++; wipe(); return on; }; return [go(0), go(40)]; })()""")
    line('and is not drawn to the spot where heat was held', r[1] <= r[0] + 3, f'strands on that spot, without and with a hold: {r}')
    r = ev("""(() => { hot(ln(300, 700, 900, 700, 40), 20); __app.addLayer(false); const id = __app.piece.active; hot(ln(300, 700, 900, 700, 40), 20); const both = at(shot(), 600, 700); __app.toggleVisible(id); const one = at(shot(), 600, 700);
      __app.toggleVisible(id); wipe(); return { both, one, odd: both[1] > both[0] || both[2] > both[1] }; })()""")
    line('on another layer it is its own heat; the two still add up to a warm colour', heat(r['both']) >= heat(r['one']) and not r['odd'], r)
    r = ev("""(() => { __app.piece.bg = 'none'; hot(ln(300, 700, 900, 700, 40), 20); const c = __app.picture('whole piece', 'see-through').getContext('2d').getImageData(600, 700, 1, 1).data; const key = __app.proposeKey();
      __app.piece.bg = 'black'; wipe(); return { c: [...c], key }; })()""")
    line('saved see-through it is there; the key colour offered is not a warm one', r['c'][3] > 200 and r['key'] in ('blue', 'green'), r)


class Hand:
    """touches in screen points, as the phone sends them"""
    def __init__(self, pg):
        self.pg, self.cdp = pg, pg.context.new_cdp_session(pg)

    def send(self, kind, *pts):
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i, 'radiusX': r, 'radiusY': r} for i, x, y, r in pts]})


# a line drawn by the pen itself, through steady, on a clock of its own: v screen points a second, then held for `rest` ms, the hand
# trembling by `shake` points. Back come the coolest and the hottest place along it, and its tip
SLOW = """window.slow = (size, v, rest, shake = 0) => { const A = __app, u = A.ui, f = u.frame; u.pen = true; A.piece.tool = 'heat';
    Object.assign(A.piece.tools.heat, { size, softness: 0.55, opacity: 0.5, steady: 1 }); u.setMode('rest');
    let t = 1e6, x = 60; const y = 300, go = () => { const [a, b] = u.map({ clientX: x, clientY: y }); u.lay(a, b, t); };
    u.beginLine({ pointerId: 99, clientX: x, clientY: y, timeStamp: t }); A.frame(t);
    while (x < 300) { t += 1000 / 60; x += v / 60; go(); A.frame(t); }
    const from = t; while (t - from < rest) { t += 1000 / 60; if (shake) { x += (Math.round(t / 17) % 2 ? 1 : -1) * shake; go(); } A.frame(t); }
    u.settleLine(); u.calm = null; u.pid = undefined; clearTimeout(u.pauseT); A.endStroke(false); u.dark(false);
    const s = shot(), k = 1206 / f.w, row = Math.round((y - f.y) * k), sum = p => p[0] + p[1] + p[2]; let lo = 999, hi = 0;
    for (let q = 75; q < 255; q++) { const h = sum(at(s, (q - f.x) * k, row)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const tip = sum(at(s, (x - f.x) * k - 2, row)); wipe(); return [lo, hi, tip]; };"""


def held(pg):
    """a real finger, held still: the phone sends nothing while it is, so the app has to go on by itself"""
    ev, hand = pg.evaluate, Hand(pg)
    f = ev('__app.ui.frame')
    k = 1206 / f['w']
    see = lambda x, y: ev(f"(() => {{ const A = __app, p = A.r.pick({(x - f['x']) * k}, {(y - f['y']) * k}); return p; }})()")
    wide = lambda x, y: ev(f"(() => {{ let n = 0; for (let d = 0; d < 260; d++) if (__app.r.pick({(x - f['x']) * k} + d, {(y - f['y']) * k})[0] > 60) n = d; return n; }})()")
    for pen in (False, True):
        ev(f"(() => {{ __app.ui.pen = {str(pen).lower()}; __app.piece.tool = 'heat'; Object.assign(__app.piece.tools.heat, {{ size: 0.78, softness: 0.55, opacity: 0.5, steady: 1 }}); }})()")
        name = 'pen mode' if pen else 'finger mode'
        hand.send('touchStart', (1, 200, 300, 12))
        got, width = [], []
        for ms in (60, 350, 700, 1600):
            pg.wait_for_timeout(ms)
            got.append(see(200, 300))
            width.append(wide(200, 300))
        hand.send('touchEnd')
        pg.wait_for_timeout(80)
        line(f'{name}: pressed and held without moving, it climbs by itself to white', all(heat(b) >= heat(a) for a, b in zip(got, got[1:])) and got[0][1] < 200 and min(got[-1]) > 170, got)
        line(f'{name}: and spreads as it climbs', width[0] < width[1] < width[-1], f'{width} story px')
        n = ev('__app.piece.ops.length')
        hand.send('touchStart', (1, 90, 420, 12))
        for i in range(1, 25):
            hand.send('touchMove', (1, 90 + 8 * i, 420, 12))
            pg.wait_for_timeout(8)
        pg.wait_for_timeout(1300)
        tip, before = see(282, 420), see(268, 420)
        hand.send('touchEnd')
        pg.wait_for_timeout(80)
        line(f'{name}: at the end of a line, held, the heat gathers at the tip', heat(tip) > 500 and ev('__app.piece.ops.length') == n + 1, f'tip {tip}, a little before it {before}')
        ev('wipe()')
    r = ev(SLOW + "[[0.6, 100], [0.45, 150], [0.78, 60], [0.78, 250]].map(([size, v]) => [size, v, ...slow(size, v, 0)])")
    line('pen mode, steady all the way up: a slow line is even from end to end, no beads, no hot start', all(q[3] - q[2] <= 6 for q in r), f'size, points a second, coolest and hottest: {r}')
    r = ev(SLOW + "slow(0.6, 100, 900)")
    line('pen mode: stopped in the middle of a slow line, only the tip heats, not a spot behind it', r[1] - r[0] <= 14 and r[2] > r[1] + 150, r)
    r = ev(SLOW + "slow(0.6, 100, 900, 0.8)")
    line('a held hand is never quite still, and it climbs all the same', r[2] > r[1] + 150, r)
    ev("__app.ui.pen = true; __app.piece.tool = 'heat'")
    hand.send('touchStart', (1, 200, 300, 12))
    pg.wait_for_timeout(900)
    hand.send('touchStart', (1, 200, 300, 12), (2, 300, 520, 14))
    pg.wait_for_timeout(300)
    hand.send('touchEnd')
    pg.wait_for_timeout(100)
    n = ev('[__app.piece.ops.length, __app.piece.ops.length && __app.piece.ops[0].pts[0]]')
    line('pen mode: his hand comes to rest while the pen is held: the burn stays, and the hand burns nothing', n[0] == 1 and abs(n[1] - (200 - f['x']) * k) < 8, n)
    ev('wipe()')
    hand.send('touchStart', (1, 300, 520, 14))
    pg.wait_for_timeout(600)
    hand.send('touchStart', (1, 300, 520, 14), (2, 120, 300, 14))
    for i in range(1, 16):
        hand.send('touchMove', (1, 300, 520, 14), (2, 120 + 8 * i, 300, 14))
        pg.wait_for_timeout(12)
    left = see(300, 520)
    hand.send('touchEnd')
    pg.wait_for_timeout(100)
    n = ev('[__app.piece.ops.length, __app.piece.ops.length && __app.piece.ops[0].pts[0]]')
    line('pen mode: the hand was there first, and the pen moves: the pen draws, the hand\'s warmth is gone at once', n[0] == 1 and abs(n[1] - (120 - f['x']) * k) < 8 and heat(left) == 0, f'{n}, where the hand lies {left}')
    ev('wipe(); __app.ui.pen = true')
    hand.send('touchStart', (1, 200, 300, 70))
    pg.wait_for_timeout(600)
    hand.send('touchEnd')
    line('pen mode: a resting palm warms nothing', ev('__app.piece.ops.length') == 0)
    ev('__app.ui.pen = false')
    hand.send('touchStart', (1, 200, 300, 12))
    pg.wait_for_timeout(90)
    hand.send('touchStart', (1, 200, 300, 12), (2, 260, 360, 12))
    for d in range(1, 8):
        hand.send('touchMove', (1, 200 - 4 * d, 300 - 4 * d, 12), (2, 260 + 4 * d, 360 + 4 * d, 12))
    hand.send('touchEnd')
    pg.wait_for_timeout(100)
    z = ev('[__app.ui.view.z, __app.piece.ops.length]')
    line('two fingers still pinch, and leave no warm spot', z[0] > 1.2 and z[1] == 0, z)
    ev("__app.startStroke(500, 500, 1); __app.addPoint(600, 500, 200); __app.endStroke(false)")
    r = ev('(() => { const o = __app.piece.ops[0]; return [o.scale, __app.r.radius(o), __app.ui.view.z]; })()')
    line('zoomed in, the line is the same size on the screen', r[0] and abs(r[0] * r[2] - 1) < 0.01, r)
    ev('__app.ui.setView(1, 0, 0); wipe()')


TARGETS = """(() => { const b = [...document.querySelectorAll('[data-hit^="tip-"],[data-hit^="string-"],[data-hit="core-colour"],[data-hit="heat-colour"]')].map(e => [e.dataset.hit, e.getBoundingClientRect()]);
  const small = [], over = [], off = [];
  b.forEach(([n, r], i) => { if (r.width < 43.9 || r.height < 43.9) small.push(n); if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight) off.push(n);
    b.slice(i + 1).forEach(([m, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.6 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.6) over.push(n + '/' + m); }); });
  const t = [...document.querySelectorAll('#chrome text')].filter(e => e.closest('[role=button]') || e.dataset.tipSay || ['size', 'softness', 'soft', 'climb', 'opacity', 'taper', 'steady', 'core', 'colour', 'rim'].includes(e.textContent)).map(e => [e.textContent, e.getBoundingClientRect()]);
  const words = [];
  t.forEach(([n, r], i) => { if (r.left < 2 || r.right > innerWidth - 2) words.push(n + ' off');
    t.slice(i + 1).forEach(([m, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > -2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) words.push(n + '/' + m); }); });
  return { small, over, off, words, n: b.length }; })()"""


def spot(pg, name):
    at = pg.locator(f'[data-hit="{name}"]').first
    b = at.bounding_box() or (pg.wait_for_timeout(120), at.bounding_box())[1]      # the chamber may be drawing itself again
    return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2


def tap(pg, name):
    pg.mouse.click(*spot(pg, name))
    pg.wait_for_timeout(120)


def hold(pg, name):
    pg.mouse.move(*spot(pg, name))
    pg.mouse.down()
    pg.wait_for_timeout(520)
    pg.mouse.up()
    pg.wait_for_timeout(120)


def controls(pg):
    ev = pg.evaluate
    ev("__app.piece.tool = 'pencil'; __app.piece.color = '#d12d69'; delete __app.piece.tools.glow.guest; __app.ui.setMode('rest')")
    hold(pg, 'tool-glow')
    line('the glow pen\'s room offers heat, by its word', pg.locator('[data-hit="tip-heat"]').count() == 1 and 'heat' in ev("document.querySelector('[data-hit=tip-heat]').parentNode.textContent"))
    tap(pg, 'tip-heat')
    r = ev("""(() => { const cv = document.getElementById('swash'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let red = 0, white = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] < 90 && d[i + 3] > 200) red++; if (d[i + 2] > 150 && d[i + 3] > 200) white++; }
      return { tool: __app.piece.tool, names: [...document.querySelectorAll('[data-hit^="string-"]')].map(e => e.dataset.hit.slice(7)), say: document.querySelector('[data-tip-say]').textContent, red, white,
        word: [...document.querySelectorAll('#chrome text')].some(e => e.textContent === 'climb'), core: !!document.querySelector('[data-hit="core-colour"]'), pen: getComputedStyle(document.documentElement).getPropertyValue('--pen') }; })()""")
    line('tapped, it is in his hand: size, softness and climb, no core, one line saying how', r['tool'] == 'heat' and r['names'] == ['size', 'softness', 'opacity'] and r['word'] and not r['core'] and 'climbs' in r['say'], r)
    line('the swash over the strings shows the climb, red to white', r['red'] > 500 and r['white'] > 60, f"{r['red']} red, {r['white']} white pixels")
    line('the chamber is lit like an ember while he holds it', r['pen'].strip() == ev("__app.constructor && '#e46a1c'"), r['pen'])
    x, y = spot(pg, 'string-opacity')
    b = pg.locator('[data-hit="string-opacity"]').first.bounding_box()
    pg.mouse.move(x, b['y'] + b['height'] * 0.6)
    pg.mouse.down()
    pg.mouse.move(x, b['y'] + 14)
    pg.mouse.up()
    line('sliding climb sets it, and leaves the glow pen\'s opacity alone', ev('[__app.piece.tools.heat.opacity > 0.95, __app.piece.tools.glow.opacity]') == [True, 0.85], ev('[__app.piece.tools.heat.opacity, __app.piece.tools.glow.opacity]'))
    ev("__app.piece.tools.heat.opacity = 0.5; __app.ui.setMode('rest')")
    tap(pg, 'tool-pencil')
    line('another pen in hand: the lamp keeps heat, with its mark on it', ev("[__app.piece.tool, __app.piece.tools.glow.guest]") == ['pencil', 'heat'])
    tap(pg, 'tool-glow')
    said = ev("[...document.querySelectorAll('#chrome text')].map(e => e.textContent)")
    line('one tap on that lamp gives heat back, and says so', ev('__app.piece.tool') == 'heat' and 'heat pen' in said, ev('__app.piece.tool'))
    wheel(pg)
    hold(pg, 'tool-glow')
    tap(pg, 'tip-ball')
    line('another tip: the glow pen with that shape', ev('[__app.piece.tool, __app.piece.tools.glow.tip, __app.piece.tools.glow.guest === undefined]') == ['glow', 'ball', True])
    tap(pg, 'tip-heat')
    tap(pg, 'tip-line')
    line('and back to the line, as it was', ev('[__app.piece.tool, __app.piece.tools.glow.tip === undefined, __app.piece.tools.glow.guest === undefined]') == ['glow', True, True])
    ev("__app.ui.setMode('rest')")
    hold(pg, 'tool-pencil')
    line('the pencil keeps its seven tips', pg.locator('[data-hit^="tip-"]').count() == 7 and pg.locator('[data-hit="tip-heat"]').count() == 0)
    ev("__app.ui.setMode('rest')")


def sizes(p):
    b = p.chromium.launch(args=ARGS)
    for w, h in ((320, 568), (352, 740), (375, 667), (390, 844), (402, 874), (440, 956), (874, 402), (667, 375)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
        serve(ctx, ROOT)
        pg = ctx.new_page()
        pg.goto(URL)
        ready(pg)
        bad = {}
        for tool in ('heat', 'glow'):
            for pen in ('false', 'true'):
                pg.evaluate(f"(() => {{ __app.ui.pen = {pen}; __app.piece.tool = '{tool}'; __app.ui.setMode('strings'); }})()")
                pg.wait_for_timeout(60)
                r = pg.evaluate(TARGETS)
                if any(r[k] for k in ('small', 'over', 'off', 'words')):
                    bad[f'{tool} pen {pen}'] = r
        line(f'the room at {w} x {h}: every control 44 or more, none on another, every word clear', not bad, json.dumps(bad)[:500] if bad else '')
        ctx.close()
    b.close()


def kept(p):
    b, ctx, pg, errs = phone(p)
    ready(pg)
    # HAND turns saving off, so this part draws with the app's own calls
    pg.evaluate("""(() => { const A = __app; A.piece.tool = 'heat'; A.piece.tools.glow.guest = 'heat'; A.startStroke(300, 700, 1000); for (let i = 1; i < 40; i++) A.addPoint(300 + 12 * i, 700 + 30 * Math.sin(i / 5), 1000 + 22 * i); A.endStroke(false); })()""")
    pg.evaluate('__app.saveNow(true)')
    pg.wait_for_timeout(500)
    see = "(() => { __app.snapshot(); return [__app.hash(), __app.piece.tool, __app.piece.tools.glow.guest, __app.piece.ops.length, __app.piece.ops[0].dt.length]; })()"
    a = pg.evaluate(see)
    pg.reload()
    ready(pg)
    c = pg.evaluate(see)
    line('opened again: the same picture, and heat still in his hand', a == c, f'{a} / {c}')
    line('a piece with heat in it says so in its version', pg.evaluate('__app.plain().v') == 6)
    pg.evaluate("(() => { const p = __app.plain(); p.ops[0].dt = ['x']; window.__bad = p; })()")
    r = pg.evaluate("import('./js/keep.js').then(m => { const s = m.sound(structuredClone(window.__bad)); return [s.piece.ops.length, s.mended, s.left, s.piece.ops[0].dt.length === s.piece.ops[0].pts.length / 2]; })")
    r2 = pg.evaluate("(() => { const p = __app.plain(); p.ops[0].heat = '<b>'; window.__bad = p; return import('./js/keep.js').then(m => { const s = m.sound(structuredClone(window.__bad)); return [s.piece.ops.length, s.mended, 'heat' in s.piece.ops[0]]; }); })()")
    line('a heat nobody knows is laid as ember, not lost', r2 == [1, 1, False], r2)
    r2 = pg.evaluate("import('./js/keep.js').then(m => [5, {}, 'foo', '#4a8cff'].map(of => { const p = __app.plain(); p.tools = structuredClone(p.tools); p.tools.heat.of = of; return m.sound(structuredClone(p)).piece.tools.heat.of || 'none'; }))")
    line('a damaged heat in the pen\'s settings goes back to the spectrum', r2 == ['none', 'none', 'none', '#4a8cff'], r2)
    line('a line whose times were damaged is mended, not lost', r == [1, 1, 0, True], r)
    if OLD:
        rev = pg.evaluate("new Promise(r => { const q = indexedDB.open('crudus-lux'); q.onsuccess = () => { q.result.close(); r(1); }; })")
        ctx.unroute('http://app.test/**')
        serve(ctx, OLD)
        pg.goto(URL)
        ready(pg)
        old = pg.evaluate("[__app.piece.ops.length, !!__app.keep.closed]")
        pg.evaluate("(() => { __app.startStroke(100, 100, 1); __app.addPoint(200, 200, 20); __app.endStroke(false); return __app.saveNow(true); })()")
        pg.wait_for_timeout(500)
        ctx.unroute('http://app.test/**')
        serve(ctx, ROOT)
        pg.goto(URL)
        ready(pg)
        line('an app from before heat leaves the piece alone, and it opens here as it was', old == [0, True] and pg.evaluate(see)[0] == a[0], f'{old}, {rev}')
    line('no page errors', not [e for e in errs if 'pageerror' in e], errs[:3])
    b.close()


def main():
    with sync_playwright() as p:
        b, ctx, pg, errs = phone(p)
        ready(pg)
        pg.evaluate(HAND)
        colours(pg)
        hues(pg)
        same(pg)
        meets(pg)
        held(pg)
        controls(pg)
        bad = [e for e in errs if 'ReadPixels' not in e]
        line('no page errors, no warnings from the graphics', not bad, bad[:3])
        b.close()
        sizes(p)
        kept(p)
    n = sum(o['result'] == 'PASS' for o in OUT)
    print(f'{n} PASS, {len(OUT) - n} FAIL')
    json.dump(OUT, open(os.path.join(HERE, 'heat_check_results.json'), 'w'), indent=1, ensure_ascii=False)


main()
