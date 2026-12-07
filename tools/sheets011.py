"""α0.1.1 picture sheets: neon, mesh (plain and catch, before), the scoop, the strings."""
import sys, base64, math
sys.path.insert(0, '/home/claude/cl/tools')
import run
from playwright.sync_api import sync_playwright
from neon import stroke, neon
from PIL import Image, ImageDraw, ImageFont
OUT = '/home/claude/cl/sheets011'
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 34)
FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 26)

def column(pg, catch):
    """his technique with our pens: a white neon column, a pink neon slash, its colour scooped and laid round it
    with a see-through pencil, then black mesh scribbled over the light"""
    pg.evaluate("__app.setBackground('black')")
    stroke(pg, 'glow', '#ffffff', [(600, 300 + i * 20) for i in range(45)], size=0.86, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'glow', '#d12d69', [(150 + i * 22, 1500 - i * 14) for i in range(42)], size=0.66, softness=0.45, opacity=0.85, taper=0)
    stroke(pg, 'pencil', '#d12d69', [(140 + i * 22, 1500 - i * 14 + 50 * math.sin(i * 1.7)) for i in range(42)], size=0.82, opacity=0.28, taper=0)
    stroke(pg, 'glow', '#4397ef', [(100 + i * 25, 1850 + 40 * math.sin(i / 4)) for i in range(42)], size=0.8, softness=0.45, opacity=0.85, taper=0)
    pts = [(600 + 95 * math.sin(i / 1.3) * math.cos(i / 9), 280 + i * 7.5) for i in range(130)]
    stroke(pg, 'mesh', '#000000', pts, size=0.72, opacity=0.6, taper=0, catch=catch)
    pts = [(160 + i * 21 + 30 * math.sin(i * 1.9), 1490 - i * 13.5 + 40 * math.cos(i * 1.4)) for i in range(42)]
    stroke(pg, 'mesh', '#000000', pts, size=0.66, opacity=0.6, taper=0, catch=catch)
    pts = [(90 + i * 13, 1850 + 40 * math.sin(i / 7.7) + 35 * math.sin(i * 1.3)) for i in range(80)]
    stroke(pg, 'mesh', '#000000', pts, size=0.8, opacity=0.6, taper=0, catch=catch)

def save_pic(pg, path):
    pg.evaluate("""(() => { const c = __app.picture('whole piece', 'as drawn'); window.__png = c.toDataURL('image/png'); })()""")
    open(path, 'wb').write(base64.b64decode(pg.evaluate('__png').split(',')[1]))

def run_scene(url, fn, path, *args):
    run.URL = url
    with sync_playwright() as pw:
        b, ctx, pg, errs = run.phone(pw)
        pg.evaluate("indexedDB.deleteDatabase('crudus-lux')")
        fn(pg, *args); pg.wait_for_timeout(200); save_pic(pg, path); b.close()

def screens(url):
    run.URL = url
    with sync_playwright() as pw:
        b, ctx, pg, errs = run.phone(pw)
        pg.evaluate("indexedDB.deleteDatabase('crudus-lux')")
        column(pg, 0)
        pg.evaluate("__app.piece.tool = 'glow'; __app.piece.color = '#ffd64a'; __app.ui.setMode('colours')"); pg.wait_for_timeout(250)
        pg.screenshot(path=f'{OUT}/sc_colours.png')
        pg.evaluate("__app.undo(); __app.undo(); __app.undo(); __app.ui.setMode('scoop')"); pg.wait_for_timeout(200)
        f = pg.evaluate('__app.ui.frame'); k = f['w'] / 1206
        # touch the pink neon's edge
        x, y = f["x"] + 829 * k, f["y"] + 1088 * k
        pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/sc_scoop.png')
        pg.mouse.up(); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/sc_took.png')
        print('took', pg.evaluate('__app.piece.color'))
        pg.evaluate("__app.redo(); __app.redo(); __app.redo()")
        pg.evaluate("__app.piece.tool = 'mesh'; __app.ui.setMode('strings')"); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/sc_mesh_strings.png')
        pg.evaluate("__app.piece.tool = 'glow'; __app.piece.tools.glow.size = 0.8; __app.ui.setMode('strings')"); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/sc_glow_strings.png')
        pg.evaluate("__app.ui.setMode('rest')"); pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/sc_rest.png')
        print([e for e in errs if 'pageerror' in e])
        b.close()

def sheet(panels, labels, title, path, w=600):
    ims = [Image.open(p).convert('RGB') if isinstance(p, str) else p for p in panels]
    ims = [im.resize((w, int(im.height * w / im.width))) for im in ims]
    h = max(im.height for im in ims)
    S = Image.new('RGB', (w * len(ims) + 30 * (len(ims) + 1), h + 150), (6, 12, 14))
    d = ImageDraw.Draw(S)
    d.text((30, 22), title, font=F, fill=(143, 201, 206))
    for i, (im, lab) in enumerate(zip(ims, labels)):
        x = 30 + i * (w + 30)
        S.paste(im, (x, 120)); d.text((x, 80), lab, font=FS, fill=(169, 207, 211))
    S.save(path, quality=88)

if __name__ == '__main__':
    NEW, OLD = 'http://localhost:8765/', 'http://localhost:8766/'
    run_scene(OLD, neon, f'{OUT}/neon_before.png'); run_scene(NEW, neon, f'{OUT}/neon_after.png')
    run_scene(OLD, column, f'{OUT}/col_before.png', 0)
    run_scene(NEW, column, f'{OUT}/col_plain.png', 0); run_scene(NEW, column, f'{OUT}/col_catch.png', 0.6)
    screens(NEW)
    ig = Image.open('/mnt/user-data/uploads/eef3ecf2-image.png').convert('RGB').crop((800, 380, 1206, 1700))
    sheet([ig, f'{OUT}/neon_before.png', f'{OUT}/neon_after.png'], ['IG neon (yours)', 'α0.1 glow', 'α0.1.1 neon'],
          'Neon: hair · thin · default · big · bigger · max, and a pink/blue crossing', f'{OUT}/sheet1_neon.jpg', 520)
    sheet([f'{OUT}/col_before.png', f'{OUT}/col_plain.png', f'{OUT}/col_catch.png'], ['α0.1 mesh', 'web, plain (catch 0)', 'web, catch 0.6'],
          'Your technique with our pens: neon, scooped pencil pool, black mesh over the light', f'{OUT}/sheet2_mesh.jpg', 520)
    sheet([f'{OUT}/sc_colours.png', f'{OUT}/sc_scoop.png', f'{OUT}/sc_took.png'], ['the drop in the pool', 'touch: the drop shows the colour', 'lift: the pen holds it'],
          'The scoop', f'{OUT}/sheet3_scoop.jpg', 420)
    sheet([f'{OUT}/sc_glow_strings.png', f'{OUT}/sc_mesh_strings.png'], ['neon strings, its new dab', 'mesh strings, its web dab'],
          'Strings', f'{OUT}/sheet4_strings.jpg', 420)
