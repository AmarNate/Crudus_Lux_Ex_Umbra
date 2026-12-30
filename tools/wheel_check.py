"""The colour circle (α0.7): every slide of it with a finger, on every size of screen, and that nothing drawn before changes.
Usage: python3 tools/wheel_check.py   (CUL_ROOT=<folder> checks another copy)"""
import colorsys, io, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from run import ARGS, ROOT, URL
from localserve import serve
from playwright.sync_api import sync_playwright

R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


class Phone:
    def __init__(s, b, w=402, h=874, safe=(62, 34, 0), **more):
        s.ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True, **more)
        serve(s.ctx, ROOT)
        s.pg, s.errs = s.ctx.new_page(), []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e)[:200]))
        s.pg.goto(URL)
        s.safe = safe
        s.ready()
        s.cdp = s.ctx.new_cdp_session(s.pg)

    def ready(s):
        s.pg.wait_for_selector('body[data-ready]')
        s.pg.evaluate('window.__home && __home.dismiss(true)')
        top, foot, side = s.safe
        s.pg.add_style_tag(content=f'#safe {{ padding: {top}px {side}px {foot}px {side}px !important }}')
        s.pg.evaluate('__app.ui.layout(); __app.ui.render()')
        s.pg.wait_for_timeout(80)

    def ev(s, js):
        return s.pg.evaluate(js)

    def send(s, kind, *pts, r=12):
        s.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': 1, 'radiusX': r, 'radiusY': r} for x, y in pts]})

    def slide(s, *pts, r=12):
        s.send('touchStart', pts[0], r=r)
        for p in pts[1:]:
            s.send('touchMove', p, r=r)
        s.send('touchEnd')
        s.pg.wait_for_timeout(120)

    def mid(s, hit):
        return s.ev(f"(() => {{ const b = document.querySelector('[data-hit=\"{hit}\"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }})()")

    def tap(s, hit):
        s.slide(s.mid(hit))

    def open(s):
        s.ev("__app.ui.setMode('rest')")
        s.tap('core')
        s.w = s.ev('__app.ui.scene.wheel')

    def at(s, h):
        return s.w['x'] + s.w['r'] * math.sin(h * math.tau), s.w['y'] - s.w['r'] * math.cos(h * math.tau)

    def rod(s, i, v):
        return s.w['slides'][i], s.w['foot'] - (s.w['foot'] - s.w['head']) * v

    def colour(s):
        return s.ev('__app.piece.color')

    def rest(s):
        s.pg.wait_for_function('!__lux.raf && !__lux.home', timeout=15000)

    def shot(s):
        return np.array(Image.open(io.BytesIO(s.pg.screenshot())).convert('RGB')).astype(int)


def rgb(c):
    return [int(c[i:i + 2], 16) for i in (1, 3, 5)]


def draw(a, y, x0=80, x1=300):
    a.slide(*[(x0 + (x1 - x0) * i / 12, y) for i in range(13)])


def words(a):
    got = a.ev("(document.querySelector('[data-word=colours]') || {}).textContent")
    line('the light at the bottom says what it opens', got == 'colours', got)
    a.send('touchStart', (120, 300))
    a.send('touchMove', (150, 320))
    hidden = a.ev("getComputedStyle(document.getElementById('chrome')).opacity + getComputedStyle(document.getElementById('chrome')).visibility")
    a.send('touchEnd')
    line('and goes dark with the lamps while a line is down', hidden.startswith('0') or 'hidden' in hidden, hidden)
    a.open()
    said = a.ev("[...document.querySelectorAll('#chrome text')].map(t => t.textContent)")
    line('open, every part says what it is', all(w in said for w in ('vivid', 'pale', 'light', 'dark', 'draw', 'hold a colour for darker and lighter')), said)


