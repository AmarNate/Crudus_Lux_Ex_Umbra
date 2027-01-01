"""Every function, every build (statute Art. 19). Each line is used and its real result proven.
Run:  python3 tools/check.py   (the build is served from this folder; CUL_ROOT=<folder> checks another copy)
Results: PASS / FAIL / NEEDS HIS HANDS, with totals."""
import sys, json, math, re, base64, io
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import phone, ARGS
from playwright.sync_api import sync_playwright
from PIL import Image

R = []
def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', note)); print(('PASS ' if ok else 'FAIL ') + name + ('  · ' + note if note else ''))
def hands(name, why):
    R.append((name, 'NEEDS HIS HANDS', why)); print('HANDS ' + name + '  · ' + why)

class P:
    def __init__(s, pg): s.pg = pg; s.f = pg.evaluate('__app.ui.frame')
    def scr(s, x, y): k = s.f['w'] / 1206; return (s.f['x'] + x * k, s.f['y'] + y * k)
    def stroke(s, pts, steps=8, delay=0):
        pg = s.pg
        pg.mouse.move(*s.scr(*pts[0])); pg.mouse.down()
        for a, b in zip(pts, pts[1:]):
            for i in range(1, steps + 1):
                t = i / steps; pg.mouse.move(*s.scr(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                if delay: pg.wait_for_timeout(delay)
        pg.mouse.up(); pg.wait_for_timeout(60)
    def hit(s, name):
        loc = s.pg.locator(f'[data-hit="{name}"]').first
        b = loc.bounding_box() or (s.pg.wait_for_timeout(80), loc.bounding_box())[1]; return (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    def tap(s, name):
        x, y = s.hit(name); s.pg.mouse.click(x, y); s.pg.wait_for_timeout(80)
    def hold(s, name, ms=520):
        x, y = s.hit(name); s.pg.mouse.move(x, y); s.pg.mouse.down(); s.pg.wait_for_timeout(ms); s.pg.mouse.up(); s.pg.wait_for_timeout(80)
    def snap(s): s.pg.evaluate('__app.snapshot()')
    def px(s, x, y): return s.pg.evaluate(f'__app.px({x},{y})')
    def hash(s): s.snap(); return s.pg.evaluate('__app.hash()')
    def ev(s, js): return s.pg.evaluate(js)
    def tool(s, t): s.tap('tool-' + t)
    def colour(s, hit): s.tap('core'); s.tap(hit)
    def set_string(s, tool, name, v):
        s.hold('tool-' + tool)
        s.ev(f"__app.piece.tools['{tool}']['{name}'] = {v}")
        s.pg.mouse.click(5, 5); s.pg.wait_for_timeout(60)
        s.ev("__app.ui.setMode('rest')")
    def clean(s):
        s.ev("__app.saveNow = async () => {}; __app.scheduleSave = () => {}; clearTimeout(__app.saveT); new Promise(r => { const q = indexedDB.deleteDatabase('crudus-lux'); q.onsuccess = q.onerror = q.onblocked = () => r(1); })")
        s.ev("localStorage.clear()")

# after a reload the home is up again: the lines past the home's own take it away at once
def ready(pg):
    pg.wait_for_selector('body[data-ready]')
    pg.evaluate("window.__home && __home.dismiss(true)")
    pg.wait_for_timeout(30)

def lum(p): return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]

# ---------- touches with a size, as the phone sends them (Chrome turns them into pointer events with a width) ----------
def touch(pg, cdp, kind, pts):
    cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'radiusX': r, 'radiusY': r, 'id': i} for (x, y, r, i) in pts]})

def pen_stroke(pg, cdp, a, pts, r=12, pid=1, hold=None):
    """a line drawn by a contact of radius r (points); hold = another contact kept down the whole time"""
    extra = [hold] if hold else []
    x, y = a.scr(*pts[0]); touch(pg, cdp, 'touchStart', extra + [(x, y, r, pid)])
    for (sx, sy) in pts[1:]:
        x, y = a.scr(sx, sy); touch(pg, cdp, 'touchMove', extra + [(x, y, r, pid)])
    touch(pg, cdp, 'touchEnd', [(x, y, r, pid)]); pg.wait_for_timeout(40)
    if hold: touch(pg, cdp, 'touchEnd', [hold]); pg.wait_for_timeout(40)

def pen_lines(pg, P, ready):
    a = P(pg); cdp = pg.context.new_cdp_session(pg)
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    line('finger mode is where the app starts', pg.evaluate('__app.ui.pen') is False)
    a.tap('pen')
    note = pg.locator('#chrome text', has_text='pen mode').count()
    line('the switch: tap it and pen mode is on, with a short "pen mode" under it', pg.evaluate('__app.ui.pen') is True and note == 1)
    pg.wait_for_timeout(1350)
    line('the word goes again on its own', pg.locator('#chrome text', has_text='pen mode').count() == 0)
    pg.reload(); ready(pg); a = P(pg)
    line('pen mode is remembered on the phone', pg.evaluate('__app.ui.pen') is True)
    # steady 0 in pen mode: the line is exactly where the pen went (same points as finger mode)
    path = [(200 + 40 * i, 500 + (70 if i % 2 else 0) + 3 * i) for i in range(18)]
    a.ev("__app.piece.tool = 'pencil'; __app.piece.tools.pencil.steady = 0")
    pen_stroke(pg, cdp, a, path, r=12)
    pen_pts = a.ev('__app.piece.ops[__app.piece.ops.length - 1].pts')
    a.tap('pen'); pg.wait_for_timeout(30)
    pen_stroke(pg, cdp, a, path, r=12)
    fin_pts = a.ev('__app.piece.ops[__app.piece.ops.length - 1].pts')
    line('pen mode at steady 0 lays exactly the points finger mode lays', pen_pts == fin_pts and len(pen_pts) >= 36, f'{len(pen_pts) // 2} points each')
    a.ev("__app.piece.tools.pencil.steady = 1")
    a.tap('pen'); pg.wait_for_timeout(1350)
    n0 = a.ev('__app.piece.ops.length')
    # a resting hand never draws, and the lamps stay on
    x, y = a.scr(600, 1500); touch(pg, cdp, 'touchStart', [(x, y, 70, 5)]); pg.wait_for_timeout(40)
    drawing = a.ev("document.body.classList.contains('drawing')")
    op = a.ev("getComputedStyle(document.getElementById('chrome')).opacity")
    # (Chrome's touch end lists the contacts that lift: the pen lifts, the hand stays down)
    tx, ty = a.hit('tool-glow'); touch(pg, cdp, 'touchStart', [(x, y, 70, 5), (tx, ty, 10, 6)]); pg.wait_for_timeout(40)
    touch(pg, cdp, 'touchEnd', [(tx, ty, 10, 6)]); pg.wait_for_timeout(40)
    took = a.ev('__app.piece.tool')
    touch(pg, cdp, 'touchEnd', [(x, y, 70, 5)]); pg.wait_for_timeout(60)
    line('pen mode: a palm-size contact never draws and the lamps stay on', a.ev('__app.piece.ops.length') == n0 and not drawing and float(op) > 0.99, f'ops {a.ev("__app.piece.ops.length") - n0}, lamps {op}')
    line('pen mode: with the hand resting, the pen can still tap a tool', took == 'glow', took)
    # the palm lands first, then the tip: the tip draws
    hx, hy = a.scr(900, 1700)
    pen_stroke(pg, cdp, a, [(300, 1300), (400, 1350), (500, 1300), (600, 1360)], r=12, pid=2, hold=(hx, hy, 70, 7))
    line('pen mode: palm first, then the tip: the tip draws', a.ev('__app.piece.ops.length') == n0 + 1)
    # a line begun by a contact that turns into a hand is taken back
    n1 = a.ev('__app.piece.ops.length')
    x, y = a.scr(300, 1600); touch(pg, cdp, 'touchStart', [(x, y, 12, 3)])
    x, y = a.scr(360, 1620); touch(pg, cdp, 'touchMove', [(x, y, 12, 3)])
    x, y = a.scr(380, 1630); touch(pg, cdp, 'touchMove', [(x, y, 70, 3)])
    touch(pg, cdp, 'touchEnd', []); pg.wait_for_timeout(60)
    line('pen mode: a line begun by a hand is taken back', a.ev('__app.piece.ops.length') == n1 and a.ev('__app.live') is None and not a.ev("document.body.classList.contains('drawing')"))
    # (cold review, α0.2) taken back on a hidden layer: the layer stays hidden
    a.ev("__app.toggleVisible(__app.piece.active)")
    x, y = a.scr(300, 1600); touch(pg, cdp, 'touchStart', [(x, y, 12, 3)])
    x, y = a.scr(360, 1620); touch(pg, cdp, 'touchMove', [(x, y, 12, 3)])
    x, y = a.scr(380, 1630); touch(pg, cdp, 'touchMove', [(x, y, 70, 3)])
    touch(pg, cdp, 'touchEnd', [(x, y, 70, 3)]); pg.wait_for_timeout(60)
    line('pen mode: a line taken back on a hidden layer leaves the layer hidden', a.ev('__app.activeLayer().visible') is False and a.ev('__app.piece.ops.length') == n1)
    a.ev("__app.toggleVisible(__app.piece.active)")
    # (cold review, α0.2) a contact that reads as a hand only as it lifts is taken back too
    pg.evaluate("""(() => { const c = document.getElementById('art'), r = c.getBoundingClientRect();
      const at = (t, w, dx) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', width: w, height: w, clientX: r.left + 100 + dx, clientY: r.top + 500 }));
      at('pointerdown', 24, 0); at('pointermove', 24, 20); at('pointerup', 140, 30); })()""")
    pg.wait_for_timeout(60)
    line('pen mode: a contact that reads as a hand only as it lifts lays nothing', a.ev('__app.piece.ops.length') == n1 and a.ev('__app.live') is None)
    # steady joins the strings in pen mode only
    a.hold('tool-glow')
    np_ = pg.locator('[data-hit^="string-"]').count(); hs = pg.locator('[data-hit="string-steady"]').count()
    a.ev("__app.ui.setMode('rest')")
    line('pen mode: every pen carries steady as one more string, starting all the way up', np_ == 5 and hs == 1 and all(a.ev(f"__app.piece.tools.{t}.steady") == 1 for t in ('pencil', 'glow', 'mesh', 'shadow', 'eraser')))
    # steady through the canvas: his own slow diagonal, replayed; at 1 it lands calmer, ends exactly at the tip
    raw = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pen_proof_2026-12-19.json')))['lines'][2]['raw'][2:]
    k = a.ev('1206 / __app.ui.frame.w')
    pts = [(150 + p[0] / 10 * k, 300 + p[1] / 10 * k * 0.9) for p in raw[::3]]
    a.ev("__app.piece.tool = 'pencil'; __app.piece.tools.pencil.steady = 0")
    pen_stroke(pg, cdp, a, pts, r=12); p0 = a.ev('__app.piece.ops[__app.piece.ops.length - 1].pts')
    a.ev("__app.piece.tools.pencil.steady = 1")
    # the test browser sends touches slower than the phone (gaps past the pause time), so the catch-up is held off for this one line
    gap = pg.evaluate("(async () => { const f = (await import('./js/db.js')).FEEL; const g = f.steadyPauseMs; f.steadyPauseMs = 60000; return g; })()")
    pen_stroke(pg, cdp, a, pts, r=12); p1 = a.ev('__app.piece.ops[__app.piece.ops.length - 1].pts')
    pg.evaluate(f"(async () => {{ (await import('./js/db.js')).FEEL.steadyPauseMs = {gap}; }})()")
    w0, w1 = waves(p0), waves(p1)
    line('steady 1: his recorded slow diagonal lands with less than half its waves', w1 < w0 * 0.5, f'waves {w0:.1f} → {w1:.1f} story px (rms)')
    end_ok = abs(p1[-2] - p0[-2]) < 0.15 and abs(p1[-1] - p0[-1]) < 0.15 and abs(p1[0] - p0[0]) < 0.15 and abs(p1[1] - p0[1]) < 0.15
    line('steady: the line starts and ends exactly at the tip', end_ok, f'end {p1[-2:]} vs {p0[-2:]}')
    # (his test, 19 Dec) the line trails the tip by a few mm at most, and lands at the tip the moment the pen pauses
    a.ev("__app.piece.tools.pencil.steady = 1")
    pg.evaluate("(async () => { (await import('./js/db.js')).FEEL.steadyPauseMs = 60000; })()")
    seg = pts[:60]
    x, y = a.scr(*seg[0]); touch(pg, cdp, 'touchStart', [(x, y, 12, 1)])
    for (sx, sy) in seg[1:]:
        x, y = a.scr(sx, sy); touch(pg, cdp, 'touchMove', [(x, y, 12, 1)])
    held = a.ev('__app.live.pts.slice(-2)')
    trail = math.hypot(held[0] - seg[-1][0], held[1] - seg[-1][1]) / k
    pg.evaluate("(async () => { (await import('./js/db.js')).FEEL.steadyPauseMs = 100; __app.ui.waitForPause(); })()")
    pg.wait_for_timeout(250)
    caught = a.ev('__app.live.pts.slice(-2)')
    touch(pg, cdp, 'touchEnd', [(x, y, 12, 1)]); pg.wait_for_timeout(60)
    line('steady 1: while drawing, the line trails the tip by under 4 mm', trail * 3 / 460 * 25.4 < 4, f'{trail * 3 / 460 * 25.4:.1f} mm')
    line('steady: the pen pauses, still down, and the line lands at the tip', abs(caught[0] - seg[-1][0]) < 0.6 and abs(caught[1] - seg[-1][1]) < 0.6, f'{caught} vs tip {[round(seg[-1][0], 1), round(seg[-1][1], 1)]}')
    a.ev("__app.piece.tools.pencil.steady = 0")
    # the gate: corners hold at every steady value (steady itself, run on zigzags with known corners and times)
    g = pg.evaluate("""(async () => {
      const { Steady } = await import('./js/pen.js');
      const SC = 3, out = { sharp: 0, fast60: 0, waved: 0 };
      const zig = (speed, ripple, turn) => { const pts = [[0, 0, 0]]; let t = 0, x = 0, y = 0; const corners = []; const a = turn * Math.PI / 180;
        for (let k = 0; k < 8; k++) { const d = [Math.cos(a / 2), (k % 2 ? -1 : 1) * Math.sin(a / 2)]; const steps = Math.max(2, Math.round(60 / (speed / 205)));
          for (let i = 1; i <= steps; i++) { const f = i / steps, w = ripple * Math.sin((f * 60 + k * 13) / 37 * 2 * Math.PI);
            t += 1000 / 205; pts.push([(x + d[0] * 60 * f - d[1] * w) * SC, (y + d[1] * 60 * f + d[0] * w) * SC, t]); }
          x += d[0] * 60; y += d[1] * 60; corners.push([x * SC, y * SC]); }
        return { pts, corners: corners.slice(0, -1) }; };
      for (const sp of [120, 400, 900, 1500]) for (const rp of [0, 5]) for (const turn of [150, 120, 90, 60]) {
        const z = zig(sp, rp, turn);
        const near = (P, c) => Math.min(...P.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])));
        const base = z.corners.map(c => near(z.pts, c));
        for (const v of [0.25, 0.5, 0.75, 1]) { const f = new Steady(v, SC), o = [];
          for (const p of z.pts) for (const q of f.push(...p)) o.push(q); for (const q of f.flush()) o.push(q);
          z.corners.forEach((c, j) => { const cut = (near(o, c) - base[j]) / SC;
            if (rp) out.waved = Math.max(out.waved, turn >= 90 ? cut : 0); else out.sharp = Math.max(out.sharp, cut); if (sp >= 900) out.fast60 = Math.max(out.fast60, cut); }); } }
      return out; })()""")
    line('steady, at every value: a corner drawn without a wave stays exactly where he put it, blunt ones too', g['sharp'] <= 0.1, f"worst cut {g['sharp']:.2f} pt")
    line('steady, at every value: with a wave over it, a corner of 90° or sharper stays within half a millimetre', g['waved'] <= 3, f"worst cut {g['waved']:.2f} pt")
    line('steady, at every value: a fast zigzag keeps every corner (turns of 60°, within one point)', g['fast60'] <= 1.0, f"worst cut {g['fast60']:.2f} pt")
    # (his test, 19 Dec) the bottom: where the shelf begins is drawn, a picked pen is named, and in pen mode writing over a lamp draws
    # (α0.3) the shelf's edge is the basin's seam, an arc: sampled along its drawn path, it runs at least DB.basinClear above
    # every lamp's touch box beneath it
    seam = pg.evaluate(SEAM_JS)
    line("the basin's seam runs above every lamp's touch reach, at that lamp", seam is not None and seam >= 5.5, f'closest {seam:.1f} pt' if seam is not None else 'no seam')
    a.ev("__app.piece.tool = 'pencil'")
    tx, ty = a.hit('tool-eraser'); touch(pg, cdp, 'touchStart', [(tx, ty, 12, 8)]); pg.wait_for_timeout(40); touch(pg, cdp, 'touchEnd', [(tx, ty, 12, 8)]); pg.wait_for_timeout(80)
    named = pg.locator('#chrome text', has_text='eraser').count()
    line('a tap on a lamp picks that pen and names it above the Core', a.ev('__app.piece.tool') == 'eraser' and named == 1)
    pg.wait_for_timeout(1350)
    line('the name goes again on its own', pg.locator('#chrome text', has_text='eraser').count() == 0)
    a.ev("__app.piece.tool = 'pencil'; __app.ui.render()")
    n2 = a.ev('__app.piece.ops.length')
    tx, ty = a.hit('tool-shadow'); touch(pg, cdp, 'touchStart', [(tx, ty, 12, 9)])
    for i in range(1, 9): touch(pg, cdp, 'touchMove', [(tx - 6 * i, ty - 3 * i, 12, 9)]); pg.wait_for_timeout(10)
    touch(pg, cdp, 'touchEnd', [(tx - 48, ty - 24, 12, 9)]); pg.wait_for_timeout(80)
    line('pen mode: a line that starts on a lamp and slides is a line, the pen stays the same', a.ev('__app.piece.ops.length') == n2 + 1 and a.ev('__app.piece.tool') == 'pencil', f"tool {a.ev('__app.piece.tool')}, lines +{a.ev('__app.piece.ops.length') - n2}")
    a.tap('pen'); pg.wait_for_timeout(1350)
    line('the switch: tap it again and finger mode is back', pg.evaluate('__app.ui.pen') is False)
    a.hold('tool-glow'); nf = pg.locator('[data-hit^="string-"]').count(); a.ev("__app.ui.setMode('rest')")
    line('finger mode: the glow pen carries its four strings, no steady', nf == 4)
    hands('pen mode on his phone: the palm, the waves at each steady value, the lag with the pen', 'only his pen in his hand can tell')

