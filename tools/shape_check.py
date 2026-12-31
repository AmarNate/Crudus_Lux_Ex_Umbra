"""The shapes (α0.5): a ball and a hexagon laid by the pencil and the glow pen. One line per thing that must hold.
Usage: python3 tools/shape_check.py [<folder of an older build>]   (CUL_ROOT=<folder> checks another copy)
The older build (any version before α0.6) proves that it never draws a piece with flat shapes wrong and saves over it."""
import base64, colorsys, io, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from run import ARGS, ROOT, URL, phone
from localserve import serve
from playwright.sync_api import sync_playwright

OVERLAP_JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check.py')).read().split('OVERLAP_JS = """')[1].split('"""')[0]   # check.py runs when imported
OLD = sys.argv[1] if len(sys.argv) > 1 else None
STEPS = (0, .25, .5, .75, 1)
R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


def ready(pg):
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate('window.__home && __home.dismiss(true)')
    pg.wait_for_timeout(40)


class Hand:
    """touches by story point, as the phone sends them"""
    def __init__(self, pg):
        self.pg, self.cdp = pg, pg.context.new_cdp_session(pg)
        self.f = pg.evaluate('__app.ui.frame')

    def send(self, kind, pts):
        k = self.f['w'] / 1206
        at = [{'x': self.f['x'] + x * k, 'y': self.f['y'] + y * k, 'id': i, 'radiusX': r, 'radiusY': r} for i, x, y, r in pts]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': at})

    def drag(self, *pts, up=True, r=12, n=6):
        self.send('touchStart', [(1, *pts[0], r)])
        for a, b in zip(pts, pts[1:]):
            for i in range(1, n + 1):
                self.send('touchMove', [(1, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r)])
        if up:
            self.up()

    def up(self):
        self.send('touchEnd', [])
        self.pg.wait_for_timeout(60)


def hold(pg, tool, tip, colour='#4a8cff', **s):
    tip = f"'{tip}'" if tip else 'undefined'
    pg.evaluate(f"(() => {{ const p = __app.piece; p.tool = '{tool}'; p.color = '{colour}'; const t = p.tools['{tool}']; t.tip = {tip}; delete t.core; Object.assign(t, {json.dumps(s)}); }})()")


def last(pg):
    return pg.evaluate('__app.piece.ops[__app.piece.ops.length - 1]')


def count(pg):
    return pg.evaluate('__app.piece.ops.length')


