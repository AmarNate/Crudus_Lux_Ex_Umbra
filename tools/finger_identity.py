"""Finger mode is untouched (α0.2): the same recorded strokes, replayed through the old build and this one, give the same
picture pixel for pixel and the same stored points. Run: python3 tools/finger_identity.py <old build folder>
(make the old folder with: git worktree add /tmp/cul_old <commit>)."""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from localserve import serve
from run import ARGS
from playwright.sync_api import sync_playwright

NEW = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OLD = sys.argv[1] if len(sys.argv) > 1 else '/tmp/cul_old'
SEED = """(() => { let a = 20261219; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();"""

# the recorded strokes: [tool, colour, settings, points in story px, touch radius]
def strokes():
    zig = [(150 + 60 * i, 400 + (120 if i % 2 else 0)) for i in range(16)]
    curve = [(600 + 320 * math.cos(t / 20), 1100 + 320 * math.sin(t / 20)) for t in range(0, 110)]
    wave = [(120 + 7 * i, 1600 + 40 * math.sin(i / 6)) for i in range(140)]
    return [
        ('pencil', '#ffd64a', {'size': 0.2}, zig, 12),
        ('glow', '#d12d69', {'taper': 0.8}, curve, 12),
        ('glow', '#4a8cff', {'size': 0.8, 'softness': 0.9}, wave, 12),
        ('mesh', '#63b8be', {'catch': 0.6}, [(200 + 10 * i, 900 + 3 * i) for i in range(80)], 12),
        ('shadow', '#000000', {'softness': 0.6}, [(500 + 6 * i, 700 + 8 * i) for i in range(60)], 12),
        ('eraser', '#000000', {'size': 0.5}, [(300 + 9 * i, 1150) for i in range(70)], 12),
        ('pencil', '#9b5cff', {'size': 0, 'opacity': 0.4}, [(150 + 11 * i, 1900 - 2 * i) for i in range(80)], 12),
    ]

def run(root):
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=ARGS)
        ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
        serve(ctx, root); ctx.add_init_script(SEED)
        pg = ctx.new_page(); pg.goto('http://app.test/'); pg.wait_for_selector('body[data-ready]')
        pg.evaluate("window.__home && __home.dismiss(true)"); pg.wait_for_timeout(50)
        cdp = ctx.new_cdp_session(pg)
        f = pg.evaluate('__app.ui.frame'); k = f['w'] / 1206
        scr = lambda x, y: (f['x'] + x * k, f['y'] + y * k)
        out = []
        for tool, col, sets, pts, r in strokes():
            pg.evaluate(f"__app.piece.tool = '{tool}'; __app.piece.color = '{col}'; Object.assign(__app.piece.tools['{tool}'], {json.dumps(sets)})")
            x, y = scr(*pts[0]); cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'radiusX': r, 'radiusY': r, 'id': 1}]})
            for p in pts[1:]:
                x, y = scr(*p); cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y, 'radiusX': r, 'radiusY': r, 'id': 1}]})
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [{'x': x, 'y': y, 'radiusX': r, 'radiusY': r, 'id': 1}]})
            pg.wait_for_timeout(60)
            pg.evaluate('__app.snapshot()'); out.append(pg.evaluate('__app.hash()'))
        ops = pg.evaluate("JSON.stringify(__app.piece.ops.map(o => [o.tool, o.color, o.size, o.softness, o.opacity, o.taper, o.pts, o.w, o.strands || null]))")
        b.close()
        return out, ops

old_h, old_ops = run(OLD)
new_h, new_ops = run(NEW)
print('pictures after each stroke, old:', old_h)
print('pictures after each stroke, new:', new_h)
same_pic = old_h == new_h
same_ops = old_ops == new_ops
print(('PASS' if same_pic else 'FAIL') + f' finger mode: the same strokes give the same picture, pixel for pixel ({len(new_h)} strokes, all five tools)')
print(('PASS' if same_ops else 'FAIL') + ' finger mode: the same strokes store the same points, widths and webs')
json.dump({'old': old_h, 'new': new_h, 'pictures_same': same_pic, 'points_same': same_ops}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'finger_identity.json'), 'w'), indent=1)
