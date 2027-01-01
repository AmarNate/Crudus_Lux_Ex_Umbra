"""The chamber's light (α0.6): the lamps, the passages, the menus that step the drawing aside, and that none of it ever gets
between him and a line. One line per thing that must hold.
Usage: python3 tools/chamber_check.py   (CUL_ROOT=<folder> checks another copy)"""
import io, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from run import ARGS, ROOT, URL, phone
from localserve import serve
from playwright.sync_api import sync_playwright

R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


def shot(pg):
    return np.array(Image.open(io.BytesIO(pg.screenshot())).convert('RGB')).astype(int)


def light(pg):
    """only what the chamber's light draws, over black, as the screen would add it up"""
    return np.array(pg.evaluate("""() => { const c = document.createElement('canvas'); c.width = 402; c.height = 874;
      __lux.fine = false; __lux.draw(); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 402, 874);
      g.drawImage(__lux.cv, 0, 0, 402, 874); return Array.from(g.getImageData(0, 0, 402, 874).data); }""")).reshape(874, 402, 4)[:, :, :3]


def rest(pg, ms=9000):
    """waits until the light holds still"""
    pg.wait_for_function('!__lux.raf && !__lux.home', timeout=ms)


def ready(pg):
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate('window.__home && __home.dismiss(true)')
    pg.wait_for_timeout(60)


def touch(cdp, kind, *pts):
    cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': 1, 'radiusX': 12, 'radiusY': 12} for x, y in pts]})


def written(root):
    """what the phone's graphics leave undefined never ships: a square written as a power, a fade written backwards"""
    import re
    src = ''.join(open(os.path.join(root, 'js', f)).read() for f in ('chamber-glsl.js', 'shapes.js'))
    back = [m.group(0) for m in re.finditer(r'smoothstep\((-?[\d.]+), (-?[\d.]+),', src) if float(m.group(1)) >= float(m.group(2))]
    line('no power of two of what can be negative, no fade from high to low', len(re.findall(r', 2\.0\)\)?', ''.join(re.findall(r'pow\([^;]*?, 2\.0\)', src)))) == 0 and not back, back)


def lamps(pg):
    pg.evaluate("__app.piece.color = '#ffaa46'; __app.piece.tool = 'glow'; __app.ui.setMode('rest')")
    rest(pg)
    im = light(pg)
    seen = pg.evaluate("[...__lux.lamps].map(([id, m]) => [id, m.x, m.y, m.r])")
    lum = im.max(2)
    faint = [i for i, x, y, r in seen if i not in ('undo', 'redo') and lum[int(y - r):int(y + r), int(x - r):int(x + r)].max() < 70]
    line('every lamp can be found in the dark', len(seen) == 15 and not faint, f'{len(seen)} lamps, too faint: {faint}')
    core = pg.evaluate('__app.ui.core')
    sides = []
    for i, x, y, r in seen:
        if i not in ('tool-pencil', 'tool-blend', 'tool-shadow'):
            continue
        dx, dy = core['x'] - x, core['y'] - y
        d = (dx * dx + dy * dy) ** .5
        ys, xs = np.mgrid[int(y - r):int(y + r), int(x - r):int(x + r)]
        way = (xs - x) * dx / d + (ys - y) * dy / d
        part = lum[int(y - r):int(y + r), int(x - r):int(x + r)]
        sides.append(round(float(part[way > r * .2].max() / max(part[way < -r * .2].max(), 1)), 2))
    line('a lamp is brightest on the side that faces the Core', min(sides) > 1, sides)
    pg.evaluate("__app.piece.color = '#ffffff'; __app.ui.setMode('rest')")
    rest(pg)
    top = 0
    for mode in ("'rest'", "'strings'", "'colours'"):
        pg.evaluate(f'__app.ui.setMode({mode})')
        rest(pg)
        top = max(top, int(light(pg).min(2).max()))
    line('no white in the chamber, also with a white pen', top <= 215, f'whitest point {top} of 255')
    pg.evaluate("__app.piece.color = '#d12d69'; __app.ui.setMode('rest')")
    rest(pg)
    a = light(pg)
    pg.wait_for_timeout(700)
    same = pg.evaluate('!__lux.raf')
    line('nothing moves at rest, and nothing is drawn', same and np.abs(light(pg) - a).max() <= 1)