def picture(pg, bg='on black'):
    u = pg.evaluate(f"__app.picture('whole piece', '{bg}').toDataURL('image/png')")
    return np.array(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')).astype(int)


def pix(pg):
    return pg.evaluate('__app.snapshot(), __app.hash()')


def alone(pg, tool, tip, soft, colour='#4a8cff', rad=300, turn=0, **k):
    """one shape by itself in the middle of the piece, laid straight into the layer"""
    op = dict(k='stroke', layer=1, tool=tool, tip=tip, color=colour, size=.5, softness=soft, opacity=1, taper=0, seed=.5, pts=[603, 1072], w=None, rad=rad, turn=turn, **k)
    pg.evaluate('op => { __app.piece.ops = [op]; __app.rebuild(__app.piece.layers[0]); }', op)
    return picture(pg)


def lum(row):
    return row[:, 0] * .2126 + row[:, 1] * .7152 + row[:, 2] * .0722


def light(pg):
    """no ring, depth, the pen's own colour"""
    for tool in ('pencil', 'glow'):
        for tip in ('ball', 'hexagon'):
            worst, rises = 0, 0
            for s in STEPS:
                im = alone(pg, tool, tip, s, turn=0 if tip == 'ball' else math.pi / 6)
                # from the middle outward, away from the light's own side and across it; the hexagon through the middle of a face
                for way in ((0, 1), (0, -1)) if tip == 'ball' else ((1, 0), (-1, 0)):
                    v = lum(np.array([im[1072 + way[1] * i, 603 + way[0] * i, :3] for i in range(560)]))
                    lo = 0 if tip == 'ball' else 200
                    step = np.diff(v)[lo:]
                    if tool == 'glow' or tip == 'hexagon':
                        rises = max(rises, float(np.max(v[lo + 1:] - np.minimum.accumulate(v[lo:])[:-1])))
                    edge = 300 if tip == 'ball' else 260
                    inside = np.concatenate([step[:edge - lo - 4], step[edge - lo + 4:]])
                    worst = max(worst, float(np.max(np.abs(inside))))
            line(f'{tool}, {tip}: no ring at any of five softness steps', worst < 9 and rises < 3, f'biggest jump inside or outside {worst:.1f} of 255, light coming back outward {rises:.1f}')
    im = alone(pg, 'pencil', 'ball', 0)
    v = lum(im[1072, 603 - 296:603 + 297, :3])
    line('the ball is lit from the finger\'s side and falls away round it', v[-60:].mean() > 5 * v[:60].mean() and 380 < int(np.argmax(v)) < 500, f'lit side {v[-60:].mean():.0f}, dark side {v[:60].mean():.0f}')
    im = alone(pg, 'pencil', 'hexagon', 0)
    faces = [lum(im[int(1072 + 205 * math.sin(a)):, int(603 + 205 * math.cos(a)):][:1, :1, :3][0])[0] for a in (math.pi / 6 + i * math.pi / 3 for i in range(6))]
    gaps = np.diff(sorted(faces))
    line('the hexagon\'s six faces each take the light differently, and none is lost in the black', gaps.min() > 2 and min(faces) > 5, [round(float(f)) for f in faces])
    hues = []
    for tip in ('ball', 'hexagon'):
        im = alone(pg, 'pencil', tip, .3, colour='#d12d69')
        px = im[1072 - 280:1072 + 280:7, 603 - 280:603 + 280:7, :3].reshape(-1, 3)
        px = px[(px.max(1) > 40) & (px.min(1) < 90)]
        hues += [colorsys.rgb_to_hsv(*(q / 255))[:2] for q in px]
    h = np.array(hues)
    line('light and dark in the pen\'s own colour, no grey', np.ptp((h[:, 0] + .5) % 1) < .03 and h[:, 1].min() > .5, f'hue moves {np.ptp((h[:, 0] + .5) % 1) * 360:.1f}°, least colour {h[:, 1].min():.2f}')
    top = max(int(alone(pg, t, p, .5, colour='#ffffff')[:, :, :3].max()) for t in ('pencil', 'glow') for p in ('ball', 'hexagon'))
    line('nothing brighter than the near-white he ruled', top <= 248, f'{top} of 255')
    pg.evaluate("__app.setBackground('teal')")
    im = alone(pg, 'pencil', 'ball', 0, colour='#000000')
    line('a black ball is a truly solid black disc', im[1072 - 200:1072 + 200, 603 - 200:603 + 200, :3].max() == 0)
    pg.evaluate("__app.setBackground('black')")
    ops = [dict(k='stroke', layer=1, tool='pencil', tip=t, color='#ffffff', size=0, softness=0, opacity=1, taper=0, seed=i, pts=[100 + i * 10.3, 200 + j * 40.7], w=None, rad=.5, turn=0)
           for j, t in enumerate(('ball', 'hexagon')) for i in range(20)]
    pg.evaluate('ops => { __app.piece.ops = ops; __app.rebuild(__app.piece.layers[0]); }', ops)
    im = picture(pg)
    lit = [im[int(o['pts'][1]) - 2:int(o['pts'][1]) + 3, int(o['pts'][0]) - 2:int(o['pts'][0]) + 3, 0].max() for o in ops]
    rim = lum(alone(pg, 'pencil', 'ball', 0, colour='#ffffff', turn=0)[1072, 896:908, :3])
    steps = [v for v in rim if 12 < v < rim.max() - 12]
    line('a hard edge is smooth, and the smallest shape is never lost', min(lit) > 25 and len(steps) >= 1, f'faintest of 40 hair-small taps {min(lit)} of 255, the rim {[int(v) for v in rim]}')
    im = alone(pg, 'glow', 'ball', .45, colour='#9b5cff', core='#000000')
    line('the light pen\'s dark core: black inside, the pen\'s light round it', im[1072, 603, :3].max() < 6 and im[1072, 603 + 296, 2] > 90, [im[1072, 603, :3].tolist(), im[1072, 899, :3].tolist()])
    alone(pg, 'pencil', 'ball', .6)
    a = picture(pg, 'see-through')[1072, 603:910, 3]
    line('saved see-through, the feather is really see-through', a[0] > 250 and 40 < a[270] < 230 and a[-1] == 0 and np.all(np.diff(a) <= 1), [int(a[i]) for i in (0, 150, 270, 300)])


def flat(ctx, pg):
    """the flat shapes (α0.6): light out of focus"""
    names = ('disc', 'ring', 'plate', 'eye')
    even, over = [], []
    for tool in ('pencil', 'glow'):
        for tip in names:
            v = lum(alone(pg, tool, tip, 0, rim=0)[1072, 603:603 + 340, :3])
            body = v[v > v.max() * .9]
            even.append(float(np.ptp(body[3:-3])))
            over.append(int(v[320:].max()))
    line('flat is flat: without a rim the light is even from side to side, and ends at the edge', max(even) < 1.5 and max(over) == 0, f'biggest difference {max(even):.1f} of 255')
    rims, rings = [], []
    for tip in names:
        v = lum(alone(pg, 'glow', tip, 0, rim=1)[1072, 603 + (0 if tip != 'ring' else 140):603 + 300, :3])
        rims.append(round(float(v[-22:].max() / max(np.median(v[:60]), 1)), 1))
        w = lum(alone(pg, 'glow', tip, 1, rim=1)[1072, 603 + (213 if tip == 'ring' else 0):603 + 400, :3])
        rings.append(float(np.max(w[1:] - np.minimum.accumulate(w)[:-1])))
    line('the rim gathers the light at the edge', min(rims) > 1.8, rims)
    line('blurred all the way there is no hollow middle and no ring', max(rings) < 3, [round(x, 1) for x in rings])
    one = lum(alone(pg, 'glow', 'disc', 0, rim=0, colour='#803020')[1072, 603:604, :3])[0]
    ops = [dict(k='stroke', layer=1, tool='glow', tip='disc', color='#803020', size=.5, softness=0, opacity=1, taper=0, seed=.5, pts=[x, 1072], w=None, rad=200, turn=0, rim=0) for x in (500, 700)]
    pg.evaluate('ops => { __app.piece.ops = ops; __app.rebuild(__app.piece.layers[0]); }', ops)
    two = lum(picture(pg)[1072, 600:601, :3])[0]
    line('two discs of light add up where they cross, as real ones do', two > one * 1.6, f'{one:.0f} alone, {two:.0f} crossed')
    im = alone(pg, 'glow', 'disc', 0, colour='#9b5cff', core='#000000', rim=.35)
    line('with a dark core it is an eclipse', im[1072, 603, :3].max() < 6 and im[1072, 603 + 296, 2] > 60, [im[1072, 603, :3].tolist(), im[1072, 899, :3].tolist()])
    pg.evaluate("__app.piece.ops = []; __app.rebuild(__app.piece.layers[0]); __app.changed(false); __app.frame(performance.now())")
    h, laid = Hand(pg), []
    for i, tip in enumerate(names):
        hold(pg, 'glow' if i % 2 else 'pencil', tip, '#ffaa46', size=.8, softness=.2, opacity=.6, rim=.7)
        pg.evaluate("__app.ui.setMode('rest')")
        h.drag((300 + 180 * i, 500 + 200 * i), (400 + 180 * i, 560 + 200 * i), up=False)
        pg.wait_for_timeout(120)
        pg.evaluate('__app.frame(performance.now())')          # a slow machine may still owe the last one
        shown = pg.evaluate("(() => { __app._snap = __app.r.readPicture(false); return __app.hash(); })()")
        h.up()
        laid.append(shown == pix(pg) and last(pg)['tip'] == tip and last(pg)['rim'] == .7)
    line('each is placed like any shape, and what he sees is what lands, pixel for pixel', all(laid), laid)
    a = pix(pg)
    pg.evaluate('__app.saveNow()')
    pg.wait_for_timeout(500)
    v = pg.evaluate("__app.plain().v")
    pg.reload()
    ready(pg)
    line('closed and opened again: the same picture; the piece says an older app cannot draw it', pix(pg) == a and pg.evaluate('__app.keep.trouble') is None and v == 3, f'piece version {v}')
    pg.evaluate("__app.piece.tool = 'glow'; __app.piece.tools.glow.tip = 'disc'; __app.ui.setMode('strings')")
    line('a flat shape carries size, softness, opacity and rim', pg.evaluate("Array.from(document.querySelectorAll('[data-hit^=\"string-\"]')).map(e => e.dataset.hit.slice(7))") == ['size', 'softness', 'opacity', 'rim'])
    pg.evaluate("delete __app.piece.tools.glow.tip; delete __app.piece.tools.pencil.tip; __app.ui.setMode('rest')")


def placing(pg):
    h = Hand(pg)
    n = count(pg)
    hold(pg, 'pencil', 'ball', size=.8, softness=.3)
    h.drag((600, 500))
    op, r = last(pg), pg.evaluate('0.45 * Math.pow(120 / 0.45, 0.8)')
    line('a tap lays the shape at the pen\'s size', count(pg) == n + 1 and op['tip'] == 'ball' and abs(op['rad'] - r) < .1, op['rad'])
    before = pix(pg)
    h.drag((400, 900), (640, 900), up=False)
    pg.wait_for_timeout(120)
    live = pg.evaluate('({ n: __app.piece.ops.length, rad: __app.live.rad, turn: __app.live.turn })')
    line('while the finger is down nothing is laid, and the edge is under the finger', live['n'] == n + 1 and abs(live['rad'] - 240) < 2 and abs(live['turn']) < .01, live)
    h.send('touchMove', [(1, 400, 1140, 12)])
    pg.wait_for_timeout(120)
    turned = pg.evaluate('__app.live.turn')
    line('going round turns it', abs(turned - math.pi / 2) < .02, turned)
    h.send('touchMove', [(1, 400, 1000, 12)])
    pg.wait_for_timeout(150)
    shown = pg.evaluate("(() => { __app._snap = __app.r.readPicture(false); return __app.hash(); })()")
    h.up()
    laid = pix(pg)
    line('what he sees is what lands, pixel for pixel, also after sizing it back down', shown == laid and laid != before, f"{shown} / {laid}")
    pg.evaluate('__app.undo()')
    a = pix(pg)
    pg.evaluate('__app.redo()')
    line('undo takes it back, redo lays the same one', a == before and pix(pg) == laid)
    hold(pg, 'glow', 'hexagon', '#ffaa46', size=.6, softness=.45)
    pg.evaluate('__app.ui.setView(4, 300, 1300)')
    h.drag((600, 1000), (760, 1000))
    op = last(pg)
    pg.evaluate('__app.ui.setView(1, 0, 0)')
    line('zoomed in, it lands under the finger and is sized by it', abs(op['pts'][0] - 450) < 2 and abs(op['pts'][1] - 1550) < 2 and abs(op['rad'] - 40) < 1, [op['pts'], op['rad']])
    n = count(pg)
    h.send('touchStart', [(1, 300, 600, 12)])
    h.send('touchStart', [(1, 300, 600, 12), (2, 600, 600, 12)])
    h.send('touchMove', [(1, 200, 600, 12), (2, 700, 600, 12)])
    h.send('touchEnd', [])
    pg.wait_for_timeout(80)
    line('two fingers still zoom; no shape is left behind', count(pg) == n and pg.evaluate('__app.ui.view.z') > 1 and pg.evaluate('__app.live') is None)
    pg.evaluate('__app.ui.setView(1, 0, 0); __app.ui.pen = true')
    h.send('touchStart', [(1, 300, 600, 12)])
    h.send('touchMove', [(1, 400, 640, 12)])
    h.send('touchMove', [(1, 410, 650, 70)])
    h.send('touchEnd', [])
    pg.wait_for_timeout(80)
    line('pen mode: a shape begun by a hand is taken back', count(pg) == n and pg.evaluate('__app.live') is None)
    pg.evaluate('__app.ui.pen = false')


def interrupted(pg):
    """the cold review's: a finger resting on the pen's lamp while a line is drawn; and held sideways"""
    h = Hand(pg)
    hold(pg, 'pencil', None, '#ffd64a', size=.6)
    h.drag((200, 400), (1000, 400))
    hold(pg, 'pencil', 'hexagon', '#ffd64a', size=.61)
    pg.evaluate("__app.piece.tool = 'glow'; __app.piece.tools.glow.tip = undefined; __app.ui.render()")
    b = pg.locator('[data-hit="tool-pencil"]').bounding_box()
    k = h.f['w'] / 1206
    lamp = ((b['x'] + b['width'] / 2 - h.f['x']) / k, (b['y'] + b['height'] / 2 - h.f['y']) / k)
    h.send('touchStart', [(5, *lamp, 12)])
    h.send('touchStart', [(5, *lamp, 12), (1, 300, 900, 12)])
    for i in range(12):
        h.send('touchMove', [(5, *lamp, 12), (1, 300 + i * 30, 900, 12)])
        pg.wait_for_timeout(50)
    pg.evaluate('__app._snap = __app.r.readPicture(false)')
    old, mode = max(pg.evaluate('__app.px(600, 400)')[:3]), pg.evaluate('__app.ui.mode')
    h.send('touchEnd', [])
    pg.wait_for_timeout(100)
    line('a finger resting on the lamp while a line is drawn opens nothing, and the drawing stays', old > 100 and mode == 'rest', f'{old}, {mode}')


def sideways(pg):
    pg.set_viewport_size({'width': 874, 'height': 402})
    pg.wait_for_timeout(200)
    hold(pg, 'pencil', 'hexagon', size=.9)
    pg.evaluate("__app.ui.setMode('rest')")
    pg.touchscreen.tap(437, 180)
    pg.wait_for_timeout(120)
    turn, way = pg.evaluate("[__app.piece.ops[__app.piece.ops.length - 1].turn, __app.ui.frame.turn]")
    up = math.degrees(turn) + way
    line('sideways, a tapped hexagon stands on its point on the screen, as its dab does', abs((up + 90 + 180) % 360 - 180) < .1, f'{up:.1f}° on the screen')
    pg.set_viewport_size({'width': 402, 'height': 874})
    pg.wait_for_timeout(200)


def toured(pg):
    """the guide with a shape in the pen"""
    hold(pg, 'glow', 'ball')
    pg.evaluate("window.ROOM = id => __app.ui.guide.constructor.rooms.find(r => r.id === id)")
    shown = []
    for room in ('strings', 'pen'):
        n = pg.evaluate(f"__app.ui.guide.start(ROOM('{room}'), 0, false), ROOM('{room}').steps.length")
        for i in range(n):
            shown.append(pg.evaluate('__app.ui.guide.tour ? [__app.ui.guide.tour.i, !!__app.ui.guide.target] : null') == [i, True])
            pg.locator('[data-hit="tour-next"]').click()
            pg.wait_for_timeout(60)
    back = pg.evaluate('__app.piece.tools.glow.tip')
    pg.evaluate("__app.ui.setMode('rest')")
    line('the guide walks every step with a shape in the pen, and gives the shape back', all(shown) and back == 'ball', f'{sum(shown)} of {len(shown)} steps, {back}')


def around(pg):
    """a shape behaves like a line everywhere else"""
    h = Hand(pg)
    pg.evaluate("while (__app.piece.ops.length) __app.undo(); __app.addLayer(false)")
    hold(pg, 'pencil', 'ball', '#4a8cff', size=.9, softness=.2)
    h.drag((600, 900), (900, 900))
    two = pix(pg)
    first, second = pg.evaluate('__app.piece.layers.map(l => l.id)')
    pg.evaluate(f'__app.toggleVisible({second})')
    pg.evaluate('__app.snapshot()')
    dark = pg.evaluate('__app.px(700, 900)')
    pg.evaluate(f'__app.toggleVisible({second})')
    line('it lives on its layer: the eye hides it and brings it back', max(dark[:3]) == 0 and pix(pg) == two)
    pg.evaluate(f'__app.setActive({first}); __app.toggleLocked({second})')
    hold(pg, 'mesh', None, '#63b8be', size=.7, opacity=.8)
    seed = 'Math.random = () => 0.3'
    pg.evaluate(seed)
    h.drag((280, 700), (280, 1100), n=30)
    away = near_edge(last(pg)['strands'])
    pg.evaluate(f'__app.undo(); __app.toggleLocked({second}); __app.setActive({first})')
    h.drag((280, 700), (280, 1100), n=30)
    caught = near_edge(last(pg)['strands'])
    line('the mesh catches its edge, and leaves it alone when its layer is locked', caught >= 20 and away <= 1, f'{caught} strands on the edge, locked {away}')
    pg.evaluate('__app.undo()')
    pg.evaluate(f'__app.setActive({second})')
    for tool in ('eraser', 'blend', 'shadow'):
        a = pix(pg)
        hold(pg, tool, None, size=.8, opacity=1, softness=.3)
        h.drag((820, 760), (940, 1040))
        b = pix(pg)
        pg.evaluate('__app.undo()')
        line(f'the {tool} works on it, and undo gives it back whole', a != b and pix(pg) == a)


def near_edge(strands):
    ends = [(strands[i + 4], strands[i + 5]) for i in range(0, len(strands), 8)]
    return sum(1 for x, y in ends if abs(math.hypot(x - 600, y - 900) - 300) < 1)


def kept(ctx, pg):
    a = pix(pg)
    pg.evaluate('__app.saveNow()')
    pg.wait_for_timeout(500)
    v = pg.evaluate("new Promise(r => { const q = indexedDB.open('crudus-lux'); q.onsuccess = () => { const g = q.result.transaction('pieces').objectStore('pieces').get('current'); g.onsuccess = () => { q.result.close(); r([g.result.v, g.result.ops.length]); }; }; })")
    pg.reload()
    ready(pg)
    line('closed and opened again: the same picture, nothing called damaged', pix(pg) == a and pg.evaluate('__app.keep.trouble') is None and v[0] == 2, f'piece version {v[0]}')
    if OLD:
        hold(pg, 'glow', 'disc', '#ffaa46', size=.8)                  # a flat one, which no version before α0.6 can draw
        Hand(pg).drag((700, 1500), (800, 1540))
        a = pix(pg)
        pg.evaluate('__app.saveNow()')
        pg.wait_for_timeout(500)
        v[1] = count(pg)
        ctx.unroute('http://app.test/**')
        serve(ctx, OLD)
        old = ctx.new_page()
        old.goto(URL)
        ready(old)
        say = old.evaluate("(__app.keep.words() || ['nothing'])[0]")
        Hand(old).drag((300, 300), (700, 300))
        old.evaluate('__app.saveNow()')
        old.wait_for_timeout(500)
        old.close()
        ctx.unroute('http://app.test/**')
        serve(ctx, ROOT)
        pg.reload()
        ready(pg)
        line('an older app opened on this piece says so and never saves over it', 'newer version' in say and pix(pg) == a and count(pg) == v[1], say)
    pg.evaluate("while (__app.piece.ops.some(o => o.tip)) __app.undo(); __app.piece.redo = []")
    line('no shape in the piece any more: it is a plain piece again, for every version', pg.evaluate('__app.plain().v') == 1)
    bad = pg.evaluate("""(async () => { const { sound } = await import('./js/keep.js');
      const op = o => Object.assign({ k: 'stroke', layer: 1, tool: 'pencil', tip: 'ball', color: '#4a8cff', size: .5, softness: 0, opacity: 1, taper: 0, seed: .5, pts: [1, 2], w: null, rad: 30, turn: 1 }, o);
      const L = [{ id: 1, name: 'layer 1', visible: true }];
      const r = sound({ ops: [op({}), op({ tip: 'boat' }), op({ rad: 'x' }), op({ turn: null })], redo: [], layers: L });
      return [r.left, r.mended, r.piece.ops.map(o => [o.tip || null, o.rad === undefined ? null : o.rad, o.turn])]; })()""")
    line('a damaged shape is mended, never left out', bad[0] == 0 and bad[2][0] == ['ball', 30, 1] and bad[2][1][0] is None, bad)


def controls(pg):
    pg.evaluate("__app.ui.setMode('rest')")
    seen = {}
    for tool in ('pencil', 'glow', 'mesh', 'blend', 'shadow', 'eraser'):
        hold(pg, tool, None)
        pg.evaluate("__app.ui.setMode('strings')")
        seen[tool] = pg.locator('[data-hit^="tip-"]').count()
    # eight on the glow pen since α1.0: the heat pen stands last among its tips
    line('the two light pens carry the tips, no other pen does', seen == {'pencil': 7, 'glow': 8, 'mesh': 0, 'blend': 0, 'shadow': 0, 'eraser': 0}, seen)
    ok, notes = True, []
    for w, hh in ((402, 874), (402, 740), (375, 812), (375, 667), (440, 956), (402, 600), (375, 547), (360, 640), (320, 568), (874, 402), (852, 393), (932, 430), (568, 320)):
        pg.set_viewport_size({'width': w, 'height': hh})
        pg.wait_for_timeout(120)
        for tool in ('pencil', 'glow'):
            for pen in ('false', 'true'):
                for tip in (None, 'hexagon', 'plate'):
                    hold(pg, tool, tip)
                    pg.evaluate(f"__app.ui.pen = {pen}; __app.ui.layout(); __app.ui.setMode('strings')")
                    over = pg.evaluate(OVERLAP_JS)
                    boxes = pg.evaluate("Array.from(document.querySelectorAll('[data-hit^=\"tip-\"], [data-hit^=\"string-\"], [data-hit=\"core-colour\"]')).map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })")
                    off = [b for b in boxes if b[0] < 0 or b[1] < 0 or b[2] > w or b[3] > hh or b[2] - b[0] < 43.5 or b[3] - b[1] < 43.5]
                    if over or off:
                        ok = False
                        notes.append(f'{w}x{hh} {tool} pen={pen} {tip}: {over[:3]} off {len(off)}')
    line('the tips at thirteen screen sizes, both pens, finger and pen mode: on the screen, 44 or more, touching nothing', ok, '; '.join(notes[:4]))
    pg.set_viewport_size({'width': 402, 'height': 874})
    pg.wait_for_timeout(150)
    hold(pg, 'pencil', None)
    pg.evaluate("__app.ui.pen = false; __app.ui.layout(); __app.ui.setMode('strings')")
    four = pg.locator('[data-hit^="string-"]').count()
    pg.locator('[data-hit="tip-ball"]').tap()
    three = pg.locator('[data-hit^="string-"]').count()
    dab = pg.locator('[data-dab="ball"]').count()
    line('a tap picks the ball: the strings stay open, only those that do something, the dab is the ball itself', [four, three, dab, pg.evaluate('__app.piece.tools.pencil.tip')] == [4, 3, 1, 'ball'], [four, three, dab])
    pg.evaluate("__app.ui.setMode('rest')")
    b = pg.locator('[data-hit="tool-pencil"]').bounding_box()
    pg.touchscreen.tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    pg.wait_for_timeout(80)
    line('the pen says what it holds when it is picked', pg.locator('#chrome text', has_text='pencil · ball').count() == 1)
    pg.evaluate('__app.saveNow()')
    pg.wait_for_timeout(400)
    pg.reload()
    ready(pg)
    line('the tip is remembered', pg.evaluate('__app.piece.tools.pencil.tip') == 'ball')
    pg.evaluate("__app.ui.setMode('strings')")
    pg.locator('[data-hit="tip-line"]').tap()
    pg.evaluate("__app.ui.setMode('rest')")
    Hand(pg).drag((300, 300), (700, 300))
    line('back on line, the pen draws a line', 'tip' not in last(pg) and len(last(pg)['pts']) > 4)


def main():
    with sync_playwright() as p:
        b, ctx, pg, errs = phone(p)
        ready(pg)
        for part, args in ((light, (pg,)), (flat, (ctx, pg)), (placing, (pg,)), (interrupted, (pg,)), (sideways, (pg,)), (toured, (pg,)), (around, (pg,)), (kept, (ctx, pg)), (controls, (pg,))):
            if part is placing:
                pg.reload()
                ready(pg)
            try:
                part(*args)
            except Exception as e:
                line(f'{part.__name__} ran to its end', False, str(e).splitlines()[0][:200])
        real = [e for e in errs if 'GPU stall' not in e]
        line('no page errors', not real, real[:3] or '')
        b.close()
    n = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(n)
    json.dump({'totals': n, 'lines': R}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shape_check_results.json'), 'w'), indent=1, ensure_ascii=False)
    sys.exit(1 if n['FAIL'] else 0)


if __name__ == '__main__':
    main()
