"""Sideways and the light pen (α0.4, round 2): the phone held sideways (the piece lies across the screen, its own HUD)
and the glow pen's core colour. Served from this folder like the full check. Stills go to /tmp/land_*.png.
Usage: python3 tools/land_check.py"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from localserve import serve
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'http://app.test/'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', note))
    print(('PASS ' if ok else 'FAIL ') + name + ('  · ' + note if note else ''), flush=True)


HITS_JS = """(() => { const hs = Array.from(document.querySelectorAll('#chrome [data-hit]')).filter(e => e.dataset.hit !== 'brightness')
  .map(e => ({ id: e.dataset.hit, b: e.getBoundingClientRect(), circle: e.tagName === 'circle' })).filter(h => h.b.width > 0);
  const over = []; const out = [];
  /* real shapes, as the full check does: circles by their radius, squares by their sides, a circle against a square by its nearest point */
  const hit = (a, c) => { const ca = [(a.b.left + a.b.right) / 2, (a.b.top + a.b.bottom) / 2], cc = [(c.b.left + c.b.right) / 2, (c.b.top + c.b.bottom) / 2];
    if (a.circle && c.circle) return Math.hypot(ca[0] - cc[0], ca[1] - cc[1]) < a.b.width / 2 + c.b.width / 2 - 1;
    if (a.circle || c.circle) { const C = a.circle ? a : c, S = a.circle ? c : a, cx = (C.b.left + C.b.right) / 2, cy = (C.b.top + C.b.bottom) / 2;
      const nx = Math.max(S.b.left, Math.min(cx, S.b.right)), ny = Math.max(S.b.top, Math.min(cy, S.b.bottom)); return Math.hypot(cx - nx, cy - ny) < C.b.width / 2 - 1; }
    const ox = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), oy = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top); return ox > 1 && oy > 1; };
  hs.forEach((a, i) => { if (a.b.left < -0.5 || a.b.top < -0.5 || a.b.right > innerWidth + 0.5 || a.b.bottom > innerHeight + 0.5) out.push(a.id);
    hs.slice(i + 1).forEach(c => { if (hit(a, c)) over.push(a.id + '/' + c.id); }); });
  return { n: hs.length, over, out }; })()"""


def page(p, w, h):
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, has_touch=True, is_mobile=True)
    serve(ctx, ROOT)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL)
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate('window.__home && __home.dismiss(true)')
    time.sleep(0.2)
    return b, pg, errs


def sideways(p):
    for w, h in ((874, 402), (852, 393), (932, 430)):
        b, pg, errs = page(p, w, h)
        f = pg.evaluate('__app.ui.frame')
        tr = pg.evaluate("getComputedStyle(document.getElementById('art')).transform")
        box = pg.evaluate("(() => { const r = document.getElementById('art').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()")
        wide = box[2] - box[0] > box[3] - box[1]
        line(f'{w}x{h}: the piece lies across the screen', f['turn'] in (90, -90) and wide and box[0] >= -0.5 and box[2] <= w + 0.5, f'{tr} {[round(v) for v in box]}')
        hits = pg.evaluate(HITS_JS)
        line(f'{w}x{h}: every lamp on screen, no two touch areas overlapping', not hits['over'] and not hits['out'], json.dumps(hits)[:200])
        pg.screenshot(path=f'/tmp/land_rest_{w}.png')
        # a line drawn straight across the screen lands in the piece where the finger went (turned back)
        y = (box[1] + box[3]) / 2
        pg.mouse.move(box[0] + 80, y)
        pg.mouse.down()
        for i in range(1, 21):
            pg.mouse.move(box[0] + 80 + i * 12, y)
            time.sleep(0.01)
        pg.mouse.up()
        time.sleep(0.2)
        mid = pg.evaluate(f"""(() => {{ const r = document.getElementById('art').getBoundingClientRect(); return __app.ui.mapTurned({{ clientX: {box[0] + 200}, clientY: {y} }}, r); }})()""")
        pg.evaluate('__app.snapshot()')
        px = pg.evaluate(f'__app.px({mid[0]}, {mid[1]})')
        line(f'{w}x{h}: a line across the screen lands under the finger', max(px[:3]) > 120, f'story {[round(v) for v in mid]} → {px}')
        for m in ('colours', 'strings', 'layers', 'save', 'link', 'guide'):
            pg.evaluate(f"__app.ui.setMode('{m}')")
            time.sleep(0.15)
            if m == 'strings':
                pg.evaluate("__app.piece.tool = 'glow'; __app.ui.setMode('strings')")
                time.sleep(0.1)
            vis = pg.evaluate("""(() => { const bad = [], off = b => b.width && (b.left < -0.5 || b.right > innerWidth + 0.5 || b.top < -0.5 || b.bottom > innerHeight + 0.5);
              document.querySelectorAll('#chrome [data-hit]').forEach(e => { if (off(e.getBoundingClientRect())) bad.push(e.dataset.hit); });
              /* a menu scrolls when it is longer than the screen: the menu itself must sit on the screen */
              const P = document.getElementById('panel'); if (P.childElementCount && off(P.getBoundingClientRect())) bad.push('the menu itself');
              return bad; })()""")
            line(f'{w}x{h}: {m} fits on the screen', not vis, ','.join(vis)[:160])
            pg.screenshot(path=f'/tmp/land_{m}_{w}.png')
        pg.evaluate("__app.ui.setMode('rest')")
        line(f'{w}x{h}: no page errors', not errs, '; '.join(errs)[:200])
        b.close()


def light_pen(p):
    b, pg, errs = page(p, 402, 874)
    pg.evaluate("__app.piece.tool = 'glow'; __app.piece.color = '#9b5cff'; __app.ui.setMode('strings')")
    time.sleep(0.15)
    line('the glow pen\'s strings carry the core', pg.locator('[data-hit="core-colour"]').count() == 1)
    pg.locator('[data-hit="core-colour"]').click()
    time.sleep(0.15)
    line('the core opens the colours for the core', pg.evaluate("__app.ui.mode === 'colours' && __app.ui.coreMode === true"))
    pg.locator('[data-hit="ig-1"]').click()
    time.sleep(0.15)
    core = pg.evaluate('__app.piece.tools.glow.core')
    line('black picked goes to the core, back to the strings', core == '#000000' and pg.evaluate("__app.ui.mode") == 'strings', str(core))
    line('the pen keeps its own colour', pg.evaluate('__app.piece.color') == '#9b5cff')
    pg.evaluate("__app.ui.setMode('rest')")
    f = pg.evaluate('__app.ui.frame')
    k = f['w'] / 1206
    x0, x1, yy = f['x'] + 300 * k, f['x'] + 900 * k, f['y'] + 1000 * k
    pg.evaluate("__app.piece.tools.glow.size = 0.75")
    pg.mouse.move(x0, yy)
    pg.mouse.down()
    for i in range(1, 25):
        pg.mouse.move(x0 + (x1 - x0) * i / 24, yy)
        time.sleep(0.01)
    pg.mouse.up()
    time.sleep(0.2)
    op = pg.evaluate('__app.piece.ops[__app.piece.ops.length - 1]')
    line('the line keeps its core', op.get('core') == '#000000')
    pg.evaluate('__app.snapshot()')
    centre = pg.evaluate('__app.px(600, 1000)')
    rows = [pg.evaluate(f'__app.px(600, {1000 + d})') for d in range(0, 60, 2)]
    edge = max(rows, key=lambda c: c[0] + c[2])
    line('a light pen: a dark core with the pen\'s coloured glow around it', max(centre[:3]) < 40 and edge[2] > 120 and edge[2] > edge[1],
         f'centre {centre} · brightest edge {edge}')
    pg.screenshot(path='/tmp/land_lightpen.png')
    pg.evaluate("__app.ui.setMode('strings')")
    pg.locator('[data-hit="core-colour"]').click()
    time.sleep(0.1)
    pg.locator('[data-hit="ig-0"]').click()
    time.sleep(0.1)
    line('white puts the neon back', 'core' not in pg.evaluate('__app.piece.tools.glow'))
    line('no page errors (the light pen)', not errs, '; '.join(errs)[:200])
    b.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        light_pen(p)
        sideways(p)
    t = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(t)
    json.dump({'lines': R, 'totals': t}, open(os.path.join(ROOT, 'tools/land_check_results.json'), 'w'), indent=1)