def lines_first(pg):
    """nothing of it runs under a line"""
    cdp = pg.context.new_cdp_session(pg)
    pg.evaluate("__app.ui.setMode('rest'); __app.piece.tool = 'pencil'; __app.ui.render()")
    touch(cdp, 'touchStart', (120, 300))
    touch(cdp, 'touchMove', (160, 330))
    state = pg.evaluate("[!!__lux.raf, getComputedStyle(__lux.cv).visibility, document.body.classList.contains('drawing')]")
    line('a line starts while the light is still running: it stops at once', state == [False, 'hidden', True], state)
    runs = []
    for i in range(6):
        touch(cdp, 'touchMove', (170 + i * 8, 340 + i * 4))
        pg.wait_for_timeout(30)
        runs.append(pg.evaluate('!!__lux.raf'))
    im = shot(pg)[2300:, :, :]
    line('while the line is down nothing of it runs or shows', not any(runs) and im.max() < 6, f'brightest under the drawing {im.max()}')
    n = pg.evaluate('__app.piece.ops.length')
    lit = []
    for i in range(4):
        touch(cdp, 'touchEnd')
        touch(cdp, 'touchStart', (100 + i * 30, 420))
        touch(cdp, 'touchMove', (120 + i * 30, 460))
        lit.append(pg.evaluate('!!__lux.raf'))
    touch(cdp, 'touchEnd')
    line('quick lines one after another never light the chamber between them', not any(lit) and pg.evaluate('__app.piece.ops.length') == n + 5, lit)
    rest(pg)
    line('the hand is off: the lamps come back', light(pg)[700:, :].max() > 150)


def pressed_through(pg):
    """the chamber drawn again between a press and its lift"""
    cdp = pg.context.new_cdp_session(pg)
    pg.evaluate("__app.ui.setMode('rest'); __app.piece.tool = 'pencil'; __app.ui.render()")
    b = pg.locator('[data-hit="tool-shadow"]').bounding_box()
    touch(cdp, 'touchStart', (b['x'] + 22, b['y'] + 22))
    pg.evaluate('__app.ui.render()')
    touch(cdp, 'touchEnd')
    pg.wait_for_timeout(600)
    got = pg.evaluate('[__app.piece.tool, __app.ui.mode]')
    line('a tap counts, and opens nothing, also when the screen is drawn again under it', got == ['shadow', 'rest'], got)