def waves(p):
    """how far a line wanders off its own slow path, in story px (rms): the slow path is a 120 px running mean"""
    import numpy as np
    xy = np.array(p, float).reshape(-1, 2)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
    g = np.arange(0, s[-1], 1.0); x = np.interp(g, s, xy[:, 0]); y = np.interp(g, s, xy[:, 1])
    k = 120; ker = np.ones(k) / k
    mx = np.convolve(x, ker, 'same'); my = np.convolve(y, ker, 'same')
    dx = np.gradient(mx); dy = np.gradient(my); L = np.hypot(dx, dy) + 1e-9
    off = ((x - mx) * (-dy) + (y - my) * dx) / L
    return float(np.sqrt(np.mean(off[k:-k] ** 2)))

def key_lines(pg, P, ready):
    a = P(pg)
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.ev("__app.piece.tool = 'glow'; __app.piece.color = '#d12d69'")
    a.stroke([(300, 900), (900, 1100)], steps=20)
    a.tap('save')
    opts = [pg.locator(f'[data-hit="save-{o}"]').count() for o in ('as-drawn', 'see-through', 'on-black', 'key-colour')]
    line('save: background offers as drawn, see-through, on black and key colour', all(o == 1 for o in opts))
    pg.locator('[data-hit="save-key-colour"]').click(); pg.wait_for_timeout(120)
    ks = [pg.locator(f'[data-hit="key-{k}"]').count() for k in ('green', 'blue', 'magenta')]
    sugg = pg.locator('#panel .hint').inner_text() if pg.locator('#panel .hint').count() else ''
    line('key colour: green, blue and magenta, the one furthest from the piece suggested', all(k == 1 for k in ks) and sugg.startswith('green'), sugg)
    pg.locator('[data-hit="key-blue"]').click(); pg.wait_for_timeout(120)
    line('key colour: he can pick another', a.ev('__app.ui.keyId()') == 'blue')
    pg.locator('[data-hit="key-green"]').click(); pg.wait_for_timeout(120)
    a.ev("__app.ui.setMode('rest')")
    # (cold review, α0.2) his pick holds only for that save: the next save suggests afresh
    pg.locator('[data-hit="save"]').click(); pg.wait_for_timeout(80)
    pg.locator('[data-hit="key-blue"]').count() or pg.locator('[data-hit="save-key-colour"]').click()
    pg.locator('[data-hit="key-blue"]').click(); pg.wait_for_timeout(80)
    pg.locator('[data-hit="save"]').click(); pg.wait_for_timeout(80)
    pg.locator('[data-hit="save"]').click(); pg.wait_for_timeout(80)
    fresh = a.ev('__app.ui.keyId()')
    a.ev("__app.ui.setMode('rest')")
    line('key colour: a pick holds for that save only; the next save suggests afresh', fresh == 'green', fresh)
    import numpy as np
    def grab(bg, key=None):
        url = pg.evaluate(f"__app.picture('whole piece', '{bg}', {json.dumps(key)}).toDataURL('image/png')")
        return np.array(Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')).astype(float)
    k = grab('key colour', 'green'); st = grab('see-through'); blk = grab('on black')
    corner_ok = k[5, 5, :3].tolist() == [0, 255, 0] and k[5, 5, 3] == 255
    line('key colour: the background is the key itself, flat', corner_ok, str(k[5, 5].tolist()))
    lit = st[:, :, 3] >= 0.02 * 255
    diff = np.abs(k[:, :, :3] - blk[:, :, :3]).max(axis=2)[lit]
    line("key colour: wherever the light reaches, the picture is exactly the piece on black (the glow's falloff whole)", float(diff.max()) <= 2, f'{int(lit.sum())} lit pixels, worst {diff.max():.0f} of 255')
    # the keyer: ffmpeg's chroma key with its spill removal, at full colour detail and at video's halved colour detail (4:2:0)
    tmp = '/tmp/cul_key'; os.makedirs(tmp, exist_ok=True)
    Image.fromarray(k.astype('uint8')).save(f'{tmp}/key.png')
    import subprocess
    from PIL import ImageFilter
    a_ = st[:, :, 3:4] / 255
    ref = np.where(a_ >= 0.02, blk[:, :, :3], 128.0)          # what a perfect cut-out shows: the piece on black, grey where it was bare
    ring = (a_[:, :, 0] < 0.6) & (np.array(Image.fromarray(((a_[:, :, 0] > 0.005) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9))) > 0)
    gx = lambda m: m[:, :, 1] - np.maximum(m[:, :, 0], m[:, :, 2])     # how much greener than its other channels a pixel is
    for fmt, label in (('yuva444p', 'full colour detail'), ('yuva420p', "video's halved colour detail")):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/key.png', '-f', 'lavfi', '-i', 'color=c=0x808080:s=1206x2144',
                        '-filter_complex', f'[0]format={fmt},chromakey=0x00FF00:0.12:0.18,despill=type=green:mix=0.5:expand=0,format=rgba[k];[1][k]overlay=format=auto,format=rgb24',
                        '-frames:v', '1', f'{tmp}/keyed.png'], check=True)
        keyed = np.array(Image.open(f'{tmp}/keyed.png').convert('RGB')).astype(float)
        tinted = int((gx(keyed)[ring] - gx(ref)[ring] > 16).sum())
        line(f'key colour: cut out with a standard key ({label}), no green haze round the glow', tinted == 0, f'{int(ring.sum())} pixels round the glow, {tinted} tinted green')

