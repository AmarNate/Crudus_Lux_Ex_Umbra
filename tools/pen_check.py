"""Steady (α0.8): hills stay hills, slopes come out calm, corners stay, and nothing about it gets in the way of the pen.
Usage: python3 tools/pen_check.py   (CUL_ROOT=<folder> checks another copy)"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import ARGS, ROOT, URL
from localserve import serve
from playwright.sync_api import sync_playwright

R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


def ready(pg):
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate('window.__home && __home.dismiss(true)')
    pg.wait_for_timeout(80)


def page(b, w=402, h=874):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True)
    serve(ctx, ROOT)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(URL)
    ready(pg)
    return ctx, pg, errs


# a pen on the glass at the phone's own pace, every point with its own time (the test browser's touches are too slow for that)
HAND = """(pts) => { const c = document.getElementById('art'), id = 77, seen = {};
  const at = (type, p, t) => { const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', width: 24, height: 24, clientX: p[0], clientY: p[1] });
    Object.defineProperty(e, 'timeStamp', { value: t }); c.dispatchEvent(e); };
  const t0 = performance.now(), L = pts.length - 1;
  at('pointerdown', pts[0], t0);
  for (let i = 1; i < L; i++) at('pointermove', pts[i], t0 + pts[i][2]);
  seen.live = __app.live ? __app.live.pts.slice(-2) : null;
  at('pointerup', pts[L], t0 + pts[L][2]);
  return seen; }"""
LAST = "(() => { const o = __app.piece.ops.at(-1), f = __app.ui.frame, k = f.sw / 1206, out = []; for (let i = 0; i < o.pts.length; i += 2) out.push([f.x + o.pts[i] * k, f.y + o.pts[i + 1] * k]); return out; })()"


def grades(pg):
    g = pg.evaluate("""async () => { const { Steady } = await import('./js/pen.js'), G = await import('./tools/pen_grade.js');
      const proof = await (await fetch('./tools/pen_proof_2026-12-19.json')).json(), moved = [], trail = [];
      const after = p => { const r = G.laid(Steady, 1, p); r.after.forEach((q, i) => moved.push(Math.hypot(q[0] - r.under[i][0], q[1] - r.under[i][1]))); return r.after; };
      const out = { raw: G.grade(p => p, proof), under: G.grade(p => G.laid(Steady, 1, p).under, proof), after: G.grade(after, proof) };
      moved.sort((a, b) => a - b); out.half = moved[moved.length >> 1]; out.most = moved.at(-1); return out; }""")
    short = lambda k: ' '.join(f'{n} {v:.1f}' for n, v in g[k].items())
    gentle = ('slope 20', 'slope 45', 'slope 70', 'hill', ')', '(')
    line('slopes, hills and brackets: under the pen, at least a third of his wobble is gone', all(g['under'][n] < g['raw'][n] * .67 for n in gentle), short('under'))
    line('and lifted, about half of it or more', all(g['after'][n] < g['raw'][n] * .53 for n in gentle), f"raw {short('raw')} → {short('after')}")
    # what α0.7 reached on the same lines with steady all the way up (measured 30 Dec 2026)
    old = {'slope 20': .81, 'slope 45': .92, 'hill': 1.01, ')': 1.18, 'steep hill': 1.62, 'S': 1.83, 'round': 1.93, 'small round': 2.21, 'corner': 1.19}
    line('nothing of it is further off than the old steady was', all(g['after'][n] < v for n, v in old.items()), {n: f"{v} → {g['after'][n]:.2f}" for n, v in old.items()})
    line('the lift moves no point further than a quarter of a millimetre, most of them far less', g['most'] <= 1.51 and g['half'] < .5, f"half of them under {g['half'] * .166:.2f} mm, the furthest {g['most'] * .166:.2f} mm")


def clean(pg):
    """lines with no wobble at all: steady has to leave them where he put them"""
    g = pg.evaluate("""async () => { const { Steady } = await import('./js/pen.js'), G = await import('./tools/pen_grade.js'), out = {};
      for (const [n, f] of Object.entries(G.SHAPES)) { const pts = Array.from({ length: 401 }, (_, i) => [...f(i / 400), i * 4]), r = G.laid(Steady, 1, pts); let far = 0;
        for (const q of r.after) far = Math.max(far, Math.min(...pts.map(p => Math.hypot(p[0] - q[0], p[1] - q[1])))); out[n] = far; }
      const corner = G.SHAPES.teeth, pts = Array.from({ length: 401 }, (_, i) => [...corner(i / 400), i * 4]), r = G.laid(Steady, 1, pts).after;
      out.tips = Math.max(...[[10, 0], [20, 24], [30, 0], [40, 24], [50, 0]].map(c => Math.min(...r.map(q => Math.hypot(q[0] - c[0], q[1] - c[1])))));
      return out; }""")
    tips = g.pop('tips')
    # the old steady, all the way up: hill 1.0, brackets 0.9, steep hill 2.2, S 2.2, round 2.1, small round 1.3, corner 1.0
    most = {'hill': .8, ')': .3, '(': .3, 'steep hill': 2.15, 'S': 1.9, 'round': .7, 'small round': 1.45, 'teeth': .3, 'bump': 2, 'little m': .9}
    line('a line that has no wave stays where he drew it: nothing cut lower than the old steady cut it but the smallest rounds', all(v <= most.get(k, .15) for k, v in g.items()), {k: round(v, 2) for k, v in g.items()})
    line('small teeth keep every point', tips < .35, f'{tips:.2f} pt')


def cold(pg):
    """what the cold reader of α0.8 found, each with its line"""
    g = pg.evaluate("""async () => { const { Steady } = await import('./js/pen.js'), out = {};
      const lay = (pts, stop) => { const k = new Steady(1, 1), o = []; pts.forEach((p, i) => { o.push(...k.push(...p)); if (i === stop) o.push(...k.flush()); }); o.push(...k.flush()); return { under: o, after: k.whole() }; };
      const wavy = (h, l) => lay(Array.from({ length: 500 }, (_, i) => [i * .3, -h / 2 * Math.sin(i * .3 / l * 2 * Math.PI), i * 4])).after.filter(p => p[0] > 30 && p[0] < 120).map(p => p[1]);
      out.small = [[6, 12], [8, 14], [8, 20], [10, 14]].map(([h, l]) => { const y = wavy(h, l); return (Math.max(...y) - Math.min(...y)) / h; });
      const back = [...Array.from({ length: 51 }, (_, i) => [i, 0, i * 5]), ...Array.from({ length: 70 }, (_, i) => [49 - i, 0, 260 + i * 5])];
      out.back = Math.max(...lay(back).after.map(p => p[0]));
      const wave = n => Array.from({ length: n }, (_, i) => [i * 2, 3 * Math.sin(i * 2 / 37 * 2 * Math.PI), i * 10]), rms = P => Math.sqrt(P.reduce((a, p) => a + p[1] ** 2, 0) / P.length);
      const long = lay(wave(8000)); out.long = [rms(long.under), rms(long.after)];
      const paused = lay(wave(200), 51); let step = 0;
      paused.after.forEach((p, i, P) => { if (i) step = Math.max(step, Math.abs(p[1] - P[i - 1][1])); }); out.step = step;
      const same = lay([[5, 5, 0], [5, 5, 0], [5, 5, 0]]).after, two = lay([[5, 5, 0], [9, 5, 8]]).after;
      out.sound = [...same, ...two].every(p => p.every(Number.isFinite)) && two.at(-1)[0] === 9; return out; }""")
    line('small round strokes (a little "mmm") keep their full height', min(g['small']) > .93, [round(v, 2) for v in g['small']])
    line('there and back on the same line keeps its tip', g['back'] > 49.8, f"{g['back']:.2f} of 50")
    line('a very long line comes out no worse than it lay under the pen', g['long'][1] <= g['long'][0] + .01, [round(v, 2) for v in g['long']])
    line('a pause on the crest of a wave leaves no spike', g['step'] < 1, f"largest step {g['step']:.2f} pt")
    line('a dot and a two-point line come through sound', g['sound'])


def through(pg):
    """in the app: his own slow slant, replayed at its own pace"""
    raw = json.load(open(os.path.join(ROOT, 'tools/pen_proof_2026-12-19.json')))['lines'][2]['raw'][2:]
    pts = [[60 + p[0] / 10, 130 + p[1] / 10, p[2] - raw[0][2]] for p in raw]
    pg.evaluate("__app.ui.pen = true; __app.piece.tool = 'pencil'; __app.ui.setMode('rest')")
    seen = pg.evaluate(HAND, pts)
    k = pg.evaluate('__app.ui.frame')
    held = (k['x'] + seen['live'][0] * k['sw'] / 1206, k['y'] + seen['live'][1] * k['sw'] / 1206)
    trail = math.dist(held, pts[-2][:2]) * 25.4 * 3 / 460
    line('while drawing, the line trails the tip by under 4 mm', trail < 4, f'{trail:.1f} mm')
    laid = pg.evaluate(LAST)
    line('it begins and ends exactly at the tip', math.dist(laid[0], pts[0][:2]) < .1 and math.dist(laid[-1], pts[-1][:2]) < .1)

    def wander(p):
        s = [0]
        for a, b in zip(p, p[1:]):
            s.append(s[-1] + math.dist(a[:2], b[:2]))
        q, i, u = [], 1, 0
        while u < s[-1]:
            while i < len(s) - 1 and s[i] < u:
                i += 1
            f = (u - s[i - 1]) / max(s[i] - s[i - 1], 1e-9)
            q.append([p[i - 1][d] + (p[i][d] - p[i - 1][d]) * f for d in (0, 1)])
            u += 2
        turn = [abs((math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi) % (2 * math.pi) - math.pi) for a, b, c in zip(q[::4], q[4::4], q[8::4])]
        return math.degrees(sum(turn) / len(turn))
    a, c = wander(pts), wander(laid)
    line('his own slow slant turns to and fro less than half as much', c < a * .5, f'{a:.0f} → {c:.0f} degrees every 8 points')
    n = pg.evaluate('__app.piece.ops.length')
    h = pg.evaluate('__app.snapshot(), __app.hash()')
    pg.evaluate('__app.undo()')
    pg.evaluate('__app.redo()')
    line('undone and redone, the very same line', pg.evaluate('__app.snapshot(), __app.hash()') == h and pg.evaluate('__app.piece.ops.length') == n)
    pg.evaluate("__app.piece.tools.pencil.steady = 0")
    pg.evaluate(HAND, pts)
    raw_ = pg.evaluate(LAST)
    line('steady at zero is still the raw line', len(raw_) > 300 and max(min(math.dist(q, p[:2]) for p in pts[max(0, i - 40):i + 80]) for i, q in enumerate(raw_)) < .06)
    pg.evaluate("__app.piece.tools.pencil.steady = 1; __app.ui.pen = false")
    pg.evaluate(HAND, pts)
    line('finger mode lays the raw line, whatever steady says', pg.evaluate(LAST) == raw_)
    pg.evaluate("__app.ui.pen = true")
    for tool in ('glow', 'mesh', 'shadow', 'blend', 'eraser'):
        pg.evaluate(f"__app.piece.tool = '{tool}'")
        pg.evaluate(HAND, pts[:260])
    ok = pg.evaluate("__app.piece.ops.slice(-5).map(o => [o.tool, o.pts.length > 100, !o.w || o.w.length === o.pts.length / 2, o.tool !== 'mesh' || o.strands.length > 0])")
    line('every other pen lays its line too, the mesh with its strands', all(all(o[1:]) for o in ok), [o[0] for o in ok])
    pg.evaluate("__app.piece.tool = 'pencil'; __app.piece.tools.pencil.taper = 1")
    pg.evaluate(HAND, [[60 + i * 6, 300, i * 5] for i in range(40)])
    ok = pg.evaluate("(() => { const o = __app.piece.ops.at(-1); return !!o.w && o.w.length === o.pts.length / 2 && o.w.at(-1) < o.w[0] / 2; })()")
    line('a flick still thins its tail', ok)
    pg.evaluate("__app.piece.tools.pencil.taper = 0")
    n = pg.evaluate('__app.piece.ops.length')
    pg.evaluate(HAND, [[200, 400, 0], [200, 400, 40]])
    pg.evaluate(HAND, [[220, 400, 0], [221, 400, 20], [221.5, 400.5, 40]])
    line('a tap and the smallest mark still land', pg.evaluate('__app.piece.ops.length') == n + 2)


def slow_lift(pg):
    ms = pg.evaluate("""async () => { const { Steady } = await import('./js/pen.js'), k = new Steady(1, 3), t = performance.now();
      for (let i = 0; i < 6000; i++) k.push(600 + 450 * Math.sin(i * .021) + 3 * Math.sin(i), 900 + 600 * Math.sin(i * .013), i * 5);
      const a = performance.now(); k.flush(); k.whole(); return [(a - t) / 6000, performance.now() - a]; }""")
    line('half a minute of scribble in one line: the pen is never kept waiting', ms[0] < 1 and ms[1] < 400, f'{ms[0]:.2f} ms a point, {ms[1]:.0f} ms on the lift (this machine)')


def words(pg):
    pg.evaluate("__app.ui.setMode('rest'); if (__app.ui.pen) __app.ui.togglePen(); __app.ui.clearNote()")
    a = pg.evaluate("document.querySelector('[data-word=\"hand\"]').textContent")
    pg.evaluate("__app.ui.togglePen(); __app.ui.clearNote()")
    b = pg.evaluate("document.querySelector('[data-word=\"hand\"]').textContent")
    line('the switch says which one he is in', [a, b] == ['finger', 'pen'], [a, b])


def goes_up(b):
    """steady was at zero on every phone: once, it goes up; after that, zero is his"""
    ctx, pg, errs = page(b)
    pg.evaluate("localStorage.removeItem('cl.steadyUp'); for (const t in __app.piece.tools) __app.piece.tools[t].steady = 0; __app.piece.tools.glow.steady = 0.4; __app.scheduleSave()")
    pg.wait_for_timeout(900)
    pg.reload()
    ready(pg)
    a = pg.evaluate("Object.fromEntries(Object.entries(__app.piece.tools).map(([k, v]) => [k, v.steady]))")
    line('an app from before: every pen left at zero goes up once, a pen he had set stays', a['pencil'] == 1 and a['mesh'] == 1 and a['glow'] == .4, a)
    pg.evaluate("__app.piece.tools.pencil.steady = 0; __app.scheduleSave()")
    pg.wait_for_timeout(900)
    pg.reload()
    ready(pg)
    line('slid to zero by him, it stays there', pg.evaluate('__app.piece.tools.pencil.steady') == 0 and not errs, errs)
    ctx.close()
    ctx, pg, errs = page(b)
    n = pg.evaluate("""async () => { const u = __app.ui, was = u.opts; __app.piece.tools.pencil.steady = 0;
      u.opts = { ...was, getSetting: () => false, setSetting: () => {} }; u.steadyUp(); u.opts = was; return __app.piece.tools.pencil.steady; }""")
    line('a phone that cannot remember it leaves his zero alone', n == 0)
    pg.evaluate("__app.ui.pen = true; __app.piece.tool = 'pencil'; __app.piece.tools.pencil.steady = 1; __app.ui.setMode('rest')")
    pg.evaluate("""() => { const c = document.getElementById('art'); const at = (t, x, i) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', width: 24, height: 24, clientX: x, clientY: 300 }));
      window.__n = 0; const f = __app.relay; __app.relay = p => { window.__n++; f.call(__app, p); }; at('pointerdown', 80); for (let i = 1; i < 60; i++) at('pointermove', 80 + i * 3); __app.ui.turnEnds(true); }""")
    line('turned while a line is down: the line ends, settled like any other', pg.evaluate('window.__n') == 1 and pg.evaluate('__app.live') is None and not errs, errs)
    ctx.close()


def sideways(b):
    ctx, pg, errs = page(b, 874, 402)
    pg.evaluate("__app.ui.pen = true; __app.piece.tool = 'pencil'; __app.ui.setMode('rest')")
    pg.evaluate(HAND, [[300 + i, 200 + 2 * math.sin(i / 6), i * 9] for i in range(140)])
    p = pg.evaluate("(() => { const o = __app.piece.ops.at(-1), n = o.pts.length / 2, y = o.pts.filter((_, i) => !(i % 2) && i > n * .5 && i < n * 1.6); return [Math.max(...y) - Math.min(...y), 1206 / __app.ui.frame.sw]; })()")
    line('held sideways it calms the same way', p[0] / p[1] < 1 and not errs, f'{p[0] / p[1]:.1f} points of 4 left in the middle of the line {errs}')
    ctx.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctx, pg, errs = page(b)
        for group in (grades, clean, cold, through, slow_lift, words):
            group(pg)
        line('no page errors', not errs, errs)
        ctx.close()
        goes_up(b)
        sideways(b)
        b.close()
    t = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(t)
    json.dump({'lines': R, 'totals': t}, open(os.path.join(ROOT, 'tools/pen_check_results.json'), 'w'), ensure_ascii=False, indent=1)