def ring(a):
    a.ev("__app.piece.color = '#d12d69'")
    before = a.ev('__app.snapshot(), __app.hash()')
    a.open()
    line('one tap on the light: the circle and the dots together', a.ev("!!document.querySelector('[data-hit=\"wheel-ring\"]') && document.querySelectorAll('[data-hit^=\"own-\"], [data-hit^=\"ig-\"]').length") == 19)
    a.slide(a.at(.9), a.at(.94), a.at(.97), a.at(0))
    line('slid to the very top from pink: a full, true red', a.colour() == '#ff0000', a.colour())
    off = []
    for i in range(12):
        a.slide(a.at((i + .4) / 12))
        h, s, v = colorsys.rgb_to_hsv(*[q / 255 for q in rgb(a.colour())])
        off.append(abs(h - (i + .4) / 12))
    line('every place on it gives the colour that stands there', max(off) < .004, f'furthest off {max(off) * 360:.2f} degrees')
    a.send('touchStart', a.at(.1))
    seen = []
    for i in range(6):
        a.send('touchMove', a.at(.1 + i * .05))
        seen.append(a.colour())
    a.send('touchEnd')
    line('the pen takes it while the finger slides, nothing to confirm', len(set(seen)) == 6, seen)
    a.send('touchStart', a.at(.25))
    a.send('touchMove', (a.w['x'] + 20, a.w['y'] + 4))
    a.send('touchMove', (a.w['x'] + 190, a.w['y'] + 60))
    ok = a.colour()
    a.send('touchEnd')
    line('a finger that wanders off the ring still turns it', ok != seen[-1] and a.ev('__app.ui.mode') == 'colours', ok)
    line('what was drawn before keeps its colour', a.ev('__app.snapshot(), __app.hash()') == before)


def rods(a):
    a.open()
    a.slide(a.at(0))
    a.slide(a.rod(0, 1), a.rod(0, .5))
    line('pale: half way is a washed red', max(abs(p - q) for p, q in zip(rgb(a.colour()), (255, 128, 128))) <= 2, a.colour())
    a.slide(a.rod(0, .5), a.rod(0, 1.2))
    a.slide(a.rod(1, 1), a.rod(1, .5))
    line('dark: half way is a deep red', max(abs(p - q) for p, q in zip(rgb(a.colour()), (128, 0, 0))) <= 2, a.colour())
    a.slide(a.at(1 / 3))
    line('the ring keeps the slides he set', max(abs(p - q) for p, q in zip(rgb(a.colour()), (0, 128, 0))) <= 2, a.colour())
    a.slide(a.rod(1, .5), a.rod(1, -.2))
    dark = a.colour()
    a.slide(a.at(0))
    line('from black the ring still gives a colour', dark == '#000000' and a.colour() == '#ff0000', f'{dark} → {a.colour()}')
    a.ev("__app.piece.color = '#ffffff'")
    a.open()
    a.slide(a.at(.0))
    line('and from white', a.colour() == '#ff0000', a.colour())


def back(a):
    a.open()
    a.slide(a.at(.6))
    c, n = a.colour(), a.ev('__app.piece.ops.length')
    a.tap('wheel-take')
    line('the drop: back to drawing, the colour kept', a.ev('__app.ui.mode') == 'rest' and a.colour() == c)
    draw(a, 330)
    line('and the next line is that colour', a.ev('__app.piece.ops.at(-1).color') == c and a.ev('__app.piece.ops.length') == n + 1, c)
    a.open()
    a.slide(a.at(.1))
    c = a.colour()
    a.slide((201, 180))
    line('a tap on the drawing goes back too, and lays nothing', a.ev('__app.ui.mode') == 'rest' and a.colour() == c and a.ev('__app.piece.ops.length') == n + 1)
    a.pg.wait_for_timeout(1500)
    a.pg.reload()
    a.ready()
    line('the colour is there when the app opens again', a.colour() == c, a.colour())


def true_red(a):
    a.open()
    a.tap('own-6')
    line('red red is a dot of its own: one tap', a.colour() == '#ff0a14' and a.ev('__app.ui.mode') == 'rest', a.colour())
    a.ev("__app.piece.tool = 'pencil'; Object.assign(__app.piece.tools.pencil, { size: .8, softness: 0, opacity: 1 }); delete __app.piece.tools.pencil.tip; __app.ui.render()")
    draw(a, 240)
    laid = a.shot()[480, 380]
    a.open()
    a.rest()
    drop = a.shot()[int(a.w['y'] * 2), int(a.w['x'] * 2)]
    line('the pencil lays it red: hardly any green or blue in it', laid[0] > 225 and max(laid[1:]) < 30, laid.tolist())
    line('the drop shows the very colour the pencil lays', max(abs(laid - drop)) <= 3, f'laid {laid.tolist()}, shown {drop.tolist()}')
    worst = 0
    for c in ('#4a8cff', '#101010', '#8a2be2', '#ffd64a'):
        a.ev(f"__app.piece.color = '{c}'")
        a.open()
        a.rest()
        got = a.shot()[int(a.w['y'] * 2), int(a.w['x'] * 2)]
        a.ev("__app.ui.setMode('rest')")
        draw(a, 200)
        worst = max(worst, int(max(abs(a.shot()[400, 380] - got))))
        a.ev('__app.undo()')
    line('and so for four other colours', worst <= 4, f'most apart {worst} of 255')
    a.ev("__app.piece.color = '#ffffff'")
    a.open()
    a.rest()
    im = a.shot()
    line('no white on it, also with a white pen', im[int((a.w['y'] - 140) * 2):int((a.w['y'] + 130) * 2)].min(2).max() <= 228, int(im[600:1100].min(2).max()))