# every touch target in the chrome by its real shape (a circle or a square), and every pair that overlaps (α0.3, after the
# cold review: the old test treated every box as a circle and missed a rim square reaching into a pen's circle)
OVERLAP_JS = """(() => {
  const shapes = Array.from(document.querySelectorAll('#chrome [data-hit]')).filter(e => e.dataset.hit !== 'brightness').map(e => {
    const b = e.getBoundingClientRect();
    return { n: e.dataset.hit, c: e.tagName === 'circle', x: b.left + b.width / 2, y: b.top + b.height / 2, hw: b.width / 2, hh: b.height / 2 }; });
  const hit = (p, q) => {
    if (p.c && q.c) return Math.hypot(p.x - q.x, p.y - q.y) < p.hw + q.hw - 0.5;
    if (!p.c && !q.c) return Math.abs(p.x - q.x) < p.hw + q.hw - 0.5 && Math.abs(p.y - q.y) < p.hh + q.hh - 0.5;
    const c = p.c ? p : q, r = p.c ? q : p;
    return Math.hypot(Math.max(0, Math.abs(c.x - r.x) - r.hw), Math.max(0, Math.abs(c.y - r.y) - r.hh)) < c.hw - 0.5; };
  const out = [];
  shapes.forEach((p, i) => shapes.slice(i + 1).forEach(q => { if (hit(p, q)) out.push(p.n + '/' + q.n); }));
  return out; })()"""

WHITE_JS = """(() => { const out = [];
  const isWhite = c => { const m = (c || '').match(/rgba?\\(([^)]+)\\)/g) || []; return m.some(x => { const v = x.match(/[\\d.]+/g).map(Number);
    return v.length >= 3 && Math.min(v[0], v[1], v[2]) > 242 && (v.length < 4 || v[3] > 0.05); }); };
  document.querySelectorAll('#panel, #panel *, #tour, #tour *').forEach(e => { const cs = getComputedStyle(e);
    for (const k of ['color', 'backgroundColor', 'borderTopColor', 'boxShadow', 'backgroundImage']) if (isWhite(cs[k])) out.push(e.className + ' ' + k); });
  return out; })()"""

# the drawn seam itself, sampled along its path, against every lamp's touch box under it
SEAM_JS = """(() => {
  const e = document.querySelector('#chrome [data-edge]'); if (!e) return null;
  const L = e.getTotalLength(), pts = []; for (let i = 0; i <= 400; i++) pts.push(e.getPointAtLength(L * i / 400));
  const hits = Array.from(document.querySelectorAll('#chrome [data-hit^="tool-"], #chrome [data-hit="core"], #chrome [data-rim] [data-hit]'));
  let worst = 1e9;
  for (const h of hits) { const b = h.getBoundingClientRect();
    for (const p of pts) if (p.x >= b.left && p.x <= b.right) worst = Math.min(worst, b.top - p.y); }
  return worst; })()"""


# the basin at other phone widths: Display Zoom (375), the plain 16 (390), the Pro Max (440)
def width_lines(pg, P):
    a = P(pg); a.ev("__app.ui.setMode('rest')")
    notes, ok = [], True
    for w, h in ((375, 812), (390, 844), (440, 956), (402, 874)):
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(150)
        a.ev("__app.ui.layout(); __app.ui.render()")
        over = pg.evaluate(OVERLAP_JS); seam = pg.evaluate(SEAM_JS)
        off = pg.evaluate("Array.from(document.querySelectorAll('#chrome [data-hit]')).map(e => e.getBoundingClientRect()).filter(b => b.left < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5).length")
        if over or seam is None or seam < 5.5 or off: ok = False
        notes.append(f'{w}: overlaps {len(over)}, seam {seam:.1f}, off-screen {off}')
    line('the basin holds at 375, 390, 440 and 402 wide: no touch areas overlap, the seam clears them, nothing off screen', ok, '; '.join(notes))


# ---------- the lower screen (α0.3): the basin, its rim, the top row ----------
def rim_lines(pg, P):
    a = P(pg); a.ev("__app.ui.setMode('rest')")
    top = pg.evaluate("Array.from(document.querySelectorAll('#chrome > [data-hit]')).filter(e => e.getBoundingClientRect().top < 120).map(e => e.dataset.hit).sort().join(' ')")
    line('the top row keeps only what is rare: the guide, the photo, the moon, the link, save (α0.4, α1.1)', top == 'guide link photo save tone', top)
    rim = pg.evaluate("""(() => { const ui = __app.ui; return ui.rim.map(t => { const h = document.querySelector('[data-rim] [data-hit="' + t.id + '"]'); const b = h.getBoundingClientRect();
      return [t.id, b.left + b.width / 2 < ui.vw / 2 ? 'left' : 'right', ui.vb - (b.top + b.height / 2)]; }); })()""")
    want = {'undo': 'left', 'redo': 'left', 'layers': 'right', 'pen': 'right'}
    line('undo and redo climb the left wall, layers and the switch the right', all(want[r[0]] == r[1] and r[2] < 110 for r in rim), str(rim))
    lit = pg.evaluate("['undo', 'redo', 'layers', 'pen'].filter(id => __lux.lamps.has(id) && __lux.lamps.get(id).alpha.to > 0)")
    line('the rim lamps are given to the light (undo, redo, three sheets, the switch; how they look: chamber_check)', len(lit) == 4, str(lit))
    for m in ('strings', 'colours'):
        if m == 'strings': a.ev("__app.piece.tool = 'glow'")
        a.ev(f"__app.ui.setMode('{m}')")
        st = pg.evaluate("[document.querySelector('[data-rim]').getAttribute('opacity'), document.querySelectorAll('[data-rim] [data-hit]').length]")
        line(f'the rim goes out while the {m} are open (nothing under them can be pressed)', st[0] == '0' and st[1] == 0, str(st))
    a.ev("__app.ui.setMode('rest')"); a.tap('layers')
    gap = pg.evaluate("(() => { const ui = __app.ui, p = document.getElementById('panel').getBoundingClientRect(); return [p.bottom, ui.basinY(p.right), ui.basinY(p.left), p.top]; })()")
    line('the layers rise from their lamp and stop above the seam', gap[0] <= min(gap[1], gap[2]) and gap[3] >= 60, f'bottom {gap[0]:.0f}, seam {min(gap[1], gap[2]):.0f}')
    whites = []
    for setup in ("__app.ui.setMode('layers')", "__app.ui.setMode('save')", "__app.ui.page = null; __app.ui.guide.opened = 'layers'; __app.ui.setMode('guide')",
                  "__app.ui.guide.start(ROOMS_LAYERS(), 1, false)"):
        a.ev("window.ROOMS_LAYERS = () => __app.ui.guide.constructor.rooms.find(r => r.id === 'layers')")
        a.ev(setup); pg.wait_for_timeout(120)
        whites += pg.evaluate(WHITE_JS)
        a.ev("__app.ui.guide.tour && __app.ui.guide.end(false); __app.ui.setMode('rest')")
    line('no white in the menus, the guide or the tour (words, faces, edges)', not whites, ', '.join(whites[:4]))


# ---------- REAL LUX (α0.3, DESIGN.md rule 15): obsidian and one light ----------
def zoom_lines(pg, P, ready):
    """α0.4.2, his asks of 21 Dec: zoom in on the drawing ("in order to get the character right"), a lever to pull down
    the lower UI, a brush to blend two colours into a gradient. His picks: two-finger pinch, the same size on screen,
    a small handle, the PC keeps the whole piece."""
    pg.reload(); ready(pg); a = P(pg); a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.ev("__app.saveNow = async () => {}; __app.scheduleSave = () => {}")
    cdp = pg.context.new_cdp_session(pg)
    T = lambda kind, pts: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i, 'radiusX': 4, 'radiusY': 4} for i, (x, y) in pts]})
    def one(x0, y0, x1, y1, n=16):
        T('touchStart', [(0, (x0, y0))])
        for i in range(1, n + 1): T('touchMove', [(0, (x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n))]); pg.wait_for_timeout(10)
        T('touchEnd', []); pg.wait_for_timeout(120)
    f = a.f; cx, cy = f['x'] + f['w'] / 2, f['y'] + f['h'] * 0.45
    n0 = a.ev('__app.piece.ops.length')
    T('touchStart', [(0, (cx - 20, cy))])          # no wait between: on a slow machine the second one came after the grace (220 ms)
    T('touchStart', [(0, (cx - 20, cy)), (1, (cx + 20, cy))]); pg.wait_for_timeout(30)
    for i in range(1, 11): T('touchMove', [(0, (cx - 20 - i * 8, cy)), (1, (cx + 20 + i * 8, cy))]); pg.wait_for_timeout(16)
    T('touchEnd', [(0, (cx - 100, cy))]); pg.wait_for_timeout(30); T('touchEnd', []); pg.wait_for_timeout(250)
    v = a.ev('__app.ui.view')
    line('zoom: a two-finger pinch zooms in, no line left behind', 4 < v['z'] <= 6.01 and a.ev('__app.piece.ops.length') == n0, str(v))
    k = 1206 / f['w']; base = ((cx - f['x']) * k, (cy - f['y']) * k)
    line('zoom: the piece point under the fingers stays under them', abs(v['x'] + base[0] / v['z'] - base[0]) < 4 and abs(v['y'] + base[1] / v['z'] - base[1]) < 4)
    one(cx - 40, cy + 40, cx + 40, cy + 40)
    op = a.ev('__app.piece.ops[__app.piece.ops.length - 1]')
    line('zoom: a line lands where the finger is in the piece, finer by the zoom (same size on screen)',
         abs(op['pts'][0] - (v['x'] + (cx - 40 - f['x']) * k / v['z'])) < 3 and abs(op.get('scale', 1) - 1 / v['z']) < 0.002, f"scale {op.get('scale')}")
    line('zoom: the zoom word says how far in', '×' in (pg.locator('[data-hit="zoom-out"] text').text_content() or ''))
    a.tap('zoom-out'); pg.wait_for_timeout(120)
    line('zoom: a tap on the zoom word brings the whole piece back', a.ev('__app.ui.view.z') == 1 and pg.locator('[data-hit="zoom-out"]').count() == 0)
    # the lever
    lb = pg.locator('[data-hit="lever"] rect').last.bounding_box(); core = pg.locator('[data-hit="core"]').bounding_box()
    line('the lever: on the crest, clear of the Core', lb['y'] + lb['height'] <= core['y'] + 0.5)
    nL = a.ev('__app.piece.ops.length')
    pg.mouse.move(lb['x'] + 8, lb['y'] + 8); pg.mouse.down(); pg.mouse.move(lb['x'] + 160, lb['y'] - 20, steps=8); pg.mouse.up(); pg.wait_for_timeout(120)
    line('the lever: a line that starts on its touch box still draws', a.ev('__app.piece.ops.length') == nL + 1 and a.ev('__app.ui.lowered') is False)
    pg.mouse.move(lb['x'] + lb['width'] / 2, lb['y'] + lb['height'] / 2); pg.mouse.down()
    pg.mouse.move(lb['x'] + lb['width'] / 2, lb['y'] + lb['height'] / 2 + 40, steps=5); pg.mouse.up(); pg.wait_for_timeout(450)
    line('the lever: pulled down, the basin slides away', a.ev('__app.ui.lowered') is True and pg.locator('[data-hit="core"]').count() == 0)
    lb = pg.locator('[data-hit="lever"] rect').last.bounding_box()
    line('the lever: the handle waits at the bottom edge', lb['y'] + lb['height'] > a.ev('__app.ui.vb') - 4)
    pg.mouse.click(lb['x'] + lb['width'] / 2, lb['y'] + lb['height'] / 2); pg.wait_for_timeout(450)
    line('the lever: a tap on the handle brings the basin back', a.ev('__app.ui.lowered') is False and pg.locator('[data-hit="core"]').count() == 1)
    # the blend brush: his two circles, the edge melted
    a.ev("""(() => { const A = __app;
      const disc = (cx, cy, R, col) => { A.piece.color = col; A.piece.tool = 'pencil'; const s = A.settings('pencil'); s.size = 0.8; s.softness = 0;
        let t = performance.now(); A.startStroke(cx + R, cy, t);
        for (let i = 1; i <= 420; i++) { const q = i / 420, rr = R * (1 - q), g = q * Math.PI * 18; A.addPoint(cx + rr * Math.cos(g), cy + rr * Math.sin(g), t += 6); }
        A.endStroke(true); };
      disc(600, 900, 330, '#4a8cff'); disc(600, 900, 170, '#d12d69'); })()""")
    pick = lambda x, y: a.ev(f"(__app.r.compose(__app.piece.layers, __app.bgColor()), __app.r.pick({x}, {y}))")
    jump = lambda e: max(abs(e[i + 1][c] - e[i][c]) for i in range(len(e) - 1) for c in range(3))
    before = jump([pick(600 + d, 960) for d in range(120, 260, 4)])
    a.ev("""(() => { const A = __app; A.piece.tool = 'blend'; A.settings('blend').size = 0.82; let t = performance.now(); A.startStroke(770, 900, t);
      for (let i = 1; i <= 160; i++) { const g = i / 160 * Math.PI * 2; A.addPoint(600 + 170 * Math.cos(g), 900 + 170 * Math.sin(g), t += 8); } A.endStroke(true); })()""")
    after = jump([pick(600 + d, 960) for d in range(120, 260, 4)])
    line('the blend brush: the hard edge between two colours melts into a gradient', after < before * 0.5, f'biggest step across the edge {before} -> {after}')
    m1 = a.ev("__app.r.compose(__app.piece.layers, __app.bgColor()), __app.r.pick(780, 900).join()")
    a.ev("__app.undo(); __app.redo()")
    line('the blend brush: undo and redo give the very same melt', a.ev("__app.r.compose(__app.piece.layers, __app.bgColor()), __app.r.pick(780, 900).join()") == m1)
    a.ev("__app.ui.setMode('rest')")