def steps_back(pg):
    cdp = pg.context.new_cdp_session(pg)
    for mode in ('layers', 'save', 'link'):
        pg.evaluate(f"__app.ui.setMode('{mode}')")
        pg.wait_for_timeout(900)
        a, p = pg.evaluate("[document.getElementById('art'), document.getElementById('panel')].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })")
        line(f'{mode}: the drawing stands beside the menu, whole, nothing over it', a[2] <= p[0] and a[0] >= 0 and a[1] >= 40 and a[3] < pg.evaluate('__app.ui.edgeY()'), [round(v) for v in a + p])
    pg.evaluate("__app.ui.setMode('layers')")
    pg.wait_for_timeout(700)
    f = pg.evaluate('__app.ui.frame')
    touch(cdp, 'touchStart', (100, 300))
    touch(cdp, 'touchEnd')
    touch(cdp, 'touchStart', (90, 500))
    touch(cdp, 'touchMove', (150, 540))
    touch(cdp, 'touchEnd')
    pts = pg.evaluate('__app.piece.ops[__app.piece.ops.length - 1].pts')
    k = 1206 / f['w']
    off = max(abs(pts[0] - (90 - f['x']) * k), abs(pts[1] - (500 - f['y']) * k))
    line('a menu closed and a line begun at once: it lands under the finger, however far the drawing still had to come', off < 1.5, f'{off:.2f} story points off')
    shut = []
    for x, y in ((90, 150), (90, 640), (90, 400)):
        pg.evaluate("__app.ui.setMode('layers')")
        pg.touchscreen.tap(x, y)
        shut.append(pg.evaluate('__app.ui.mode'))
    line('a tap beside the menu closes it, on the drawing or in the dark round it', shut == ['rest'] * 3, shut)
    pg.evaluate("__app.ui.setMode('layers')")
    pg.set_viewport_size({'width': 874, 'height': 402})
    pg.wait_for_timeout(200)
    framed = pg.evaluate("document.getElementById('art').classList.contains('back')")
    pg.set_viewport_size({'width': 402, 'height': 874})
    pg.wait_for_timeout(200)
    line('turned sideways with a menu open, no frame stays round the drawing', framed is False)
    pg.evaluate("__app.ui.setMode('layers')")
    b = pg.locator('#panel [data-hit="bg-teal"]').bounding_box()
    pg.touchscreen.tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    early = pg.evaluate("[__app.piece.bg, document.querySelectorAll('#unfolding').length, document.getElementById('panel').className]")
    pg.evaluate("__app.setBackground('black')")
    line('a menu can be pressed while it still unfolds', early == ['teal', 0, 'mode-layers'], early)
    pg.evaluate("__app.ui.setMode('save')")
    pg.wait_for_timeout(120)
    pg.evaluate("__app.ui.setMode('rest')")
    ghost = pg.evaluate("[!!document.getElementById('folding'), document.querySelectorAll('#folding [data-hit]').length, document.getElementById('panel').children.length]")
    pg.wait_for_timeout(500)
    line('a closed menu is really gone while its copy folds back; the copy holds nothing to press and leaves', ghost == [True, 0, 0] and not pg.evaluate("!!document.getElementById('folding')"), ghost)


def the_way_in(ctx, pg):
    pg.reload()
    pg.wait_for_selector('body[data-ready]')
    pg.wait_for_timeout(2600)
    b = pg.locator('[data-hit="home-draw"]').bounding_box()
    n = pg.evaluate('__app.piece.ops.length')
    pg.touchscreen.tap(b['x'] + 60, b['y'] + 28)
    pg.wait_for_timeout(150)
    going = pg.evaluate("!!__lux.home && document.body.classList.contains('home')")
    cdp = pg.context.new_cdp_session(pg)
    touch(cdp, 'touchStart', (120, 300))
    touch(cdp, 'touchMove', (180, 360))
    touch(cdp, 'touchEnd')
    pg.wait_for_timeout(100)
    line('a line drawn while the home still parts is a line, and the home is gone', going and pg.evaluate('__app.piece.ops.length') == n + 1 and pg.evaluate("!__lux.home && !document.body.classList.contains('home')"))
    pg.reload()
    pg.wait_for_selector('body[data-ready]')
    pg.wait_for_timeout(1200)
    pg.locator('[data-hit="home-draw"]').tap()
    rest(pg, 20000)
    line('the way in ends in the chamber, every lamp lit', pg.evaluate("!document.getElementById('home') && !document.body.classList.contains('home')") and light(pg)[700:].max() > 150)