def core(a):
    a.ev("__app.piece.tool = 'glow'; __app.piece.color = '#9b5cff'; delete __app.piece.tools.glow.core; __app.ui.setMode('strings')")
    a.pg.wait_for_timeout(100)
    a.tap('core-colour')
    a.w = a.ev('__app.ui.scene.wheel')
    a.slide(a.at(0))
    got = a.ev('[__app.piece.tools.glow.core, __app.piece.color]')
    a.tap('wheel-take')
    mode = a.ev('__app.ui.mode')
    a.tap('core-colour')
    a.w = a.ev('__app.ui.scene.wheel')
    a.slide(a.rod(0, 1), a.rod(0, -.2))
    line('opened from the glow pen\'s core it gives the core, not the pen; the drop goes back to the strings; white is the neon',
         got == ['#ff0000', '#9b5cff'] and mode == 'strings' and a.ev("'core' in __app.piece.tools.glow") is False, got)
    a.ev("__app.ui.setMode('rest')")


def ramp(a):
    a.open()
    x, y = a.mid('own-6')
    a.send('touchStart', (x, y))
    a.pg.wait_for_timeout(520)
    a.send('touchEnd')
    a.pg.wait_for_timeout(100)
    line('a colour held shows its seven steps, and the circle steps aside', a.ev("[document.querySelectorAll('[data-hit^=\"ramp-\"]').length, !!document.querySelector('[data-hit^=\"wheel-\"]')]") == [7, False])
    a.tap('ramp-2')
    line('a step of it is taken', a.ev('__app.ui.mode') == 'rest' and a.colour() == '#b8070e', a.colour())


def specks(a):
    n = a.ev('__app.piece.ops.length')
    a.ev("__app.piece.tool = 'pencil'; Object.assign(__app.piece.tools.pencil, { tip: 'plate', size: .24 }); __app.ui.setMode('rest')")
    a.slide((200, 300))
    note = a.ev('__app.ui.note && __app.ui.note.text')
    line('a stray tap with a small hexagon lays nothing, and says how', a.ev('__app.piece.ops.length') == n and note == 'drag out to size it' and not a.ev('!!__app.live'), note)
    a.slide((200, 300), (220, 300), (250, 300))
    line('dragged out it lands', a.ev('__app.piece.ops.length') == n + 1 and abs(a.ev('__app.piece.ops.at(-1).rad') - 150) < 6, a.ev('__app.piece.ops.at(-1).rad'))
    a.ev('__app.piece.tools.pencil.size = .8')
    a.slide((200, 480))
    line('a tap at a bigger size still stamps', a.ev('__app.piece.ops.length') == n + 2)
    k, small = a.ev('__app.piece.ops.length'), []
    for tool, size in (('pencil', .467), ('glow', .529)):
        for tip in ('ball', 'hexagon', 'disc', 'plate'):
            a.ev(f"__app.piece.tool = '{tool}'; Object.assign(__app.piece.tools.{tool}, {{ tip: '{tip}', size: {size} }})")
            a.slide((120 + 8 * len(small), 560))
            small.append(a.ev('__app.piece.ops.length') - k)
    line('and at the size a new pen starts with (cold review)', small == list(range(1, 9)), small)
    for _ in small:
        a.ev('__app.undo()')
    a.ev("__app.piece.tool = 'pencil'; delete __app.piece.tools.glow.tip; __app.piece.tools.pencil.size = .24")
    a.send('touchStart', (200, 300))
    a.send('touchCancel')
    a.pg.wait_for_timeout(80)
    line('a small touch the phone takes away leaves nothing either (cold review)', a.ev('__app.piece.ops.length') == n + 2)
    a.ev("__app.ui.applyLowered(true)")
    a.slide((200, 300))
    line('with the basin pulled down the word still shows (cold review)', 'drag out to size it' in a.ev("[...document.querySelectorAll('#chrome text')].map(t => t.textContent)"))
    a.ev("__app.ui.applyLowered(false)")
    a.ev("delete __app.piece.tools.pencil.tip; __app.piece.tools.pencil.size = .24")
    a.slide((200, 520))
    line('a tap with a line still leaves its dot', a.ev('__app.piece.ops.length') == n + 3)


