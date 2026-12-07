"""Mesh strip: neon lines on black, then the mesh drawn over them (plain on the left half, lit edges on the right)."""
import sys, base64, math
sys.path.insert(0, '/home/claude/cl/tools')
import run
from playwright.sync_api import sync_playwright
from neon import stroke

def scene(pg, catch):
    pg.evaluate("__app.setBackground('black')")
    wave = lambda y0, amp, x0=80, x1=1130: [(x, y0 + amp * math.sin(x / 140)) for x in range(x0, x1, 12)]
    stroke(pg, 'glow', '#ffffff', wave(500, 60), size=0.82, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'glow', '#d12d69', wave(780, 40), size=0.6, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'glow', '#4397ef', wave(1500, 80), size=0.75, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'pencil', '#d12d69', wave(1150, 30, 150, 1050), size=0.5, opacity=0.35, taper=0)
    # the mesh laid over the light, the way he does it: scribbled along the white, along the blue, a loop over the pink
    pts = [(80 + i * 7, 500 + 60 * math.sin((80 + i * 7) / 140) + 45 * math.sin(i / 2.3)) for i in range(150)]
    stroke(pg, 'mesh', '#000000', pts, size=0.75, opacity=0.6, taper=0, catch=catch)
    pts2 = [(100 + i * 7, 1500 + 80 * math.sin((100 + i * 7) / 140) + 30 * math.sin(i / 1.9)) for i in range(140)]
    stroke(pg, 'mesh', '#000000', pts2, size=0.82, opacity=0.6, taper=0, catch=catch)
    pts3 = [(600 + 260 * math.cos(i / 9.0), 900 + 140 * math.sin(i / 9.0)) for i in range(60)]
    stroke(pg, 'mesh', '#000000', pts3, size=0.6, opacity=0.6, taper=0, catch=catch)

def shoot(url, out, catch):
    run.URL = url
    with sync_playwright() as pw:
        b, ctx, pg, errs = run.phone(pw)
        pg.evaluate("indexedDB.deleteDatabase('crudus-lux')")
        scene(pg, catch); pg.wait_for_timeout(200)
        pg.evaluate("""(() => { const c = __app.picture('whole piece', 'as drawn'); window.__png = c.toDataURL('image/png'); })()""")
        open(out, 'wb').write(base64.b64decode(pg.evaluate('__png').split(',')[1]))
        n = pg.evaluate("__app.piece.ops.filter(o => o.tool === 'mesh').map(o => o.strands ? o.strands.length / 8 : -1)")
        print(out, n, [e for e in errs if 'error' in e.lower() or 'warn' in e.lower()][:5])
        b.close()

if __name__ == '__main__':
    shoot(sys.argv[1], sys.argv[2], float(sys.argv[3]))
