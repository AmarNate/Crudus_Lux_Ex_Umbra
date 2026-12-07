"""Picture sheets for α0.1: the real app at iPhone 16 Pro size, a small piece drawn in it with every tool."""
import sys, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run import phone
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

def ring(cx, cy, rx, ry, n=48, a0=0, a1=360):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

def stroke(pg, tool, color, pts, **k):
    js = f"""(() => {{ const a = __app; a.piece.tool = '{tool}'; a.piece.color = '{color}';
      Object.assign(a.piece.tools['{tool}'], {k});
      const P = {[list(p) for p in pts]};
      a.startStroke(P[0][0], P[0][1], 0); for (let i = 1; i < P.length; i++) a.addPoint(P[i][0], P[i][1], i * 16); a.endStroke(false); }})()"""
    pg.evaluate(js.replace("'", "'"))

def piece(pg):
    pg.evaluate("__app.setBackground('black')")
    # the eye: a socket of shadow, light pooling inward red → gold → pale, a teal pupil, a catchlight
    stroke(pg, 'glow', '#eb4856', ring(600, 760, 230, 120), size=0.702, softness=0.55, opacity=0.9)
    stroke(pg, 'glow', '#f6ca5b', ring(600, 760, 150, 78), size=0.647, softness=0.4, opacity=0.9)
    stroke(pg, 'glow', '#ffd64a', ring(600, 760, 80, 44, 36), size=0.608, softness=0.3, opacity=0.85)
    stroke(pg, 'glow', '#63b8be', ring(600, 760, 26, 26, 24), size=0.608, softness=0.2, opacity=1)
    stroke(pg, 'glow', '#ffffff', ring(600, 760, 40, 40, 12, 200, 290), size=0.451, softness=0.1, opacity=0.9)
    # the brow ridge hooking over it, caught in a little red
    stroke(pg, 'shadow', '#000000', [(330, 560), (480, 520), (650, 515), (840, 560), (900, 620)], size=0.765, softness=0.15, opacity=1)
    stroke(pg, 'glow', '#ac3827', [(360, 575), (500, 548), (650, 545), (820, 585)], size=0.49, softness=0.3, opacity=0.8)
    # the nose in contour: lit side, meshed tip, shadow side, two purple half-circle nostrils
    stroke(pg, 'glow', '#4a8cff', [(560, 1000), (540, 1180), (520, 1330), (560, 1420)], size=0.608, softness=0.5, opacity=0.9)
    stroke(pg, 'mesh', '#476368', [(520, 1300), (640, 1300), (540, 1360), (660, 1380)], size=0.765, opacity=0.35)
    stroke(pg, 'shadow', '#000000', [(700, 1020), (720, 1200), (740, 1350)], size=0.702, softness=0.8, opacity=0.9)
    stroke(pg, 'glow', '#9b5cff', ring(540, 1440, 34, 20, 16, 180, 360), size=0.514, softness=0.25, opacity=0.9)
    stroke(pg, 'glow', '#9b5cff', ring(660, 1440, 34, 20, 16, 180, 360), size=0.514, softness=0.25, opacity=0.9)
    # the mouth: a hard-edged lip, jagged teeth half lost in haze, core light behind them
    stroke(pg, 'glow', '#d67ac8', [(250, 1700), (950, 1640)], size=0.961, softness=1.0, opacity=0.55)
    teeth = [(260, 1660), (320, 1760), (380, 1650), (440, 1770), (500, 1640), (560, 1765), (620, 1635), (680, 1760), (740, 1630), (800, 1750), (860, 1625), (930, 1735)]
    stroke(pg, 'pencil', '#cae9ef', teeth, size=0.435, opacity=0.55)
    stroke(pg, 'shadow', '#000000', [(220, 1820), (600, 1860), (980, 1780)], size=0.843, softness=0.0, opacity=1)
    stroke(pg, 'mesh', '#263c40', [(240, 1620), (960, 1600), (300, 1720), (950, 1700)], size=0.843, opacity=0.25)
    pg.evaluate("__app.piece.tool = 'glow'; __app.piece.color = '#d12d69'; __app.ui.setMode('rest'); __app.changed(false)")

if __name__ == '__main__':
    out = '/home/claude/cl/shots_app'
    import os; os.makedirs(out, exist_ok=True)
    with sync_playwright() as pw:
        b, ctx, pg, errs = phone(pw)
        pg.evaluate("indexedDB.deleteDatabase('crudus-lux')")
        piece(pg); pg.wait_for_timeout(300)
        shots = [('rest', "__app.ui.setMode('rest')"), ('strings', "__app.ui.setMode('strings')"), ('colours', "__app.ui.setMode('colours')"),
                 ('ramp', "__app.ui.setMode('ramp', { rampBase: '#63b8be' })"), ('layers', "__app.ui.setMode('layers')"), ('save', "__app.ui.setMode('save')"),
                 ('guide', "__app.ui.page = 'lux'; __app.ui.setMode('guide')"),
                 ('layers_dusk', "__app.ui.tone = 'dusk'; __app.ui.applyTone(); __app.ui.setMode('layers')")]
        for name, js in shots:
            pg.evaluate(js); pg.wait_for_timeout(250); pg.screenshot(path=f'{out}/{name}.png')
        pg.evaluate("__app.ui.tone = 'deep'; __app.ui.applyTone(); __app.ui.setMode('rest')")
        # the saved file itself, at full size
        pg.evaluate("""(() => { const c = __app.picture('whole piece', 'as drawn'); window.__png = c.toDataURL('image/png'); })()""")
        import base64
        open(f'{out}/saved_piece.png', 'wb').write(base64.b64decode(pg.evaluate('__png').split(',')[1]))
        print([e for e in errs if 'ReadPixels' not in e])
        b.close()