def hand_lines(pg, P, ready):
    """α0.4.3, his test of 21 Dec ("half the time it doesn't register the pen"; "lag, about 4 fps"): the hand that holds
    the pen rests on the glass. Each line replays one way a hand lands, in pen mode, with pointer events of the sizes his
    phone reports (pen 24, fingertip or hand edge 36, palm past 108), and counts the lines laid."""
    pg.reload(); ready(pg); a = P(pg); a.clean(); pg.reload(); ready(pg)
    pg.evaluate("__app.saveNow = async () => {}; __app.scheduleSave = () => {}; __app.ui.pen = true")
    pg.evaluate("""window.HP = (t, id, x, y, w) => { const c = document.getElementById('art');
      c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 1, width: w, height: w, clientX: x, clientY: y }));
      if (t === 'pointerup' || t === 'pointercancel') window.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch' })); };
      window.Hs = ms => new Promise(r => setTimeout(r, ms));""")
    run = lambda js: pg.evaluate("(async () => { const f = __app.ui.frame, A = __app, n0 = A.piece.ops.length; " + js + " })()")
    pen5 = """for (let k = 0; k < 5; k++) { const x0 = f.x + 60, y0 = f.y + 120 + k * 60;
        HP('pointerdown', 1, x0, y0, 24); await Hs(16);
        for (let i = 1; i <= 20; i++) { HP('pointermove', 1, x0 + i * 8, y0 + (i % 5), 24); MOVE; await Hs(16); }
        HP('pointerup', 1, x0 + 160, y0, 24); await Hs(80); }"""
    r = run("""const px = f.x + f.w * 0.85, py = f.y + f.h * 0.45;
      HP('pointerdown', 7, px, py, 24); await Hs(20);
      for (const w of [40, 70, 110, 130]) { HP('pointermove', 7, px, py, w); await Hs(16); }
      """ + pen5.replace('MOVE', "if (i % 4 == 0) HP('pointermove', 7, px + (i % 2), py, 130)") + """
      HP('pointerup', 7, px, py, 130); await Hs(50); return [A.piece.ops.length - n0, A.ui.view.z];""")
    line('pen mode: a hand that lands small and spreads into a resting palm never stops the pen (5 of 5 lines)', r == [5, 1], f'{r[0]} of 5, zoom {r[1]}')
    r = run("""const px = f.x + f.w * 0.85, py = f.y + f.h * 0.6;
      """ + pen5.replace('MOVE', "if (k == 0 && i == 10) HP('pointerdown', 7, px, py, 36)") + """
      HP('pointerup', 7, px, py, 36); await Hs(50); return [A.piece.ops.length - n0, A.ui.view.z];""")
    line('pen mode: a hand that lands mid-line never turns the next lines into a pinch (5 of 5 lines)', r == [5, 1], f'{r[0]} of 5, zoom {r[1]}')
    r = run("""const px = f.x + f.w * 0.85, py = f.y + f.h * 0.6;
      HP('pointerdown', 7, px, py, 36); await Hs(320);
      """ + pen5.replace('MOVE', "if (i % 4 == 0) HP('pointermove', 7, px + (i % 3), py, 36)") + """
      HP('pointerup', 7, px, py, 36); await Hs(50);
      const ops = A.piece.ops.slice(n0); return [ops.length, ops.filter(o => Math.abs(o.pts[0] - (px - f.x) * 1206 / f.w) < 40).length];""")
    line('pen mode: a hand edge resting before the pen gives way to it, and leaves no dot (5 of 5 lines, 0 from the hand)', r == [5, 0], f'{r[0]} of 5, {r[1]} from the hand')
    r = run("""const x0 = f.x + 60, y0 = f.y + 200, px = f.x + f.w * 0.85, py = f.y + f.h * 0.6;
      HP('pointerdown', 1, x0, y0, 24); await Hs(400); HP('pointerdown', 7, px, py, 36); await Hs(30);
      for (let i = 1; i <= 20; i++) { HP('pointermove', 1, x0 + i * 8, y0, 24); await Hs(16); }
      HP('pointerup', 1, x0 + 160, y0, 24); await Hs(60); HP('pointerup', 7, px, py, 36); await Hs(80);
      const ops = A.piece.ops.slice(n0); return ops.length === 1 ? [1, Math.round(ops[0].pts[0] - (x0 - f.x) * 1206 / f.w), ops[0].pts.length / 2] : [ops.length, 0, 0];""")
    line('pen mode: the pen that pauses as the hand lands keeps its line, from where it landed', r[0] == 1 and abs(r[1]) < 2 and r[2] >= 18, f'{r[0]} line, starts {r[1]} px off, {r[2]} points')
    r = run("""const x0 = f.x + 60, y0 = f.y + 200, px = f.x + f.w * 0.85, py = f.y + f.h * 0.6;
      HP('pointerdown', 7, px, py, 36); await Hs(320);
      HP('pointerdown', 1, x0, y0, 24); for (let i = 1; i <= 15; i++) { HP('pointermove', 1, x0 + i * 8, y0, 24); await Hs(16); }
      HP('pointerup', 1, x0 + 120, y0, 24); await Hs(60);
      for (let i = 1; i <= 15; i++) { HP('pointermove', 7, px - i * 3, py + i, i > 10 ? 130 : 36); await Hs(16); }
      HP('pointerup', 7, px - 45, py + 15, 130); await Hs(80);
      return [A.piece.ops.length - n0, A.live ? 1 : 0];""")
    line('pen mode: a resting hand that shifts or spreads between lines never draws (cold review)', r == [1, 0], f'{r[0]} lines (1 is the pen), live {r[1]}')
    r = run("""HP('pointerdown', 1, f.x + 200, f.y + 300, 24); await Hs(120); HP('pointerup', 1, f.x + 200, f.y + 300, 24); await Hs(80);
      return A.piece.ops.length - n0;""")
    line('pen mode: a pen tap still leaves its dot', r == 1, f'{r} laid')
    r = run("""const cx = f.x + f.w / 2, cy = f.y + f.h * 0.45;
      HP('pointerdown', 1, cx - 20, cy, 24); HP('pointerdown', 2, cx + 20, cy, 24);
      for (let i = 1; i <= 10; i++) { HP('pointermove', 1, cx - 20 - i * 8, cy, 24); HP('pointermove', 2, cx + 20 + i * 8, cy, 24); await Hs(16); }
      HP('pointerup', 1, cx - 100, cy, 24); await Hs(30); HP('pointerup', 2, cx + 100, cy, 24); await Hs(200);
      const z = A.ui.view.z; A.ui.setView(1, 0, 0); return [A.piece.ops.length - n0, +z.toFixed(2)];""")
    line('pen mode: two fingers landing together still pinch, and leave no line', r[0] == 0 and r[1] > 4, f'{r[0]} lines, zoom {r[1]}')
    pg.evaluate("__app.ui.pen = false")
    # the readout: frames a second while drawing, never the pauses between lines
    # an independent clock: every frame the browser paints while a line is down, timed from outside the app
    r = run("""const gaps = []; let last = 0, on = true;
      const tick = t => { if (A.live && last) gaps.push(t - last); last = A.live ? t : 0; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      for (let k = 0; k < 10; k++) { const x0 = f.x + 60 + (k % 3) * 80, y0 = f.y + 150 + k * 30;
        HP('pointerdown', 1, x0, y0, 24); await Hs(16);
        for (let i = 1; i <= 8; i++) { HP('pointermove', 1, x0 + i * 10, y0 + (i % 3) * 4, 24); await Hs(16); }
        HP('pointerup', 1, x0 + 80, y0, 24); await Hs(250 + (k % 3) * 200); }
      on = false; const g = gaps.filter(v => v < 250).slice(-30);
      return [A.stats.fps, Math.round(1000 * g.length / g.reduce((a, b) => a + b, 0))];""")
    line('the readout: frames a second is the rate while drawing (an outside clock agrees), not the pauses between quick lines',
         abs(r[0] - r[1]) <= max(3, 0.15 * r[1]), f'readout {r[0]}, outside clock {r[1]} a second while drawing')

def lux_lines(pg, P, ready):
    a = P(pg); a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.ev("__app.piece.color = '#d12d69'; __app.ui.setMode('rest')"); pg.wait_for_timeout(120)
    f = a.ev('__app.ui.frame'); top = a.ev('__app.ui.edgeY()'); vw = a.ev('innerWidth'); vh = a.ev('innerHeight')
    img = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); k = img.width / vw
    worst = 0
    for yy in range(int(f['y'] + 3), int(top - 6), 6):
        for xx in range(30, int(vw - 4), 6):
            worst = max(worst, max(img.getpixel((int(xx * k), int(yy * k)))))
    line('behind the drawing it stays pure black (nothing drawn: the story frame above the seam)', worst <= 2, f'brightest {worst}')
    def floor(): im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); return im.getpixel((int(vw / 2 * k), int((vh - 4) * k)))
    def ceil(): im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); return im.getpixel((int(vw / 2 * k), int(3 * k)))
    pink = floor()
    a.ev("__app.piece.color = '#63b8be'; __app.ui.render()"); pg.wait_for_timeout(80); teal = floor()
    line('the floor carries the pen\'s colour at its lowest, and relights when it changes', pink[0] > pink[2] > pink[1] and teal[2] > teal[0] and teal[1] > teal[0] and max(pink) < 90, f'{pink} → {teal}')
    c = ceil()
    line('the ceiling falls away in the deep teal', c[1] >= c[0] and c[2] >= c[0] and 0 < max(c) < 40, str(c))
    # the lamps' own light, their fallback and the strings' room are in tools/chamber_check.py (α0.6)
    a.ev("__app.piece.tool = 'glow'; __app.ui.setMode('strings')")
    free = a.ev("[document.querySelectorAll('#chrome rect[filter=\"url(#grain)\"]').length, document.querySelectorAll('[data-hit^=\"string-\"]').length, __app.ui.scene.strings.list.length]")
    line('the strings and the tips stand free, in no box (α0.6), and the light carries every string', free == [0, 4, 4], str(free))
    a.ev("__app.ui.setMode('rest')")
    a.tap('layers')
    css = a.ev("(() => { const m = document.querySelector('#panel .mem'), cs = getComputedStyle(m), b = getComputedStyle(m, '::before'); return [cs.backgroundImage.includes('svg'), cs.boxShadow.includes('22px'), b.backgroundImage.includes('gradient')]; })()")
    line('the menus are smoked: grain, a real shadow, an edge lit from the pen into the teal', all(css), str(css))
    a.tap('layers')
    a.ev("__app.piece.color = '#d12d69'; __app.ui.render()")


