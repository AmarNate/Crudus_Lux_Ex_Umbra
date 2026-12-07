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
        b = loc.bounding_box(); return (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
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
        shot = Image.open(io.BytesIO(pg.locator('#home canvas').screenshot())).convert('RGB')
        px = list(shot.getdata())
        lit = sum(1 for q in px if max(q) > 60)
        white = sum(1 for q in px if min(q) > 242)
        line('the home draws the diamond (lit pixels)', lit > 2000, f'{lit} lit')
        line('the home has no white', white == 0, f'{white} near-white pixels')
        for t, name in [(0.3, 'the Core lights first'), (1.0, 'the light half is drawn'), (1.9, 'the mesh weaves in')]:
            pg.evaluate(f"__home.hold({t})")
            sh = Image.open(io.BytesIO(pg.locator('#home canvas').screenshot())).convert('RGB')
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
    line('save to photos: the share sheet, or the picture shown to press and hold', pg.locator('.picture img').count() == 1 or a.ev("!!navigator.share"))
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
    x, y = a.hit('string-opacity'); bx = pg.locator('[data-hit="string-opacity"]').bounding_box()
    pg.mouse.move(x, bx['y'] + bx['height'] - 12); pg.mouse.down(); pg.mouse.move(x, bx['y'] + bx['height'] * 0.5); pg.mouse.up(); pg.wait_for_timeout(60)
    v = a.ev('__app.piece.tools.glow.opacity')
    line('sliding a string sets its value', 0.3 < v < 0.7, f'opacity {v}')
    line('the strings stay open after the hold lifts', pg.locator('[data-hit^="string-"]').count() == 4)
    for t, k in (('pencil', 3), ('mesh', 4), ('shadow', 3), ('eraser', 3)):
        pg.mouse.click(5, 5); a.ev("__app.ui.setMode('rest')"); a.hold('tool-' + t)
        line(f'the {t} carries {k} strings', pg.locator('[data-hit^="string-"]').count() == k)
    a.ev("__app.ui.setMode('rest')")
    a.tap('core')
    line('tap the Core: the colours fan out (17)', pg.locator('[data-hit^="own-"]').count() == 8 and pg.locator('[data-hit^="ig-"]').count() == 9)
    a.tap('own-2')
    line('tap a colour: the pen takes it and the fan closes', a.ev('__app.piece.color') == '#d67ac8' and pg.locator('[data-hit^="own-"]').count() == 0)
    a.tap('core'); a.hold('own-7')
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
    line('the book opens the guide', pg.locator('.pages .chip').count() == 8)
    pg.locator('.chip', has_text='the build').click(); pg.wait_for_timeout(80)
    line('the build page shows the readout', 'layers this phone holds' in pg.locator('#buildstats').inner_text())
    pg.locator('.toggle input').check(); pg.wait_for_timeout(50)
    line('the readout can show on the screen', pg.locator('#readout').inner_text() != '')
    pg.locator('.toggle input').uncheck()
    pg.locator('.chip', has_text='feedback').click(); pg.wait_for_timeout(80)
    pg.locator('textarea').fill('the glow is lovely'); pg.reload(); ready(pg); a = P(pg)
    a.tap('guide'); pg.locator('.chip', has_text='feedback').click(); pg.wait_for_timeout(80)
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

    # ---- the chamber's own rules (DESIGN.md)
    boxes = pg.evaluate("""Array.from(document.querySelectorAll('#chrome [data-hit]')).map(e => { const b = e.getBoundingClientRect(); return [e.dataset.hit, b.x, b.y, b.width, b.height]; })""")
    small = [bq[0] for bq in boxes if min(bq[3], bq[4]) < 43.5 and not bq[0].startswith('string') and bq[0] != 'brightness']
    line('every touch target is at least 44 x 44', not small, ', '.join(small))
    def ov(p, q):
        cx1, cy1 = p[1] + p[3] / 2, p[2] + p[4] / 2; cx2, cy2 = q[1] + q[3] / 2, q[2] + q[4] / 2
        return math.hypot(cx1 - cx2, cy1 - cy2) < (min(p[3], p[4]) + min(q[3], q[4])) / 2 - 0.5
    over = [f'{p[0]}/{q[0]}' for i, p in enumerate(boxes) for q in boxes[i + 1:] if ov(p, q) and p[0] != 'brightness' and q[0] != 'brightness']
    line('no two touch targets overlap', not over, ', '.join(over))
    cols = pg.evaluate("""(() => { const out = new Set(); document.querySelectorAll('#chrome *').forEach(e => { ['fill','stroke','stop-color'].forEach(a => { const v = e.getAttribute(a); if (v) out.add(v.toLowerCase()); }); }); return Array.from(out); })()""")
    whites = [c for c in cols if c in ('#fff', '#ffffff', 'white')]
    def bright(c):
        m = re.match(r'#([0-9a-f]{6})$', c)
        return m and min(int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)) > 242
    line('no white in the chrome', not whites and not [c for c in cols if bright(c)], ', '.join(whites + [c for c in cols if bright(c)]))

    hands('the line keeps up with his finger (no lag he notices)', 'only his hand on his phone can tell; the readout gives the number')
    hands('frames a second in the heaviest state', 'the floor is 28 on the phone; the readout gives the number')
    hands('the feel of the glow, the mesh and the shadow edge', 'set by his eyes, in the dark, on the feel strips')
    b.close()

print()
tot = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL', 'NEEDS HIS HANDS')}
print(tot)
json.dump({'lines': R, 'totals': tot}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'check_results.json'), 'w'), ensure_ascii=False, indent=1)
