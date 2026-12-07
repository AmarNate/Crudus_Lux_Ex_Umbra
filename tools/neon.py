"""Neon strip: the glow pen at hair, small, mid, big and max size, pink and blue, crossing; on black."""
import sys, base64
sys.path.insert(0, '/home/claude/cl/tools')
import run
from playwright.sync_api import sync_playwright
from PIL import Image

def stroke(pg, tool, color, pts, **k):
    pg.evaluate(f"""(() => {{ const a = __app; a.piece.tool = '{tool}'; a.piece.color = '{color}';
      Object.assign(a.piece.tools['{tool}'], {k});
      const P = {[list(p) for p in pts]};
      a.startStroke(P[0][0], P[0][1], 0); for (let i = 1; i < P.length; i++) a.addPoint(P[i][0], P[i][1], i * 16); a.endStroke(false); }})()""")

def neon(pg):
    pg.evaluate("__app.setBackground('black')")
    for i, (sz, y) in enumerate([(0.0, 150), (0.3, 300), (0.529, 480), (0.75, 720), (0.9, 1010), (1.0, 1420)]):
        stroke(pg, 'glow', '#d12d69', [(120 + j * 60, y + (j % 2) * 10) for j in range(17)], size=sz, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'glow', '#4397ef', [(200, 1850), (1000, 1700)], size=0.75, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'glow', '#d12d69', [(200, 1700), (1000, 1880)], size=0.75, softness=0.45, opacity=0.85, taper=0)

def shoot(url, out):
    run.URL = url
    with sync_playwright() as pw:
        b, ctx, pg, errs = run.phone(pw)
        pg.evaluate("indexedDB.deleteDatabase('crudus-lux')")
        neon(pg); pg.wait_for_timeout(200)
        pg.evaluate("""(() => { const c = __app.picture('whole piece', 'as drawn'); window.__png = c.toDataURL('image/png'); })()""")
        open(out, 'wb').write(base64.b64decode(pg.evaluate('__png').split(',')[1]))
        print(out, [e for e in errs if 'error' in e][:5])
        b.close()

if __name__ == '__main__':
    shoot(sys.argv[1], sys.argv[2])