# ---------- the guide (α0.3): a card per room, steps that light their control, the tour ----------
def guide_lines(pg, P, ready):
    a = P(pg)
    rooms = pg.locator('[data-hit^="room-"]').count()
    line('the book shows a card per room (8, with the link since α0.4 and the photo since α1.1) and no text pages', rooms == 8 and pg.locator('#panel .page').count() == 0)
    pg.locator('[data-hit="room-chamber"]').click(); pg.wait_for_timeout(80)
    lede = pg.locator('#panel .room.open .lede').inner_text(); steps = pg.locator('#panel .room.open .steps button').count()
    line('a room opens to one line and its numbered steps (the chamber: 10 since α0.4.2)', len(lede) < 110 and steps == 10, f'{len(lede)} chars, {steps} steps')
    long = pg.evaluate("Array.from(document.querySelectorAll('#panel .room.open .steps button span')).map(e => e.textContent).filter(t => t.split(' ').length > 4)")
    line('every step title is short', not long, ', '.join(long))
    a.ev("__app.piece.tool = 'pencil'"); tool_before = 'pencil'
    rooms_ok, notes = True, []
    for rid in ('chamber', 'strings', 'colours', 'layers', 'save', 'link', 'pen'):
        a.ev("__app.ui.guide.opened = null; __app.ui.page = null; __app.ui.setMode('guide')")
        pg.locator(f'[data-hit="room-{rid}"]').click(); pg.wait_for_timeout(60)
        pg.locator(f'[data-hit="tour-{rid}"]').click(); pg.wait_for_timeout(120)
        n_steps = a.ev(f"__app.ui.guide.tour.R.steps.length"); seen = 0
        for i in range(n_steps + 2):
            if not pg.locator('#tour').count(): break
            r = pg.evaluate("""(() => { const s = document.querySelector('.tour-spot').getBoundingClientRect(), c = document.querySelector('.tour-card').getBoundingClientRect();
              const T = __app.ui.guide.tour, t = document.querySelector(T.R.steps[T.i].sel); const b = t ? t.getBoundingClientRect() : null;
              const inV = x => x.left >= -1 && x.right <= innerWidth + 1 && x.top >= -1 && x.bottom <= innerHeight + 1;
              const words = document.querySelector('.tc-text').textContent;
              return { on: !!b && b.width > 0 && Math.abs(s.left + s.width / 2 - (b.left + b.width / 2)) < 2, card: inV(c),
                cover: !!b && !(c.bottom <= b.top || c.top >= b.bottom || c.right <= b.left || c.left >= b.right), words: words.split(/(?<=[.:]) /).length, i: T.i }; })()""")
            seen += 1
            if not (r['on'] and r['card'] and not r['cover']): rooms_ok = False; notes.append(f"{rid} {r['i']}: {r}")
            pg.locator('[data-hit="tour-next"]').click(); pg.wait_for_timeout(330)
        if pg.locator('#tour').count(): rooms_ok = False; notes.append(f'{rid}: tour never ended')
        if seen != n_steps: rooms_ok = False; notes.append(f'{rid}: lit {seen} of {n_steps}')
    line('every room\'s tour lights each real control, its card on screen and off the control', rooms_ok, '; '.join(notes)[:300])
    line('the tours give back the pen in hand', a.ev('__app.piece.tool') == tool_before, f"{tool_before} → {a.ev('__app.piece.tool')}")
    toured = a.ev("JSON.stringify(Object.keys(__app.ui.opts.getSetting('toured', {})).sort())")
    line('a finished tour turns its card into an index', toured == '["chamber","colours","layers","link","pen","save","strings"]', toured)
    line('the pen room puts pen mode back as it was', a.ev('__app.ui.pen') is False)
    a.ev("__app.ui.guide.opened = null; __app.ui.setMode('guide')")
    tag = pg.locator('[data-hit="room-chamber"] .room-tag').inner_text()
    line('its card now says "index · what is here"', tag == 'index · what is here', tag)
    pg.reload(); ready(pg); a = P(pg); a.tap('guide')
    line('the index is remembered after a reload', pg.locator('[data-hit="room-layers"] .room-tag').inner_text() == 'index · what is here')
    pg.locator('[data-hit="room-layers"]').click(); pg.wait_for_timeout(60)
    line('an index offers "replay the tour"', pg.locator('[data-hit="tour-layers"]').inner_text() == 'replay the tour')
    # tap a step: just that control lights, with its sentence, and "got it" leaves the tour
    pg.locator('[data-hit="step-layers-0"]').click(); pg.wait_for_timeout(330)
    one = pg.evaluate("[!!document.getElementById('tour'), document.querySelector('.tc-title').textContent, document.querySelector('[data-hit=\"tour-next\"]').textContent]")
    pg.locator('[data-hit="tour-next"]').click(); pg.wait_for_timeout(120)
    line('a step tapped in the card lights only that control, and "got it" leaves', one == [True, 'the layers lamp', 'got it'] and not pg.locator('#tour').count(), str(one))
    # back and end
    a.ev("__app.ui.guide.opened = 'chamber'; __app.ui.setMode('guide')")
    pg.locator('[data-hit="tour-chamber"]').click(); pg.wait_for_timeout(120)
    pg.locator('[data-hit="tour-next"]').click(); pg.wait_for_timeout(330); i1 = a.ev('__app.ui.guide.tour.i')
    pg.locator('[data-hit="tour-back"]').click(); pg.wait_for_timeout(330); i0 = a.ev('__app.ui.guide.tour.i')
    pg.locator('[data-hit="tour-end"]').click(); pg.wait_for_timeout(120)
    small = pg.evaluate("Array.from(document.querySelectorAll('#tour button')).filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent)")
    line('back steps back, end leaves the tour', i1 == 1 and i0 == 0 and not pg.locator('#tour').count() and a.ev('__app.ui.mode') == 'guide')
    line('every button of the tour card is at least 44 tall', not small, ', '.join(small))
    a.ev("__app.ui.guide.opened = 'layers'; __app.ui.setMode('guide')")
    small = pg.evaluate("Array.from(document.querySelectorAll('#panel button')).filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.slice(0, 20))")
    line('every button in the guide is at least 44 tall', not small, ', '.join(small))
    # a step whose control is not on the screen says so, and "got it" leaves him in the book
    a.ev("__app.ui.guide.start(__app.ui.guide.constructor.rooms.find(r => r.id === 'colours'), 3, true)"); pg.wait_for_timeout(120)
    miss = pg.evaluate("document.querySelector('.tc-step').textContent")
    pg.locator('[data-hit="tour-next"]').click(); pg.wait_for_timeout(120)
    line('a look at a step always ends back in the book', a.ev('__app.ui.mode') == 'guide', miss)
    # the live examples: the neon draws itself; the shadow and the eraser differ on teal and match on black
    a.ev("__app.ui.guide.opened = 'chamber'; __app.ui.setMode('guide')"); pg.wait_for_timeout(1400)
    off = a.ev("parseFloat(getComputedStyle(document.querySelector('.ex-draw')).strokeDashoffset)")
    line('the chamber card holds a glow pen line that draws itself', off is not None and off < 1, f'dash offset {off}')
    a.ev("__app.ui.guide.opened = 'layers'; __app.ui.setMode('guide')")
    def fills(): return pg.evaluate("Array.from(document.querySelectorAll('#panel .ex-cell svg')).map(s => s.querySelectorAll('path')[1].getAttribute('stroke'))")
    teal = fills(); pg.locator('[data-hit="ex-black"]').click(); pg.wait_for_timeout(40); black = fills()
    line('shadow vs eraser: apart on the teal, the same on black', teal[0] != teal[1] and black[0] == black[1], f'{teal} / {black}')
    a.ev("__app.ui.guide.opened = null; __app.ui.setMode('rest')")


