"""The blend brush blends (α0.9, his words, 30 Dec: "need it to blend not blur"). Every line draws a real case in the app and
measures the picture. With the folder of an α0.8 build as the argument it also proves that old lines and every other pen are
unchanged (git worktree add /tmp/cul_old 25c0480). Run: python3 tools/blend_check.py [/tmp/cul_old]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run
from localserve import serve
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = []
W, H = 1206, 2144

def line(what, ok, note=''):
    OUT.append({'what': what, 'result': 'PASS' if ok else 'FAIL', 'note': str(note)})
    print('PASS' if ok else 'FAIL', what, ' ·', note, flush=True)

HAND = """(() => { const A = __app; A.saveNow = async () => {}; A.scheduleSave = () => {};
  window.pen = (tool, col, set, pts, o = {}) => { A.piece.tool = tool; if (col) A.piece.color = col; Object.assign(A.settings(tool), set);
    let t = performance.now(); A.startStroke(pts[0][0], pts[0][1], t);
    if (o.old) delete A.live.wet;
    for (const p of pts.slice(1)) { A.addPoint(p[0], p[1], t += 8); if (o.frames && Math.random() < 0.3) A.frame(t); }
    if (o.hold) { A.frame(t); return; } A.endStroke(false); };
  window.ln = (x0, y0, x1, y1, n = 60) => Array.from({ length: n + 1 }, (_, k) => [x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  window.rect = (x0, y0, x1, y1, col, opacity = 1) => { const p = []; let d = 1; for (let y = y0; y <= y1; y += 18) {
      p.push(...(d > 0 ? ln(x0, y, x1, y, 12) : ln(x1, y, x0, y, 12))); d = -d; } pen('pencil', col, { size: 0.8, softness: 0, opacity }, p); };
  window.wipe = () => { while (A.piece.ops.length) A.undo(); };
  window.layerPx = () => { const gl = A.r.gl, p = new Float32Array(1206 * 2144 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, A.layer(A.piece.active).t.fb);
    gl.readPixels(0, 0, 1206, 2144, gl.RGBA, gl.FLOAT, p); return p; };
  window.compPx = () => { const gl = A.r.gl, p = new Float32Array(1206 * 2144 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, A.r.comp.fb);
    gl.readPixels(0, 0, 1206, 2144, gl.RGBA, gl.FLOAT, p); return p; };
  window.px = (p, x, y) => { const i = ((2143 - y) * 1206 + x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; };
  window.far = (a, b, k = 4) => { let m = 0; for (let i = 0; i < a.length; i++) if (i % 4 < k) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
  window.hash = p => { const u = new Uint32Array(p.buffer); let h = 2166136261; for (const v of u) h = Math.imul(h ^ v, 16777619); return h >>> 0; };
})()"""
B = "{ size: 1, softness: 0.7, opacity: 0.85 }"

def paint(pg):
    ev = pg.evaluate
    # blue and red side by side, a pass down the seam, a pass down the outer edge
    r = ev(f"""(() => {{ rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69'); const a = layerPx();
      pen('blend', 0, {B}, ln(585, 520, 585, 1200)); const b = layerPx(); pen('blend', 0, {B}, ln(1048, 520, 1048, 1200)); const c = layerPx();
      let empty = 0, cover = 0, light = 0;
      for (let i = 0; i < a.length; i += 4) {{ if (a[i + 3] === 0) empty = Math.max(empty, b[i + 3], c[i + 3]); cover = Math.max(cover, a[i + 3] - c[i + 3]); }}
      const row = []; for (let x = 400; x < 780; x++) row.push(px(b, x, 860));
      const col = []; for (let y = 760; y < 960; y++) col.push(px(b, 560, y));
      return {{ empty, cover, row, col, edge: far(b, c) }}; }})()""")
    lo, hi = r['row'][0][0], r['row'][-1][0]
    t = [(p[0] - lo) / (hi - lo) for p in r['row']]
    wide = sum(0.05 < v < 0.95 for v in t)
    line('one pass over two colours: a gradient at least three quarters of the brush wide', wide >= 180, f'{wide} of 240 story px')
    line('it only ever goes from one colour to the other, no step and no grain', all(b >= a - 0.004 for a, b in zip(t, t[1:])) and max(b - a for a, b in zip(t, t[1:])) < 0.03, f'biggest step {max(b - a for a, b in zip(t, t[1:])):.3f}')
    line('never darker on the way: nothing empty is mixed in', min(p[3] for p in r['row']) > 0.995, f"cover at least {min(p[3] for p in r['row']):.3f}")
    grain = max(abs(a[c] - b[c]) for a, b in zip(r['col'], r['col'][1:]) for c in range(3))
    line('along the seam it is even', grain < 0.01, f'biggest step {grain:.4f}')
    line('the outer edge, brushed over: no pixel loses cover', r['cover'] < 0.003, f"{r['cover']:.4f}")
    ev('wipe()')
    r = ev(f"""(() => {{ rect(300, 600, 900, 1100, '#4a8cff'); const a = layerPx(); pen('blend', 0, {B}, ln(948, 560, 948, 1150)); pen('blend', 0, {B}, ln(250, 552, 950, 552));
      const once = far(a, layerPx()); for (let k = 0; k < 10; k++) pen('blend', 0, {B}, ln(948, 560, 948, 1150)); return [once, far(a, layerPx())]; }})()""")
    line('one colour alone, edges and all: brushing it changes nothing an eye or a screen can show, ten passes included', r[0] < 0.0079 and r[1] < 0.0157, f'biggest change {r[0] * 255:.1f} of 255 after one pass, {r[1] * 255:.1f} after eleven')
    r = ev(f"(() => {{ wipe(); const a = layerPx(); pen('blend', 0, {B}, ln(300, 300, 900, 900)); return far(a, layerPx()); }})()")
    line('on an empty layer it lays nothing', r == 0, r)
    slits(pg)
    off(pg)
    carry(pg)

def slits(pg):
    r = pg.evaluate(f"""(() => {{ wipe(); rect(200, 560, 560, 1160, '#4a8cff'); rect(643, 560, 1000, 1160, '#d12d69'); const least = a => {{ let m = 9; for (let x = 560; x < 700; x++) m = Math.min(m, px(a, x, 860)[3]); return m; }};
      const before = least(layerPx()); pen('blend', 0, {B}, ln(611, 520, 611, 1200)); pen('blend', 0, {B}, ln(611, 520, 611, 1200)); return [before, least(layerPx())]; }})()""")
    line('a hairline gap between two colours closes', r[0] < 0.5 and r[1] > 0.9, f'cover in the gap {r[0]:.2f} -> {r[1]:.2f}')
    r = pg.evaluate(f"""(() => {{ wipe(); rect(200, 560, 520, 1160, '#4a8cff'); rect(700, 560, 1000, 1160, '#d12d69'); pen('blend', 0, {B}, ln(610, 520, 610, 1200)); return px(layerPx(), 610, 860)[3]; }})()""")
    line('a gap he can see stays a gap', r == 0, r)

def off(pg):
    r = pg.evaluate(f"""(() => {{ const out = []; for (const by of [0, 20, 36, 46]) {{ wipe(); rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69');
      pen('blend', 0, {{ size: 0.82, softness: 0.7, opacity: 0.85 }}, ln(571 - by, 520, 571 - by, 1200)); const p = layerPx(); let m = 0; for (let x = 480; x < 700; x++) m = Math.max(m, Math.abs(px(p, x, 860)[0] - px(p, x - 1, 860)[0])); out.push(m); }} return out; }})()""")
    line('a hand that runs beside the edge, not dead on it, leaves no hard line either (0, 20 and 36 px off, a brush of 44; at 46, past its size, the line is still softened from 0.55)', max(r[:3]) < 0.03 and r[3] < 0.2, [round(v, 3) for v in r])

def carry(pg):
    r = pg.evaluate(f"""(() => {{ wipe(); rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69'); const a = layerPx();
      pen('blend', 0, {{ size: 0.85, softness: 0.7, opacity: 0.85 }}, ln(400, 860, 900, 860)); const b = layerPx();
      const at = (p, x) => px(p, x, 860)[2]; return [at(b, 623) - at(a, 623), at(a, 519) - at(b, 519)]; }})()""")
    line('dragged across, the colour comes along with the hand', r[0] > 0.15 and r[0] > 3 * r[1], f'one brush radius past the meeting line {r[0]:.2f} more blue; as far before it {r[1]:.2f} less')
    r = pg.evaluate("""(() => { wipe(); pen('glow', '#4a8cff', { size: 0.8, softness: 0.45, opacity: 0.85 }, ln(300, 600, 600, 600)); pen('glow', '#d12d69', {}, ln(600, 600, 900, 600));
      const a = layerPx(); pen('blend', 0, { size: 0.9, softness: 0.7, opacity: 0.85 }, ln(450, 600, 750, 600)); const b = layerPx(); let m = 0, n = 0; for (let i = 0; i < a.length; i++) { m = Math.max(m, a[i]); n = Math.max(n, b[i]); if (Number.isNaN(b[i])) return ['nan']; }
      return [m, n, far(a, b)]; })()""")
    line('light blends too, and never gets brighter than it was', len(r) == 3 and r[1] <= r[0] + 0.01 and r[2] > 0.05, r)

def glows(pg):
    r = pg.evaluate(f"""(() => {{ const out = []; const flat = (x0, x1, c) => {{ for (let y = 600; y <= 1000; y += 14) pen('glow', c, {{ size: 0.7, softness: 0.45, opacity: 0.85 }}, ln(x0, y, x1, y)); }};
      const least = () => {{ const a = layerPx(); let m = 9; for (let x = 480; x < 720; x++) {{ const c = px(a, x, 800); m = Math.min(m, Math.max(c[0], c[1], c[2], c[3])); }} return m; }};
      for (const two of ['glow', 'pencil']) {{ wipe(); flat(300, 600, '#0000ff'); if (two === 'glow') flat(600, 900, '#ff0000'); else rect(639, 600, 900, 1000, '#d12d69');
        const cover = p => {{ let s = 0; for (let x = 640; x < 860; x++) s += px(p, x, 800)[3]; return s / 220; }};
        const a = layerPx(), was = least(); for (let k = 0; k < 3; k++) pen('blend', 0, {B}, ln(600, 560, 600, 1040)); out.push([was, least(), cover(a), cover(layerPx())]); }} return out; }})()""")
    line('two lights of different colours, three passes: no dark trench between them', r[0][1] >= min(1, r[0][0]) * 0.9, r[0])
    line('a pencil beside light, three passes: no dark trench, and the pencil stays as solid', r[1][1] >= min(1, r[1][0]) * 0.9 and r[1][3] >= r[1][2] - 0.002, r[1])

def same(pg):
    ev = pg.evaluate
    r = ev("""(() => { const out = {}; wipe(); rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69');
      const zig = []; for (let k = 0; k < 400; k++) zig.push([600 + 260 * Math.sin(k / 23), 540 + k * 1.6]);
      for (const size of [0.45, 0.78, 1]) { const a0 = layerPx(); __app.r.compose(__app.piece.layers, __app.bgColor()); pen('blend', 0, { size, softness: 0.7, opacity: 0.85 }, zig, { frames: true, hold: true }); const live = compPx(); __app.endStroke(false);
        __app.r.compose(__app.piece.layers, __app.bgColor()); const laid = compPx(); const a = hash(layerPx()); __app.undo(); const back = far(a0, layerPx()); __app.redo(); out[size] = [far(live, laid, 3), back, a === hash(layerPx())]; }
      return out; })()""")
    line('what he sees under his hand is what is laid when he lifts, at three sizes', max(v[0] for v in r.values()) < 0.02, {k: round(v[0], 4) for k, v in r.items()})
    line('undo gives back the very picture before it, redo the very same blend', all(v[1] == 0 and v[2] for v in r.values()), r)
    r = ev("""(async () => { const K = await import('./js/keep.js'); const p = JSON.parse(JSON.stringify(__app.plain())), a = hash(layerPx()); const s = K.sound(p);
      __app.replace(s.piece); const b = hash(layerPx()); return [a === b, p.v, s.left, s.mended]; })()""")
    line('kept and opened again: the same picture, and the piece says an older app cannot draw it', r == [True, 4, 0, 0], r)
    r = ev("""(() => { wipe(); rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69'); const a = layerPx(); const s = { softness: 0.7, opacity: 0.85 };
      pen('blend', 0, { ...s, size: 0 }, ln(300, 600, 900, 1100)); pen('blend', 0, { ...s, size: 1 }, [[585, 860]]); const tap = Math.abs(px(layerPx(), 585, 860)[0] - px(a, 585, 860)[0]) + Math.abs(px(layerPx(), 560, 860)[0] - px(a, 560, 860)[0]);
      pen('blend', 0, { ...s, size: 1 }, ln(5, 5, 1200, 5)); pen('blend', 0, { ...s, size: 1 }, ln(1204, 100, 1204, 2140)); pen('blend', 0, { ...s, size: 1 }, ln(-80, 2143, 1300, 2143));
      return [tap, __app.r.gl.getError()]; })()""")
    line('a tap blends; the thinnest line and lines along the picture\'s edges do no harm', r[0] > 0.02 and r[1] == 0, r)
    ev("wipe()")

def against(p, pg, old):
    """every other pen, and a blend line kept by α0.8, on both builds"""
    b = p.chromium.launch(args=run.ARGS)
    ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
    serve(ctx, old)
    was = ctx.new_page()
    was.goto(run.URL)
    was.wait_for_selector('body[data-ready]', timeout=20000)
    was.evaluate(HAND)
    draw = """(() => { let q = 7; const keep = Math.random; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647; const out = {}; wipe();
      const wave = []; for (let k = 0; k < 120; k++) wave.push([200 + 6 * k, 860 + 160 * Math.sin(k / 14)]);
      rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69'); out.ground = hash(layerPx());
      for (const [t, s] of [['glow', { size: 0.6, softness: 0.45, opacity: 0.85 }], ['mesh', { size: 0.749, opacity: 0.6, catch: 0.5 }], ['shadow', { size: 0.7, softness: 0.35, opacity: 0.8 }], ['eraser', { size: 0.5, softness: 0.2, opacity: 1 }], ['pencil', { size: 0.4, softness: 0.3, opacity: 0.7 }]]) {
        pen(t, '#ffd64a', s, wave); out[t] = hash(layerPx()); }
      pen('blend', 0, { size: 0.9, softness: 0.7, opacity: 0.85 }, wave, { old: true }); out['an old blend line'] = hash(layerPx()); Math.random = keep; return out; })()"""
    a, c = was.evaluate(draw), pg.evaluate(draw)
    line('every other pen, and a blend line from before, to the last bit as in α0.8', a == c, [k for k in a if a[k] != c[k]] or f'{len(a)} pictures the same')
    b.close()

def older(p, old):
    """a piece with the new paint, opened by the α0.8 app: it says so and leaves it alone; the new app still has it whole"""
    b = p.chromium.launch(args=run.ARGS)
    ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
    said, seen = '', []
    for root in (run.ROOT, old, run.ROOT):
        ctx.unroute_all()
        serve(ctx, root)
        pg = ctx.new_page()
        pg.goto(run.URL)
        pg.wait_for_selector('body[data-ready]', timeout=20000)
        if root == old:
            said = pg.evaluate("(__app.keep.words() || ['nothing'])[0]")
            pg.evaluate("(async () => { const t = performance.now(); __app.startStroke(200, 300, t); __app.addPoint(900, 300, t + 9); __app.endStroke(false); await __app.saveNow(true); })()")
        else:
            if not seen:
                pg.evaluate(HAND.replace('A.saveNow = async () => {}; A.scheduleSave = () => {};', ''))
                pg.evaluate(f"rect(200, 560, 560, 1160, '#4a8cff'); rect(610, 560, 1000, 1160, '#d12d69'); pen('blend', 0, {B}, ln(585, 520, 585, 1200))")
                pg.evaluate("(async () => { __app.keep.changes++; await __app.saveNow(true); })()")
            seen.append(pg.evaluate("[__app.piece.ops.length, __app.snapshot() && 0, __app.hash()]"))
        pg.close()
    line('an α0.8 app opened on a piece with the new paint says so and never saves over it', 'newer version' in said and seen[0] == seen[1], [said, seen])
    b.close()

def preview(pg):
    pg.evaluate("wipe()")
    r = pg.evaluate("""(async () => { const S = await import('./js/swash.js'), A = __app, w = 900, h = 300; const list = S.preview('blend', { size: 0.78, softness: 0.7, opacity: 0.85 }, '#d12d69', w, h, A);
      const px = A.r.sample(list, w, h), row = []; for (let x = 0; x < w; x++) row.push(px[(150 * w + x) * 4]); const on = row.slice(330, 570); return [list[2].wet, Math.max(...on.slice(1).map((v, i) => Math.abs(v - on[i])))]; })()""")
    line('over the strings the brush shows its own blend', r[0] == 1 and r[1] < 40, r)

if __name__ == '__main__':
    with sync_playwright() as p:
        b, ctx, pg, errs = run.phone(p)
        pg.evaluate(HAND)
        paint(pg)
        glows(pg)
        same(pg)
        preview(pg)
        if len(sys.argv) > 1:
            against(p, pg, sys.argv[1])
            older(p, sys.argv[1])
        bad = [e for e in errs if 'ReadPixels' not in e]
        line('no errors on the page', not bad, bad[:3])
        b.close()
    json.dump(OUT, open(os.path.join(HERE, 'blend_check_results.json'), 'w'), ensure_ascii=False, indent=1)
    n = sum(o['result'] == 'FAIL' for o in OUT)
    print(len(OUT) - n, 'PASS', n, 'FAIL')
    sys.exit(1 if n else 0)