def odd_ways_in(ctx, pg):
    """the cold review's: a lamp touched on the way in, the graphics lost on the way in, "draw" before the app is there"""
    pg.reload()
    pg.wait_for_selector('body[data-ready]')
    pg.wait_for_timeout(1500)
    q = pg.locator('[data-hit="layers"]').bounding_box()
    pg.evaluate('__home.dismiss()')
    pg.wait_for_timeout(100)
    pg.touchscreen.tap(q['x'] + 22, q['y'] + 22)
    got = pg.evaluate("[__app.ui.mode, document.body.classList.contains('home')]")
    line('a lamp touched on the way in works, and the way in is over', got == ['layers', False], got)
    pg.reload()
    pg.wait_for_selector('body[data-ready]')
    pg.wait_for_timeout(1500)
    pg.evaluate("window.X = __lux.gl.getExtension('WEBGL_lose_context'); __home.dismiss()")
    pg.wait_for_timeout(100)
    pg.evaluate('X.loseContext()')
    pg.wait_for_timeout(400)
    line('its graphics lost on the way in: the chamber is there, drawn plain', pg.evaluate("!document.body.classList.contains('home') && document.querySelectorAll('#chrome [fill^=\"url(#cl\"]').length > 0"))
    slow = ctx.new_page()
    slow.add_init_script("const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { const q = o.apply(this, a), late = {}; for (const k of ['onsuccess']) Object.defineProperty(q, k, { set(f) { q.addEventListener('success', e => setTimeout(() => f.call(q, e), 2500)); } }); return q; };")
    slow.goto(URL)
    slow.wait_for_function('!!window.__home')
    slow.wait_for_timeout(700)
    early = slow.evaluate("(() => { const r = !document.body.dataset.ready; __home.dismiss(); return r; })()")
    slow.wait_for_timeout(300)
    lives = slow.evaluate('__home.running()')
    slow.wait_for_selector('body[data-ready]', timeout=20000)
    slow.wait_for_function("!__lux.home && !document.body.classList.contains('home')", timeout=20000)
    line('"draw" tapped while the app still loads: the diamond lives on, then parts by itself', early and lives, [early, lives])
    slow.close()


def without(pg):
    """the graphics taken away: the plain lamps stand in, and everything still works"""
    pg.reload()
    ready(pg)
    pg.evaluate("__app.ui.preparePicture(); __app.ui.lastPicture = __app.ui.ready; __app.ui.showPicture()")
    pg.evaluate("__app.ui.render()")
    line('the picture to press and hold stays when the screen is drawn again', pg.locator('#panel .picture img').count() == 1)
    pg.evaluate("__app.ui.setMode('rest')")
    pg.evaluate("window.X = __lux.gl.getExtension('WEBGL_lose_context'); X.loseContext()")
    pg.wait_for_function('!__lux.ok')
    pg.wait_for_timeout(150)
    stops = pg.evaluate("""Array.from(document.querySelectorAll('#chrome [data-hit^="tool-"]')).map(h => { const p = h.parentNode.querySelector('[fill^="url(#cl"],[stroke^="url(#cl"]');
      const id = (p.getAttribute('fill') || '').startsWith('url') ? p.getAttribute('fill') : p.getAttribute('stroke'); return document.querySelector(id.slice(4, -1)).querySelectorAll('stop').length; })""")
    line('without its graphics every lamp is drawn plain, with its satin face', len(stops) == 6 and all(n == 4 for n in stops), stops)
    drawn = []
    for mode, sel in (('strings', '#chrome circle[r="8"]'), ('colours', '#chrome circle[r="12"]')):
        pg.evaluate(f"__app.ui.setMode('{mode}')")
        drawn.append(pg.locator(sel).count())
    line('the strings and the colours too', drawn[0] >= 3 and drawn[1] >= 9, drawn)
    pg.evaluate("__app.ui.setMode('rest'); X.restoreContext()")
    pg.wait_for_function('__lux.ok')
    rest(pg)
    line('given back, the light takes over again', light(pg)[700:].max() > 150 and pg.locator('#chrome [fill^="url(#cl"]').count() == 0)


def lever(pg):
    pg.evaluate("__app.ui.setMode('rest'); __app.ui.setLowered(true, document.querySelector('[data-basin]'))")
    seen = []
    for i in range(9):
        pg.wait_for_timeout(30)
        if i == 2:
            pg.evaluate('__app.ui.render()')
        seen.append(round(pg.evaluate('__lux.drop.v')))
    pg.wait_for_timeout(500)
    line('the basin slides away in one go, also when the screen is drawn again meanwhile', all(b >= a for a, b in zip(seen, seen[1:])) and seen[-1] > 60, seen)
    pg.evaluate("__app.ui.setLowered(false)")
    rest(pg)
    line('and comes back', pg.evaluate('__lux.drop.v') == 0 and light(pg)[700:].max() > 150)