def interrupted(a):
    a.open()
    a.slide((a.w['x'], a.w['y']), (a.w['x'] + 30, a.w['y']), a.at(.25))
    line('pulled from the drop out to the ring, it turns the ring (cold review)', a.colour() == '#80ff00' and a.ev('__app.ui.mode') == 'colours', a.colour())
    two = lambda kind, *pts: a.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i, 'radiusX': 12, 'radiusY': 12} for i, x, y in pts]})
    for name, other in (('the drawing', (200, 150)), ('a dot', tuple(a.mid('own-0'))), ('the light', tuple(a.mid('core')))):
        a.slide(a.at(.25))
        two('touchStart', (1, *a.at(.25)))
        two('touchStart', (1, *a.at(.25)), (2, *other))
        two('touchEnd', (1, *a.at(.25)))
        two('touchMove', (1, *a.at(.5)))
        two('touchEnd')
        a.pg.wait_for_timeout(100)
        line(f'a second finger on {name} mid-slide does nothing (cold review)', a.colour() == '#00ffff' and a.ev('__app.ui.mode') == 'colours' and not a.ev('__app.ui.mixing') and not a.errs, f'{a.colour()} {a.errs}')
    a.send('touchStart', a.at(.5))
    a.pg.set_viewport_size({'width': 874, 'height': 402})
    a.pg.wait_for_timeout(250)
    a.w = a.ev('__app.ui.scene.wheel')
    a.send('touchMove', a.at(.25))
    c = a.colour()
    a.send('touchEnd')
    line('the phone turned mid-slide: the colour is the one under the finger (cold review)', max(abs(p - q) for p, q in zip(rgb(c), (128, 255, 0))) <= 2, c)
    a.pg.set_viewport_size({'width': 402, 'height': 874})
    a.pg.wait_for_timeout(250)
    a.open()
    a.send('touchStart', a.at(.5))
    a.ev('__app.saveNow(true)')
    a.pg.wait_for_timeout(300)
    a.pg.reload()
    a.ready()
    line('put away mid-slide, the colour is kept (cold review)', a.colour() == '#00ffff', a.colour())
    a.send('touchCancel')
    a.ev("__app.ui.setMode('rest')")
    x, y = a.ev("(() => { const b = document.querySelector('[data-word=colours]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()")
    n = a.ev('__app.piece.ops.length')
    a.slide((x, y))
    line('the word "colours" itself can be pressed (cold review)', a.ev('__app.ui.mode') == 'colours' and a.ev('__app.piece.ops.length') == n)
    a.ev("__app.ui.setMode('rest')")


def hand(a):
    a.ev('__app.ui.pen = true')
    a.open()
    c = a.colour()
    a.slide(a.at(.4), a.at(.5), r=70)
    line('pen mode: a resting hand never turns it', a.colour() == c)
    a.send('touchStart', a.at(.4), r=12)
    a.send('touchMove', a.at(.45), r=70)
    a.send('touchEnd')
    a.pg.wait_for_timeout(80)
    line('and a touch that spreads into a hand puts the colour back', a.colour() == c, a.colour())
    a.ev("__app.ui.pen = false; __app.ui.setMode('rest')")


SIZES = ((402, 874, (62, 34, 0)), (402, 788, (0, 0, 0)), (375, 667, (0, 0, 0)), (390, 844, (47, 34, 0)), (440, 956, (62, 34, 0)), (320, 568, (0, 0, 0)),
         (360, 740, (0, 0, 0)), (874, 402, (0, 21, 62)), (852, 393, (0, 21, 59)), (932, 430, (0, 21, 59)), (667, 375, (0, 0, 0)))