with sync_playwright() as pw:
    b, ctx, pg, errs = phone(pw)
    a = P(pg)
    # ---- the home (α0.1.2): up on every open, the diamond drawn out of the Core, gone on "draw"
    # (a build from before the home has none: the lines say so and the rest of the check runs on)
    if not pg.evaluate('!!window.__home'):
        line('the home comes up on open', False, 'this build has no home')
    else:
        line('the home comes up on open', pg.evaluate("!!document.getElementById('home') && getComputedStyle(document.getElementById('home')).opacity === '1'"))
        fps = pg.evaluate("""new Promise(r => { let n = 0, w = 0, l = performance.now(); const t0 = l;
          const f = t => { n++; w = Math.max(w, t - l); l = t; if (t - t0 < 2500) requestAnimationFrame(f); else r([n / ((t - t0) / 1000), w]); };
          requestAnimationFrame(f); })""")
        line('the home moves while it waits (its own loop is running)', pg.evaluate("__home.running()"))
        line('the home loop keeps its frames (this machine, no graphics card)', fps[0] >= 28, f'{fps[0]:.0f} fps, worst frame {fps[1]:.0f} ms')
        pg.evaluate("__home.hold('rest')")
        shot = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')      # the chamber's light draws it since α0.6
        px = list(shot.getdata())
        lit = sum(1 for q in px if max(q) > 60)
        white = sum(1 for q in px if min(q) > 242)
        line('the home draws the diamond (lit pixels)', lit > 2000, f'{lit} lit')
        line('the home has no white', white == 0, f'{white} near-white pixels')
        for t, name in [(0.3, 'the Core lights first'), (1.0, 'the light half is drawn'), (1.9, 'the mesh weaves in')]:
            pg.evaluate(f"__home.hold({t})")
            sh = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
            n = sum(1 for q in sh.getdata() if max(q) > 60)
            line(f'the home at {t} s: {name}', 0 < n < lit, f'{n} lit of {lit} at rest')
        x, y = a.hit('home-draw')
        pg.mouse.click(x, y); pg.wait_for_timeout(520)
        line('"draw" takes the home away and the chamber is under the finger', pg.evaluate("!document.getElementById('home')"))
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    line('loads with no page errors', not [e for e in errs if 'pageerror' in e], '; '.join(e for e in errs if 'pageerror' in e)[:200])
    ver = a.ev("document.querySelector('script[type=module]') && (async () => (await import('./js/db.js')).VERSION)()")
    line('the build carries its own version', bool(ver) and str(ver).startswith('α'), str(ver))
    line('the layer ceiling is measured and shown', a.ev('__app.ceiling') >= 1, f"{a.ev('__app.ceiling')} layers")

    # ---- the clean line: a fast zigzag keeps every corner
    zig = [(150, 400), (300, 600), (450, 400), (600, 600), (750, 400)]
    a.stroke(zig, steps=3)
    a.snap()
    corners = []
    for (x, y) in zig[1:-1]:
        corners.append(lum(a.px(x, y)))
    line('the clean line: every corner of a fast zigzag holds light at the turn', min(corners) > 40, 'corner light ' + ', '.join(f'{c:.0f}' for c in corners))
    # no beads: brightness along a straight stroke with many points stays even
    a.stroke([(150, 900), (1050, 900)], steps=60)
    a.snap()
    vals = [lum(a.px(x, 900)) for x in range(250, 950, 7)]
    mean = sum(vals) / len(vals); sd = (sum((v - mean) ** 2 for v in vals) / len(vals)) ** .5
    line('no beads along a stroke (even light along its length)', sd / max(mean, 1) < 0.03, f'variation {100 * sd / max(mean, 1):.1f}% of mean {mean:.0f}')
    # stroke ends carry no blobs: the end is no brighter than the middle
    endv = lum(a.px(150, 900)); midv = lum(a.px(600, 900))
    line('stroke ends carry no blob', endv <= midv * 1.05, f'end {endv:.0f} vs middle {midv:.0f}')

    # hair thin: the smallest size is one pixel on his screen, and still a clean, unbroken line
    a.ev("__app.piece.tool = 'pencil'; __app.piece.tools.pencil.size = 0; __app.piece.color = '#ffd64a'")
    a.stroke([(150, 1000), (1050, 1050)], steps=30)
    a.snap()
    col = [lum(a.px(600, y)) for y in range(1010, 1040)]
    peak = max(col); wide = sum(1 for v in col if v > peak / 2)
    along = [max(lum(a.px(x, y)) for y in range(990, 1070)) for x in range(200, 1000, 9)]
    line('hair thin: the smallest pencil is about one pixel wide', wide <= 2 and peak > 60, f'{wide} px wide, peak {peak:.0f}')
    line('hair thin: the line never breaks into dots', min(along) > peak * 0.6, f'weakest point {min(along):.0f} of {peak:.0f}')
    a.ev("__app.piece.tool = 'glow'; __app.piece.color = '#d12d69'; __app.undo()")

    # ---- light adds up and keeps its hue
    a.stroke([(150, 1200), (1050, 1200)]); a.snap(); single = a.px(450, 1214)
    a.stroke([(600, 1050), (600, 1350)]); a.snap(); cross = a.px(614, 1214)
    line('light adds up where strokes cross (in the glow, off the core)', lum(cross) > lum(single) * 1.08, f'single {lum(single):.0f}, crossing {lum(cross):.0f}')
    def hue(p):
        import colorsys; return colorsys.rgb_to_hsv(*[v / 255 for v in p[:3]])[0] * 360
    line('a crossing of one colour keeps its hue', abs(hue(cross) - hue(single)) < 12, f'{hue(single):.0f}° → {hue(cross):.0f}°')
    # several colours lean to near-white, never flat white
    a.colour('ig-2'); a.stroke([(450, 1050), (750, 1350)])
    a.colour('ig-3'); a.stroke([(750, 1050), (450, 1350)])
    a.colour('ig-0')
    for _ in range(4): a.stroke([(300, 1200), (900, 1200)])
    a.snap()
    whitest = a.ev('__app.maxChannel()')
    line('no pixel goes flat white (white is only ever a placed Blind)', whitest < 250, f'whitest pixel floor {whitest}')
    c = a.px(600, 1200)
    line('colours piled together lean toward near-white', min(c[:3]) > 170, f'{c[:3]}')

    # ---- every stroke keeps a readable core at both ends of softness
    a.ev("__app.undo();__app.undo();__app.undo();__app.undo();__app.undo();__app.undo();__app.undo()")
    a.colour('ig-7')
    for soft, y in ((0.0, 1550), (1.0, 1750)):
        a.ev(f"__app.piece.tools.glow.softness = {soft}")
        a.stroke([(150, y), (1050, y)])
    a.snap()
    def core_ratio(y):
        r = a.px(600, y); edge = a.px(600, y + 14)
        return lum(r) / max(lum(edge), 1)
    line('a readable core when focused', core_ratio(1550) > 1.4, f'core/edge {core_ratio(1550):.2f}')
    line('a readable core when shining', core_ratio(1750) > 1.1, f'core/edge {core_ratio(1750):.2f}')
    a.ev("__app.piece.tools.glow.softness = 0.45")

    # ---- neon: a white tube, colour at the edge, a glow that stays close however big the pen gets
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.colour('ig-7')
    a.ev("__app.piece.tools.glow.size = 1; __app.piece.tools.glow.softness = 0.45; __app.piece.tools.glow.taper = 0")
    a.stroke([(100, 600), (1100, 600)], steps=20)
    a.ev("__app.piece.tools.glow.size = 0.529")
    a.stroke([(100, 1400), (1100, 1400)], steps=20)
    a.snap()
    col = [a.px(600, y) for y in range(380, 821)]
    big_r = a.ev("__app.r.radius({size: 1})")
    ctr = col[220]
    line('neon at max size: the tube is white inside', min(ctr[:3]) > 200, f'centre {ctr[:3]}')
    def sat(p): return (max(p[:3]) - min(p[:3])) / max(max(p[:3]), 1)
    edge_y = max(range(0, 441), key=lambda i: sat(col[i]) * (max(col[i][:3]) > 150))
    line('neon at max size: the colour lives at the edge, not inside', sat(col[edge_y]) > 0.5 and sat(ctr) < 0.2, f'edge saturation {sat(col[edge_y]):.2f}, centre {sat(ctr):.2f}')
    lit = [i for i in range(441) if lum(col[i]) > 0.1 * lum(ctr)]
    reach = (max(lit) - min(lit)) / 2 - big_r
    line('neon at max size: the glow stays close (reach under one tube width)', reach < 2 * big_r, f'glow reaches {reach:.0f} px past a {2 * big_r:.0f} px tube')
    mid = [a.px(600, y) for y in range(1370, 1431)]
    line('neon at default size: white core, colour edge', min(mid[30][:3]) > 190 and max(sat(p) for p in mid) > 0.5, f'core {mid[30][:3]}')

    # ---- the mesh: a web over the light, strands stacking where they cross
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.ev("__app.piece.tools.glow.size = 0.882; __app.piece.tools.glow.softness = 0.2")
    a.stroke([(100, 700), (1100, 700)], steps=20)
    a.snap(); band = [(x, y) for x in range(300, 900, 3) for y in range(672, 729, 3) if abs(y - 700) > 6]
    bare = [lum(a.px(x, y)) for x, y in band]
    a.tool('mesh'); a.colour('ig-1'); a.ev("__app.piece.tools.mesh.size = 0.75; __app.piece.tools.mesh.opacity = 0.6; __app.piece.tools.mesh.catch = 0")
    a.stroke([(100, 700), (1100, 700)], steps=20)
    a.snap(); one = [lum(a.px(x, y)) for x, y in band]
    gaps = [o / max(bv, 1) for o, bv in zip(one, bare)]
    line('mesh: light in the gaps is as bright as bare light', max(gaps) > 0.92, f'brightest gap {100 * max(gaps):.0f}% of bare')
    line('mesh: under a strand the light drops', min(gaps) < 0.6, f'darkest strand {100 * min(gaps):.0f}% of bare')
    covered = sum(1 for g in gaps if g < 0.8) / len(gaps)
    line('mesh: the web spreads across the band (not one line)', 0.15 < covered < 0.9, f'{100 * covered:.0f}% of the band under strands')
    shades = sorted(set(round(g, 1) for g in gaps if g < 0.8))
    line('mesh: strands stack darker where they cross (more than one depth of dark)', min(gaps) < 0.25 and any(0.3 < g < 0.6 for g in gaps), f'darkest {min(gaps):.2f}; depths {shades[:6]}')
    st = a.ev("__app.piece.ops[__app.piece.ops.length - 1].strands.length / 8")
    line('mesh: the strands are kept on the stroke', st > 20, f'{st:.0f} strands')
    h1 = a.hash(); a.ev("__app.undo()"); a.ev("__app.redo()"); h2 = a.hash()
    line('mesh: undo then redo draws the very same web', h1 == h2)
    a.stroke([(100, 700), (1100, 700)], steps=20)
    a.snap(); two = [lum(a.px(x, y)) for x, y in band]
    line('mesh: more passes let less light through', sum(two) < sum(one) * 0.97, f'{sum(one) / len(one):.0f} → {sum(two) / len(two):.0f}')
    # snapping: a pencil line on another layer, then a mesh near it; strands end on the pencil
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.tool('pencil'); a.stroke([(100, 900), (1100, 900)], steps=30)
    a.ev("__app.addLayer(false)")
    a.tool('mesh'); a.ev("__app.piece.tools.mesh.size = 0.75")
    a.stroke([(100, 960), (1100, 960)], steps=20)
    ends = a.ev("""(() => { const o = __app.piece.ops.filter(o => o.tool === 'mesh').pop(); const p = __app.piece.ops.find(o => o.tool === 'pencil').pts;
      let n = 0; for (let i = 0; i < o.strands.length; i += 8) { const bx = o.strands[i + 4], by = o.strands[i + 5];
        for (let j = 0; j < p.length; j += 2) if (Math.abs(p[j] - bx) < 0.2 && Math.abs(p[j + 1] - by) < 0.2) { n++; break; } } return n; })()""")
    line('mesh: strands snap onto lines on another visible layer', ends >= 3, f'{ends} strands end on the pencil line')
    a.ev("__app.undo()")   # take the first web away: its strands sit on the pencil and would rightly be snapped to
    a.ev("__app.toggleVisible(__app.piece.layers[0].id)")
    a.stroke([(100, 960), (1100, 960)], steps=20)
    ends2 = a.ev("""(() => { const o = __app.piece.ops.filter(o => o.tool === 'mesh').pop(); const p = __app.piece.ops.find(o => o.tool === 'pencil').pts;
      let n = 0; for (let i = 0; i < o.strands.length; i += 8) { const bx = o.strands[i + 4], by = o.strands[i + 5];
        for (let j = 0; j < p.length; j += 2) if (Math.abs(p[j] - bx) < 0.2 && Math.abs(p[j + 1] - by) < 0.2) { n++; break; } } return n; })()""")
    line('mesh: a hidden layer is not snapped to', ends2 == 0, f'{ends2}')
    old = a.ev("""(() => { const o = __app.piece.ops.filter(o => o.tool === 'mesh').pop(); delete o.strands; delete o.catch;
      __app.rebuild(__app.layer(o.layer)); return o.strands ? o.strands.length / 8 : 0; })()""")
    line('mesh: a stroke saved before the web gets its web when it is drawn again', old > 20, f'{old:.0f} strands')
    # catch: the same web with catch on lights its edges over light
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.colour('ig-0'); a.ev("__app.piece.tools.glow.size = 0.9")
    a.stroke([(100, 700), (1100, 700)], steps=20)
    a.tool('mesh'); a.colour('ig-1'); a.ev("__app.piece.tools.mesh.catch = 0")
    a.stroke([(100, 700), (1100, 700)], steps=20); a.snap()
    plain = sum(lum(a.px(x, y)) for x, y in band)
    a.ev("""(() => { const o = __app.piece.ops[__app.piece.ops.length - 1]; o.catch = 0.8; __app.rebuild(__app.activeLayer()); __app.changed(false); })()""")
    a.snap(); litv = sum(lum(a.px(x, y)) for x, y in band)
    line('mesh catch: strand edges catch the light they lie across', litv > plain * 1.03, f'{plain / len(band):.0f} → {litv / len(band):.0f}')

    # ---- the colour scoop
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.colour('ig-2'); a.ev("__app.piece.tools.glow.size = 0.75"); a.stroke([(100, 1000), (1100, 1000)], steps=20)
    a.colour('ig-5')
    a.tap('core'); a.tap('scoop')
    line('tap the scoop: it waits for a touch on the picture', a.ev("__app.ui.mode") == 'scoop')
    x, y = a.scr(600, 1000); pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(120)
    drop = pg.locator('svg path[fill^="#"]').count()
    a.snap(); want = a.px(600, 1000)
    pg.mouse.up(); pg.wait_for_timeout(120)
    got = a.ev("__app.piece.color")
    gv = [int(got[i:i + 2], 16) for i in (1, 3, 5)]
    line('scoop: lifting takes the colour under the finger', max(abs(g - w) for g, w in zip(gv, want[:3])) <= 3, f'{got} vs {want[:3]}')
    line('scoop: the drop closes and the pen is ready to draw', a.ev("__app.ui.mode") == 'rest')

    # ---- in front and behind
    a.tool('shadow'); a.stroke([(600, 600), (600, 800)])
    a.snap(); under = lum(a.px(600, 700))
    line('a dark stroke covers light drawn before it', under < 6, f'luminance {under:.0f}')
    a.tool('glow'); a.colour('ig-2'); a.ev("__app.piece.tools.glow.size = 0.529"); a.stroke([(500, 700), (700, 700)])
    a.snap(); over = lum(a.px(600, 700))
    line('light drawn after dark shines over it', over > 60, f'luminance {over:.0f}')

    # ---- the shadow edge
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.tap('layers'); a.tap('bg-teal'); a.tap('layers')
    a.tool('shadow')
    a.ev("__app.piece.tools.shadow.softness = 0; __app.piece.tools.shadow.size = 0.765"); a.stroke([(200, 600), (1000, 600)])
    a.ev("__app.piece.tools.shadow.softness = 1"); a.stroke([(200, 1100), (1000, 1100)])
    a.snap()
    def ramp(y):
        return [lum(a.px(600, y + d)) for d in range(0, 70, 2)]
    hard = ramp(600); soft = ramp(1100)
    def width(r):
        lo, hi = min(r), max(r); return sum(1 for v in r if lo + (hi - lo) * .1 < v < lo + (hi - lo) * .9) * 2
    line('shadow: the defined end is a hard edge', width(hard) <= 6, f'edge {width(hard)} px wide')
    line('shadow: the muted end is a slow fade', width(soft) >= 20, f'edge {width(soft)} px wide')
    blackv = lum(a.px(600, 600)); bgv = lum(a.px(600, 300))
    line('pure black reads against the dark-colour background', bgv - blackv > 25, f'black {blackv:.0f} vs background {bgv:.0f}')

    # ---- undo, pixel for pixel
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.stroke([(200, 500), (900, 900)]); a.colour('ig-3'); a.stroke([(900, 500), (200, 900)])
    h2 = a.hash()
    a.tool('mesh'); a.stroke([(150, 700), (1000, 700)]); a.tool('eraser'); a.stroke([(550, 400), (550, 1000)])
    h4 = a.hash()
    a.tap('undo'); a.tap('undo'); h2b = a.hash()
    line('undo: the picture equals, pixel for pixel, the picture at that stroke', h2 == h2b, f'{h2} / {h2b}')
    a.tap('redo'); a.tap('redo'); h4b = a.hash()
    line('redo brings it back the same', h4 == h4b, f'{h4} / {h4b}')
    a.ev("for (let i = 0; i < 9; i++) __app.undo()"); hz = a.hash()
    a.clean(); pg.reload(); ready(pg); a = P(pg); he = a.hash()
    line('undo all the way back is an empty canvas', hz == he)

    # ---- layers
    a.stroke([(200, 600), (1000, 600)]); h1 = a.hash()
    a.tap('layers'); a.tap('new-layer'); a.tap('layers')
    line('a new layer is added and becomes the one drawn on', a.ev('__app.piece.layers.length') == 2 and a.ev('__app.piece.active') == a.ev('__app.piece.layers[1].id'))
    a.colour('ig-2'); a.stroke([(600, 300), (600, 1000)]); h2 = a.hash()
    a.tap('layers'); lid = a.ev('__app.piece.layers[1].id')
    pg.locator(f'[data-hit="layer-{lid}"] .eye').click(); pg.wait_for_timeout(80); h3 = a.hash()
    line('the eye hides a layer (the picture returns to without it)', h3 == h1)
    pg.locator(f'[data-hit="layer-{lid}"] .eye').click(); pg.wait_for_timeout(80)
    line('the eye shows it again', a.hash() == h2)
    row = pg.locator(f'[data-hit="layer-{lid}"]'); bb = row.bounding_box()
    pg.mouse.move(bb['x'] + 20, bb['y'] + 20); pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); pg.wait_for_timeout(80)
    line('holding a row shows remove', pg.locator(f'[data-hit="layer-{lid}"].arm .remove').is_visible())
    pg.locator(f'[data-hit="layer-{lid}"] .remove').click(); pg.wait_for_timeout(80)
    line('remove takes the layer away', a.ev('__app.piece.layers.length') == 1 and a.hash() == h1)
    a.tap('layers'); a.tap('undo')
    line('undo brings a removed layer back, strokes and all', a.ev('__app.piece.layers.length') == 2 and a.hash() == h2)
    # the other layer: tapping a row makes it the one drawn on
    a.tap('layers'); first = a.ev('__app.piece.layers[0].id')
    pg.locator(f'[data-hit="layer-{first}"] .name').click(); pg.wait_for_timeout(80)
    line('tapping a row makes it the layer drawn on', a.ev('__app.piece.active') == first)
    # the lock (α0.4.1, his ask: "leave layers visible but disabled, so i can draw without affecting them")
    line('the layer drawn on says drawing here', pg.locator(f'[data-hit="layer-{first}"] .here').count() == 1)
    pg.locator(f'[data-hit="lock-{lid}"]').click(); pg.wait_for_timeout(80)
    line('the lock: a locked layer stays in sight, the other is still drawn on', a.ev(f'__app.layer({lid}).locked') is True and a.ev(f'__app.layer({lid}).visible') is True and a.ev('__app.piece.active') == first and a.hash() == h2)
    pg.locator(f'[data-hit="layer-{lid}"] .name').click(); pg.wait_for_timeout(80)
    line('the lock: a tap on a locked row does not pick it', a.ev('__app.piece.active') == first)
    line('the lock: the last open layer cannot be locked', pg.locator(f'[data-hit="lock-{first}"]').is_disabled())
    nA = a.ev("(async () => (await import('./js/web.js')).anchorsFrom(__app.piece.ops, __app.piece.layers, -1).size)()")
    pg.locator(f'[data-hit="lock-{lid}"]').click(); pg.wait_for_timeout(80)
    nB = a.ev("(async () => (await import('./js/web.js')).anchorsFrom(__app.piece.ops, __app.piece.layers, -1).size)()")
    pg.locator(f'[data-hit="lock-{first}"]').click(); pg.wait_for_timeout(80)
    line('the lock: the mesh catches no line on a locked layer', nB > nA, f'anchors locked {nA}, unlocked {nB}')
    line('the lock: locking the layer drawn on moves the pen to the nearest open one', a.ev('__app.piece.active') == lid and a.ev(f'__app.layer({first}).locked') is True)
    pg.locator(f'[data-hit="lock-{first}"]').click(); pg.wait_for_timeout(80)
    pg.locator(f'[data-hit="layer-{first}"] .name').click(); pg.wait_for_timeout(80)
    # (cold review, α0.4.1) a locked layer brought back by undo is seen, never drawn on
    a.ev(f"__app.toggleLocked({lid}); __app.removeLayer({lid}); __app.undo()")
    line('the lock: a locked layer brought back by undo does not take the pen', a.ev('__app.piece.active') == first and a.ev(f'__app.layer({lid}).locked') is True)
    a.ev(f"__app.toggleLocked({lid}); __app.ui.render()")
    # upper layer wins: dark on the lower layer does not cover light on the upper one
    a.pg.mouse.click(5, 5); a.ev("__app.ui.setMode('rest')")
    a.tool('shadow'); a.stroke([(500, 650), (700, 650)])
    a.snap(); line('across layers the upper layer wins', lum(a.px(600, 650)) > 60, f'luminance where the upper light crosses lower dark {lum(a.px(600, 650)):.0f}')
    # sketch layer
    a.tap('layers'); a.tap('new-sketch'); a.tap('layers')
    a.tool('pencil'); a.colour('ig-8'); a.stroke([(300, 1500), (900, 1500)])
    line('the sketch layer shows while drawing', a.hash() is not None and lum((a.snap(), a.px(600, 1500))[1]) > 20)
    pic = a.ev("(() => { const c = __app.picture('whole piece', 'on black'); return c.getContext('2d').getImageData(600, 1500, 1, 1).data[2]; })()")
    line('the sketch layer never saves into the piece', pic < 10, f'blue at the sketch line in the saved piece: {pic}')
    pic2 = a.ev("(() => { const c = __app.picture('sketch layer', 'on black'); return c.getContext('2d').getImageData(600, 1500, 1, 1).data[2]; })()")
    line('the sketch layer saves on its own', pic2 > 60, f'blue {pic2}')
    # ceiling
    a.ev(f"while (__app.piece.layers.length < __app.ceiling) __app.addLayer(false)")
    a.tap('layers')
    line('at the ceiling, new layer says it is full', 'full' in pg.locator('[data-hit="new-layer"]').inner_text())
    a.tap('layers')

    # ---- background
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.stroke([(200, 600), (1000, 600)])
    a.snap(); s0 = a.px(600, 600); b0 = a.px(600, 1200)
    a.tap('layers'); a.tap('bg-teal'); a.snap(); s1 = a.px(600, 600); b1 = a.px(600, 1200)
    line('the background changes after the drawing is done', b1[:3] != b0[:3] and abs(lum(s1) - lum(s0)) < 30, f'{b0[:3]} → {b1[:3]}')
    a.tap('bg-none'); a.tap('layers')

    # ---- save the picture
    a.ev("__app.setBackground('black')")
    for what, bg, want in (('whole piece', 'as drawn', 'opaque'), ('whole piece', 'see-through', 'alpha'), ('this layer', 'on black', 'opaque')):
        info = a.ev(f"(() => {{ const c = __app.picture('{what}', '{bg}'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let t = 0, o = 0; for (let i = 3; i < d.length; i += 4) {{ if (d[i] === 0) t++; if (d[i] === 255) o++; }} return [c.width, c.height, t, o]; }})()")
        okk = info[0] == 1206 and info[1] == 2144 and ((want == 'alpha' and info[2] > 1000) or (want == 'opaque' and info[2] == 0))
        line(f'save: {what}, {bg}, 1206 x 2144', okk, f'{info[0]}x{info[1]}, see-through pixels {info[2]}')
    # see-through: no dark fringe round a glow
    fr = a.ev("""(() => { const c = __app.picture('whole piece', 'see-through'); const d = c.getContext('2d').getImageData(600, 520, 1, 160).data; let worst = 255; for (let i = 0; i < d.length; i += 4) { if (d[i+3] > 8) worst = Math.min(worst, Math.max(d[i], d[i+1], d[i+2])); } return worst; })()""")
    line('a see-through save has no dark fringe round a glow', fr > 120, f'darkest coloured pixel in the glow {fr}')
    # the save is the screen
    a.ev("__app.setBackground('black')")
    a.snap(); scr = a.px(600, 600)
    sv = a.ev("(() => { const c = __app.picture('whole piece', 'as drawn'); return Array.from(c.getContext('2d').getImageData(600, 600, 1, 1).data); })()")
    line('the saved file matches the canvas at full view brightness', all(abs(x - y) <= 2 for x, y in zip(scr[:3], sv[:3])), f'screen {scr[:3]} file {sv[:3]}')
    # view brightness dims the screen, not the file
    a.ev("__app.r.bright = 0.4; __app.changed(false)"); pg.wait_for_timeout(100)
    sv2 = a.ev("(() => { const c = __app.picture('whole piece', 'as drawn'); return Array.from(c.getContext('2d').getImageData(600, 600, 1, 1).data); })()")
    line('view brightness leaves the file alone', sv2[:3] == sv[:3])
    a.ev("__app.r.bright = 1; __app.changed(false)")
    a.tap('save')
    line('the save menu offers what, background and size', pg.locator('[data-hit="save-go"]').is_visible() and pg.locator('[data-hit="save-see-through"]').is_visible())
    pg.locator('[data-hit="save-go"]').click(); pg.wait_for_timeout(1500)
    line('save to photos: the share sheet, or the picture shown to press and hold', pg.locator('#panel .picture img').count() == 1 or a.ev("!!navigator.share"))
    hands('save to photos lands in the camera roll', 'the share sheet only exists on his iPhone')
    a.ev("__app.ui.setMode('rest')")

    # ---- it survives
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.stroke([(200, 600), (1000, 900)]); a.tap('layers'); a.tap('new-layer'); a.tap('layers'); a.colour('ig-3'); a.stroke([(600, 300), (600, 1200)])
    pg.wait_for_timeout(900); h = a.hash()
    pg.reload(); ready(pg); a = P(pg)
    line('close mid-piece and reopen: the piece is there', a.hash() == h and a.ev('__app.piece.layers.length') == 2)
    hands('it survives on his phone, in the home-screen app', 'storage rules differ on iOS')

    # ---- taper
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.ev("__app.piece.tools.glow.taper = 1; __app.piece.tools.glow.size = 0.686; __app.piece.tools.glow.softness = 0")
    # a flick at a finger's speed (this test machine draws too slowly for real-time moves): 40 story px every 10 ms
    a.ev("__app.startStroke(150, 800, 0); for (let i = 1; i <= 20; i++) __app.addPoint(150 + 45 * i, 800, i * 10); __app.endStroke(true)")
    w = a.ev("(() => { const o = __app.piece.ops[__app.piece.ops.length - 1]; return o.w ? [o.w[0], o.w[o.w.length - 1]] : null; })()")
    line('taper: a lift while moving thins the tail', bool(w) and w[1] < 0.5 and w[0] == 1, str(w))
    a.ev("__app.piece.tools.glow.taper = 0")
    a.ev("__app.startStroke(150, 1200, 0); for (let i = 1; i <= 20; i++) __app.addPoint(150 + 45 * i, 1200, i * 10); __app.endStroke(true)")
    line('taper at zero: the line stays as wide as set', a.ev("__app.piece.ops[__app.piece.ops.length - 1].w === null"))

    # ---- the chamber
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    pg.mouse.move(*a.scr(300, 800)); pg.mouse.down(); pg.mouse.move(*a.scr(500, 900)); pg.wait_for_timeout(350)
    op = a.ev("getComputedStyle(document.getElementById('chrome')).opacity")
    pg.mouse.up(); pg.wait_for_timeout(600)
    op2 = a.ev("getComputedStyle(document.getElementById('chrome')).opacity")
    line('finger down: every lamp goes out; lift: they come back', float(op) == 0 and float(op2) > 0.99, f'{op} / {op2}')
    for t in ('pencil', 'glow', 'mesh', 'shadow', 'eraser'):
        a.tool(t); line(f'tap selects the {t}', a.ev('__app.piece.tool') == t)
    a.hold('tool-glow')
    n = pg.locator('[data-hit^="string-"]').count()
    line('hold a pen: its strings rise (glow: size, softness, opacity, taper)', n == 4, f'{n} strings')
    pg.wait_for_timeout(1300); x, y = a.hit('string-opacity'); bx = pg.locator('[data-hit="string-opacity"]').bounding_box()
    pg.mouse.move(x, bx['y'] + bx['height'] - 12); pg.mouse.down(); pg.mouse.move(x, bx['y'] + bx['height'] * 0.5); pg.mouse.up(); pg.wait_for_timeout(60)
    v = a.ev('__app.piece.tools.glow.opacity')
    line('sliding a string sets its value', 0.3 < v < 0.7, f'opacity {v}')
    line('the strings stay open after the hold lifts', pg.locator('[data-hit^="string-"]').count() == 4)
    for t, k in (('pencil', 4), ('blend', 3), ('mesh', 4), ('shadow', 3), ('eraser', 3)):
        pg.mouse.click(5, 5); a.ev("__app.ui.setMode('rest')"); a.hold('tool-' + t)
        line(f'the {t} carries {k} strings', pg.locator('[data-hit^="string-"]').count() == k)
    a.ev("__app.ui.setMode('rest')")
    # the pencil's softness (α0.4.1, his ask: "regular pen should have softness"): a soft edge reaches past the hard one
    a.tool('pencil'); a.ev("__app.piece.tools.pencil.size = 0.7; __app.piece.tools.pencil.softness = 0")
    a.stroke([(150, 1800), (450, 1800)]); a.ev("__app.piece.tools.pencil.softness = 1")
    a.stroke([(750, 1800), (1050, 1800)]); a.ev("__app.piece.tools.pencil.softness = 0")
    rr = a.ev("__app.r.radius({ size: 0.7 })"); a.snap()
    hard_out, soft_out = lum(a.px(300, round(1800 + rr * 1.5))), lum(a.px(900, round(1800 + rr * 1.5)))
    line('the pencil\'s softness: a soft line feathers past where a hard one ends', soft_out > hard_out + 8, f'1.5 radius out: hard {hard_out:.0f}, soft {soft_out:.0f}')
    a.tap('undo'); a.tap('undo')
    a.tap('core')
    line('tap the Core: the colours fan out (19 since the two reds, α0.7)', pg.locator('[data-hit^="own-"]').count() == 10 and pg.locator('[data-hit^="ig-"]').count() == 9)
    a.tap('own-2')
    line('tap a colour: the pen takes it and the fan closes', a.ev('__app.piece.color') == '#d67ac8' and pg.locator('[data-hit^="own-"]').count() == 0)
    a.tap('core'); a.hold('own-9')
    line('hold a colour: its ramp slides out (7 steps)', pg.locator('[data-hit^="ramp-"]').count() == 7)
    a.tap('ramp-1')
    line('tap a ramp step: the pen takes it (the teal measured off his crop)', a.ev('__app.piece.color') == '#263c40')
    a.tap('core'); a.hold('ig-4'); a.tap('ramp-5')
    line('every colour has a ramp', a.ev('__app.piece.color') not in ('#f6ca5b',) and pg.locator('[data-hit^="ramp-"]').count() == 0)
    a.tap('tone')
    line('the half moon switches the menus to dusk', a.ev("getComputedStyle(document.documentElement).getPropertyValue('--face').trim()") == '#24393d')
    a.tap('tone')
    line('and back to deep', a.ev("getComputedStyle(document.documentElement).getPropertyValue('--face').trim()") == '#03080a')
    bx = pg.locator('[data-hit="brightness"]').bounding_box()
    pg.mouse.move(bx['x'] + 10, bx['y'] + bx['height'] - 16); pg.mouse.down(); pg.mouse.move(bx['x'] + 10, bx['y'] + bx['height'] * 0.6); pg.mouse.up(); pg.wait_for_timeout(60)
    line('the brightness seam dims the view', a.ev('__app.r.bright') < 0.7, f"{a.ev('__app.r.bright'):.2f}")
    a.ev("__app.r.bright = 1")
    a.tap('guide')
    guide_lines(pg, P, ready)
    a = P(pg)
    a.tap('guide')
    pg.locator('#panel .chip', has_text='the build').click(); pg.wait_for_timeout(80)
    line('the build page shows the readout', 'layers this phone holds' in pg.locator('#buildstats').inner_text())
    pg.locator('#panel .toggle input').check(); pg.wait_for_timeout(50)
    line('the readout can show on the screen', pg.locator('#readout').inner_text() != '')
    pg.locator('#panel .toggle input').uncheck()
    pg.locator('#panel .chip', has_text='feedback').click(); pg.wait_for_timeout(80)
    pg.locator('textarea').fill('the glow is lovely'); pg.reload(); ready(pg); a = P(pg)
    a.tap('guide'); pg.locator('#panel .chip', has_text='feedback').click(); pg.wait_for_timeout(80)
    line('the feedback box keeps what he typed', pg.locator('textarea').input_value() == 'the glow is lovely')
    hands('copy it for Claude puts the notes on the clipboard', 'clipboard needs his tap on the phone')
    a.tap('guide')

    # a stroke that starts at the very left edge, beside the brightness seam, still draws
    a.clean(); pg.reload(); ready(pg); a = P(pg)
    a.stroke([(80, 1000), (500, 1000)])
    line('a stroke starting at the left edge draws (the seam does not steal it)', a.ev('__app.piece.ops.length') == 1)
    # a second finger mid-stroke touches nothing
    pg.mouse.move(*a.scr(300, 1200)); pg.mouse.down(); pg.mouse.move(*a.scr(500, 1250))
    ux, uy = a.hit('undo')
    pg.evaluate(f"(() => {{ const t = document.elementFromPoint({ux}, {uy}); t.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true, pointerId: 9, clientX: {ux}, clientY: {uy} }})); t.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true, pointerId: 9, clientX: {ux}, clientY: {uy} }})); }})()")
    pg.mouse.up(); pg.wait_for_timeout(80)
    line('a second finger on undo mid-stroke does nothing', a.ev('__app.piece.ops.length') == 2)
    # drawing on a hidden layer shows it
    a.ev("__app.toggleVisible(__app.piece.active)"); a.stroke([(300, 1400), (700, 1400)])
    line('drawing on a hidden layer shows it again', a.ev('__app.activeLayer().visible'))
    # a white pen leaves no white in the chrome
    a.colour('ig-0'); a.tap('core')

    # ---- pen mode (α0.2): the switch, the palm, steady, the lift; finger mode untouched (its pixel proof is tools/finger_identity.py)
    pen_lines(pg, P, ready)
    a = P(pg)
    a.colour('ig-0'); a.tap('core')

    # ---- key colour in the save (α0.2)
    key_lines(pg, P, ready)
    a = P(pg)

    # ---- typing on iOS: the keyboard can always be put away (feedback box, α0.2)
    a.tap('guide'); pg.locator('#panel .chip', has_text='feedback').click(); pg.wait_for_timeout(80)
    pg.locator('textarea').focus(); pg.wait_for_timeout(50)
    up = pg.locator('[data-hit="feedback-done"]').is_visible()
    tb = pg.locator('textarea').bounding_box(); db_ = pg.locator('[data-hit="feedback-done"]').bounding_box()
    pg.locator('[data-hit="feedback-done"]').dispatch_event('pointerdown'); pg.wait_for_timeout(50)
    gone = pg.evaluate("document.activeElement.tagName") != 'TEXTAREA'
    line('feedback: "done" shows above the box while typing and puts the keyboard away', up and db_['y'] + db_['height'] <= tb['y'] + 1 and gone, f'shown {up}, above {db_["y"] + db_["height"]:.0f} <= {tb["y"]:.0f}, put away {gone}')
    a.tap('guide')

    # ---- the chamber's own rules (DESIGN.md)
    boxes = pg.evaluate("""Array.from(document.querySelectorAll('#chrome [data-hit]')).map(e => { const b = e.getBoundingClientRect(); return [e.dataset.hit, b.x, b.y, b.width, b.height]; })""")
    small = [bq[0] for bq in boxes if min(bq[3], bq[4]) < 43.5 and not bq[0].startswith('string') and bq[0] != 'brightness']
    line('every touch target is at least 44 x 44', not small, ', '.join(small))
    over = pg.evaluate(OVERLAP_JS)
    line('no two touch targets overlap', not over, ', '.join(over))
    cols = pg.evaluate("""(() => { const out = new Set(); document.querySelectorAll('#chrome *').forEach(e => { ['fill','stroke','stop-color'].forEach(a => { const v = e.getAttribute(a); if (v) out.add(v.toLowerCase()); }); }); return Array.from(out); })()""")
    whites = [c for c in cols if c in ('#fff', '#ffffff', 'white')]
    def bright(c):
        m = re.match(r'#([0-9a-f]{6})$', c)
        return m and min(int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)) > 242
    line('no white in the chrome', not whites and not [c for c in cols if bright(c)], ', '.join(whites + [c for c in cols if bright(c)]))
    rim_lines(pg, P)
    width_lines(pg, P)
    lux_lines(pg, P, ready)
    zoom_lines(pg, P, ready)
    hand_lines(pg, P, ready)

    hands('the line keeps up with his finger (no lag he notices)', 'only his hand on his phone can tell; the readout gives the number')
    hands('frames a second in the heaviest state', 'the floor is 28 on the phone; the readout gives the number')
    hands('the feel of the glow, the mesh and the shadow edge', 'set by his eyes, in the dark, on the feel strips')
    b.close()

print()
tot = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL', 'NEEDS HIS HANDS')}
print(tot)
json.dump({'lines': R, 'totals': tot}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check_results.json'), 'w'), ensure_ascii=False, indent=1)