def calm(p):
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=2, has_touch=True, is_mobile=True, reduced_motion='reduce')
    serve(ctx, ROOT)
    pg = ctx.new_page()
    pg.goto(URL)
    ready(pg)
    pg.evaluate("__app.piece.tool = 'shadow'; __app.piece.color = '#4a8cff'; __app.ui.setMode('colours')")
    pg.wait_for_timeout(400)
    ok = pg.evaluate("!__lux.leap && !__lux.raf && [...__lux.beads.values()].every(m => m.out.v === 1) && __lux.lamps.get('tool-shadow').on.v === 1")
    line('with reduced motion asked for, everything is simply there', ok)
    b.close()


def pen_room(pg):
    pg.evaluate("__app.piece.tool = 'glow'; delete __app.piece.tools.glow.tip; __app.piece.tools.glow.size = 0.6; __app.ui.setMode('strings')")
    pg.wait_for_timeout(300)
    same = pg.evaluate("""() => { const c = document.getElementById('swash'), g = c.getContext('2d'), a = g.getImageData(0, 0, c.width, c.height).data; let lit = 0;
      for (let i = 3; i < a.length; i += 4) if (a[i] > 120) lit++; return [lit, c.width, Math.round(c.getBoundingClientRect().width / __app.ui.frame.sw * 1206)]; }""")
    line('the swash is laid by the pen, at its real size on the screen', same[0] > 3000 and abs(same[1] - same[2]) <= 2, same)
    x = pg.locator('[data-hit="string-size"]').bounding_box()
    before = pg.evaluate("document.getElementById('swash').dataset.key")
    pg.mouse.move(x['x'] + 22, x['y'] + x['height'] * .5)
    pg.mouse.down()
    pg.mouse.move(x['x'] + 22, x['y'] + x['height'] * .2, steps=4)
    pg.mouse.up()
    pg.wait_for_timeout(60)
    v = pg.evaluate("[__app.piece.tools.glow.size, document.getElementById('swash').dataset.key, __lux.strings.get('size').hum]")
    line('a string slid: the value, the swash and the hum follow', .7 < v[0] < .9 and v[1] != before and v[2] > 0, [v[0], round(v[2], 1)])
    blank = []
    for tool in ('pencil', 'glow', 'blend', 'mesh', 'shadow', 'eraser'):
        pg.evaluate(f"__app.piece.tool = '{tool}'; __app.ui.setMode('strings')")
        blank.append(pg.evaluate("(() => { const c = document.getElementById('swash'), a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 60) n++; return n; })()"))
    line('every pen shows what it lays', min(blank) > 1500, blank)
    pg.evaluate("__app.piece.color = '#000000'; __app.piece.tool = 'pencil'; __app.ui.setMode('strings')")
    apart = pg.evaluate("(() => { const c = document.getElementById('swash'), a = c.getContext('2d').getImageData(c.width / 2 - 60, 0, 120, c.height).data; let dark = 0, lit = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) a[i + 1] > 60 ? lit++ : dark++; return [dark, lit]; })()")
    line('a black pencil shows on a band of teal', min(apart) > 300, apart)
    pg.evaluate("__app.piece.color = '#d12d69'")
    pg.evaluate("__app.ui.setMode('rest')")


def main():
    with sync_playwright() as p:
        b, ctx, pg, errs = phone(p)
        ready(pg)
        written(ROOT)
        for part, args in ((lamps, (pg,)), (lines_first, (pg,)), (pen_room, (pg,)), (pressed_through, (pg,)), (steps_back, (pg,)), (the_way_in, (ctx, pg)), (odd_ways_in, (ctx, pg)), (without, (pg,)), (lever, (pg,)), (calm, (p,))):
            try:
                part(*args)
            except Exception as e:
                line(f'{part.__name__} ran to its end', False, str(e).splitlines()[0][:200])
        real = [e for e in errs if 'GPU stall' not in e and 'CONTEXT_LOST' not in e and 'Canvas2D' not in e]
        line('no page errors', not real, real[:3] or '')
        b.close()
    n = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(n)
    json.dump({'totals': n, 'lines': R}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chamber_check_results.json'), 'w'), indent=1, ensure_ascii=False)
    sys.exit(1 if n['FAIL'] else 0)


if __name__ == '__main__':
    main()