def sizes(b):
    for w, h, safe in SIZES:
        a = Phone(b, w, h, safe)
        a.open()
        got = a.ev("""() => { const W = __app.ui.scene.wheel, bad = [], box = n => document.querySelector('[data-hit="' + n + '"]').getBoundingClientRect();
          const dots = [...document.querySelectorAll('#chrome circle[r="22"][data-hit]')].filter(e => e.dataset.hit !== 'wheel-take').map(e => { const q = e.getBoundingClientRect(); return [e.dataset.hit, q.x + 22, q.y + 22]; });
          const rods = ['wheel-vivid', 'wheel-light'].map(n => [n, box(n)]), top = [...document.querySelectorAll('#chrome > [data-hit], #chrome > g > [data-hit]')].filter(e => /guide|tone|save|link/.test(e.dataset.hit)).map(e => [e.dataset.hit, e.getBoundingClientRect()]);
          const gap = (b, x, y) => Math.hypot(Math.max(0, b.left - x, x - b.right), Math.max(0, b.top - y, y - b.bottom));
          for (const [n, x, y] of dots) { if (Math.hypot(x - W.x, y - W.y) < W.r + 44 - .5) bad.push('ring/' + n); for (const [m, r] of rods) if (gap(r, x, y) < 21.5) bad.push(m + '/' + n); }
          for (const [n, r] of [...rods, ...top]) if (gap(r, W.x, W.y) < W.r + 21.5) bad.push('ring/' + n);
          for (const [n, r] of rods) for (const [m, t] of top) if (r.left < t.right && t.left < r.right && r.top < t.bottom - .5 && t.top < r.bottom) bad.push(n + '/' + m);
          const texts = [...document.querySelectorAll('#chrome text')].map(t => [t.textContent, t.getBoundingClientRect()]);
          for (const [t, r] of texts) if (r.left < 2 || r.right > innerWidth - 2 || r.top < 0 || r.bottom > innerHeight) bad.push('off: ' + t);
          texts.forEach(([t, r], i) => texts.slice(i + 1).forEach(([u, q]) => { if (r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) bad.push(t + '/' + u); }));
          for (const [t, r] of texts) for (const [n, x, y] of dots) if (gap(r, x, y) < 13) bad.push('words on a dot: ' + t + '/' + n);
          const hold = texts.find(t => t[0].startsWith('hold')); if (hold && gap(hold[1], W.x, W.y) < W.r + 12) bad.push('words on the ring');
          if (W.r + 34 > W.y - __app.ui.vt - 0) bad.push('too high');
          return [bad, Math.round(W.r), Math.round(W.foot - W.head)]; }""")
        a.pg.wait_for_timeout(700)
        a.slide(a.at(0))
        a.rest()
        a.pg.screenshot(path=f'/tmp/wheel_{w}x{h}.png')
        line(f'{w} x {h}: nothing touches, no word is cut or covered, red at the top', not got[0] and a.colour() == '#ff0000' and got[1] >= 38 and not a.errs, f'radius {got[1]}, slides {got[2]} long {got[0]} {a.errs}')
        a.ctx.close()


def plain(a):
    a.ev("__app.piece.color = '#ff0a14'; window.X = __lux.gl.getExtension('WEBGL_lose_context'); X.loseContext()")
    a.pg.wait_for_function('!__lux.ok')
    a.open()
    a.slide(a.at(.5))
    im = a.shot()
    seen = [im[int(a.at(h)[1] * 2), int(a.at(h)[0] * 2)].tolist() for h in (0, 1 / 3, 2 / 3)]
    line('without its graphics the circle is drawn plain and still works', a.colour() == '#00ffff' and all(max(c) > 200 and c.index(max(c)) == i for i, c in enumerate(seen)), seen)
    a.pg.screenshot(path='/tmp/wheel_plain.png')
    a.ev("X.restoreContext(); __app.ui.setMode('rest')")
    a.pg.wait_for_function('__lux.ok')


def calm(b):
    a = Phone(b, reduced_motion='reduce')
    a.open()
    a.pg.wait_for_timeout(300)
    line('with reduced motion asked for, the circle is simply there', a.ev('__lux.wheel.open.v === 1 && !__lux.raf'))
    a.ctx.close()


def frames(a):
    a.ev("__app.ui.setMode('rest')")
    a.pg.wait_for_timeout(2600)                    # the last word on the screen has gone
    a.open()
    a.rest()
    a.pg.wait_for_timeout(300)
    a.ev('window.N = 0; window.D0 = __lux.draw.bind(__lux); __lux.draw = () => { N++; D0(); }; 0')
    a.pg.wait_for_timeout(600)
    still = a.ev('N')
    for i in range(20):
        a.slide(a.at(i / 20))
    moved = a.ev('N')
    a.ev('__lux.draw = D0')
    line('open and left alone, nothing moves and nothing is drawn', still == 0, f'{still} at rest, {moved} while sliding')


if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        a = Phone(b)
        for group in (words, ring, rods, back, true_red, core, ramp, specks, interrupted, hand, frames, plain):
            group(a)
        line('no page errors', not a.errs, a.errs)
        a.ctx.close()
        calm(b)
        sizes(b)
        b.close()
    t = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(t)
    json.dump({'lines': R, 'totals': t}, open(os.path.join(ROOT, 'tools/wheel_check_results.json'), 'w'), ensure_ascii=False, indent=1)
