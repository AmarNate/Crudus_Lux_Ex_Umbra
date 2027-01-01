"""The photo he draws over (α1.1): every line is used for real and its result read from the picture, the store or the saved file.
Run:  python3 tools/photo_check.py   (CUL_ROOT=<folder> checks another copy)"""
import io, json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from playwright.sync_api import sync_playwright
import keep_check as K
from keep_check import Phone, line
from run import ARGS, ROOT
from localserve import serve

DIR = tempfile.mkdtemp()
RED, BLUE, GREEN, GREY = (230, 30, 30), (30, 40, 230), (30, 200, 60), (120, 120, 120)


def photo(name, w, h, exif=None):
    """four flat quarters, so a place on it is known by its colour: red, green over grey, blue"""
    im = Image.new('RGB', (w, h))
    for x, y, c in ((0, 0, RED), (1, 0, GREEN), (0, 1, GREY), (1, 1, BLUE)):
        im.paste(c, (x * w // 2, y * h // 2, w if x else w // 2, h if y else h // 2))
    f = os.path.join(DIR, name)
    im.save(f, quality=95, **({'exif': exif} if exif else {}))
    return f


def near(a, b, by=14): return all(abs(x - y) <= by for x, y in zip(a, b))
def dim(c, k): return tuple(round(v * k) for v in c)


SEEN = """(() => { const A = __app; A.r.compose(A.piece.layers, A.bgColor(), { photo: A.under() }); A._snap = A.r.readPicture(false); A.changed(false); })()"""


def hold(t, hit):
    x, y = t.at(hit)
    t.down(1, x, y)
    t.wait(700)
    t.up(1)


def px(t, x, y):
    return t.ev(f'__app.px({x}, {y})')[:3]


def seen(t, *spots):
    t.ev(SEEN)
    return [px(t, *s) for s in spots]


def bring(t, f):
    old = t.ev('__app.photo.here && __app.photo.here.id')
    t.pg.set_input_files('#photo-in', f)
    t.pg.wait_for_function('(o) => (__app.photo.here && __app.photo.here.id !== o && !__app.photo.busy) || (!__app.photo.busy && __app.photo.word)', arg=old, timeout=20000)
    t.wait(500)


def saved(t, mode):
    url = t.ev(f"(() => {{ const c = __app.picture('whole piece', '{mode}', 'green'); return c.toDataURL('image/png'); }})()")
    import base64
    return Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')


def main():
    p34, land, p916 = photo('a.jpg', 3000, 4000), photo('b.jpg', 4000, 3000), photo('c.png', 1206, 2144)
    ex = Image.Exif()
    ex[274] = 6
    side = photo('d.jpg', 1600, 1200, ex)
    bad = os.path.join(DIR, 'bad.jpg')
    open(bad, 'w').write('not a photo')
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
        serve(ctx, ROOT)
        t = Phone(ctx)
        words = lambda: t.ev("document.getElementById('panel').innerText")
        line('until he has used it, the frame at the top says what it is', t.pg.locator('[data-word="photo"]').count() == 1)
        t.tap('photo')
        t.wait(200)
        line('tapped, it says what it does and offers one thing: choose a photo', 'choose a photo' in words() and t.pg.locator('#panel [data-hit]').count() == 1, words()[:60])
        with t.pg.expect_file_chooser(timeout=4000) as fc:
            t.pg.locator('[data-hit="photo-pick"]').click()
        line('"choose a photo" opens the phone\'s own picker, for pictures', fc.value is not None and t.ev("document.getElementById('photo-in').accept") == 'image/*')

        bring(t, p34)
        k = t.ev('__app.photo.look.show')
        top = (2144 - 1608) // 2
        a, c, d, e, out = seen(t, (200, top + 100), (1000, top + 100), (200, 2144 - top - 100), (1000, 2144 - top - 100), (600, top - 40))
        line('the whole photo lies in the middle, upright, as dim as the slide says', near(a, dim(RED, k)) and near(c, dim(GREEN, k)) and near(d, dim(GREY, k)) and near(e, dim(BLUE, k)) and near(out, (0, 0, 0), 2), [a, c, d, e, out])
        line('the frame is lit, and its word is gone for good', t.ev("__app.ui.scene.lamps.find(l => l.id === 'photo').on") is True and t.ev("__app.ui.opts.getSetting('photo-met')") is True)
        t.pg.locator('[data-hit="photo-fill"]').click()
        a, c = seen(t, (60, 60), (1150, 60))
        line('fill: the photo covers the whole piece', near(a, dim(RED, k)) and near(c, dim(GREEN, k)), [a, c])
        t.pg.locator('[data-hit="photo-turn"]').click()
        a, c, d = seen(t, (60, 60), (1150, 60), (1150, 2080))
        line('turn: a quarter round, still filling', near(a, dim(GREY, k)) and near(c, dim(RED, k)) and near(d, dim(GREEN, k)), [a, c, d])
        t.pg.locator('[data-hit="photo-whole"]').click()
        a, c = seen(t, (300, 1072), (600, 300))
        line('whole: all of it in the piece, still turned', near(c, (0, 0, 0), 2) and not near(a, (0, 0, 0), 20), [a, c])
        for _ in range(3): t.pg.locator('[data-hit="photo-turn"]').click()
        line('four quarters and it is upright again', t.ev('__app.photo.look.a') == 0)

        r = t.pg.locator('[data-hit="photo-show"]').bounding_box()
        t.down(1, r['x'] + r['width'] / 2, r['y'] + 22)
        t.move(1, r['x'] + r['width'] - 3, r['y'] + 22)
        t.up(1)
        t.wait(60)
        a = seen(t, (200, top + 100))[0]
        line('slid all the way up, the photo is as bright as it was taken', t.ev('__app.photo.look.show') == 1 and near(a, RED), a)
        t.down(1, r['x'] + r['width'] / 2, r['y'] + 22)
        t.move(1, r['x'] - 30, r['y'] + 22)
        t.up(1)
        line('slid all the way down, it is still there', 0 < t.ev('__app.photo.look.show') < 0.1, t.ev('__app.photo.look.show'))
        # found by the cold review
        r = t.pg.locator('[data-hit="photo-show"]').bounding_box()
        t.down(1, r['x'] + r['width'] / 2, r['y'] + 22)
        t.ev('__app.ui.render()')
        t.move(1, r['x'] + r['width'] * 0.75, r['y'] + 22)
        mid = t.ev("[__app.photo.look.show, document.querySelector('#panel .photo-rod').style.getPropertyValue('--at')]")
        t.up(1)
        line('the menu drawn again under his finger: the slide goes on', 0.7 < mid[0] < 0.85 and 0.65 < float(mid[1]) < 0.85, mid)
        t.pg.locator('[data-hit="photo-hide"]').click()
        t.pg.locator('[data-hit="photo-show"]').focus()
        t.pg.keyboard.press('ArrowRight')
        line('slid by keys while it is out: it shows again, and its button says so', t.ev("[__app.photo.look.on, document.querySelector('[data-hit=\"photo-hide\"]').textContent, document.activeElement.className]") == [True, 'hide', 'photo-rod'])
        t.ev("__app.ui.pen = true; __app.photo.look.x = 0; __app.photo.look.y = 0")
        x, y = t.scr(500, 500)
        t.down(1, x, y, 4); t.move(1, x + 30, y, 4); t.move(1, x + 40, y, 60); t.move(1, x + 60, y + 30, 60); t.up(1); t.wait(40)
        line('pen mode: a contact that spreads into a hand puts the photo back and closes nothing', t.ev('[__app.photo.look.x, __app.photo.look.y, __app.ui.mode]') == [0, 0, 'photo'], t.ev('[__app.photo.look.x, __app.photo.look.y, __app.ui.mode]'))
        t.ev("__app.ui.pen = false; __app.ui.render()")
        t.down(1, x, y); t.move(1, x + 30, y)
        t.pg.set_viewport_size({'width': 874, 'height': 402}); t.wait(300)
        was = t.ev('__app.photo.look.x')
        t.move(1, x + 31, y); t.up(1)
        line('the phone turned with a finger on the photo: no jump', t.ev('__app.photo.look.x') == was)
        t.pg.set_viewport_size({'width': 402, 'height': 874}); t.wait(300)
        t.ev("__app.photo.look.x = 0; __app.photo.look.y = 0; __app.ui.setMode('photo')")
        t.ev('__app.photo.look.show = 0.5')

        ops = t.ev('__app.piece.ops.length')
        t.draw((600, 500), (700, 620))
        L = t.ev('__app.photo.look')
        line('one finger moves the photo, by as much as the finger went, and draws nothing', abs(L['x'] - 100) < 12 and abs(L['y'] - 120) < 12 and t.ev('__app.piece.ops.length') == ops, [L['x'], L['y']])
        (x0, y0), (x1, y1) = t.scr(400, 500), t.scr(800, 500)
        before = t.ev("(() => { const l = __app.photo.lie(true); return [l.x, l.y, l.w, l.a]; })()")
        t.down(1, x0, y0); t.down(2, x1, y1)
        for i in range(1, 9): t.move(1, x0 - 6 * i, y0); t.move(2, x1 + 6 * i, y1)
        t.up(1); t.up(2)
        after = t.ev("(() => { const l = __app.photo.lie(true); return [l.x, l.y, l.w, l.a]; })()")
        z = after[2] / before[2]
        want = 1 + 96 * (1206 / t.ev('__app.ui.frame.w')) / 400
        line('two fingers size it round the spot between them, and it stays straight', abs(z - want) < 0.03 and after[3] == 0 and abs(after[0] - (600 + z * (before[0] - 600))) < 4 and abs(after[1] - (500 + z * (before[1] - 500))) < 4, [round(z, 3), round(want, 3)])
        t.down(1, x0, y0); t.down(2, x1, y1)
        for i in range(1, 9): t.move(1, x0, y0 - 5 * i); t.move(2, x1, y1 + 5 * i)
        t.up(1); t.up(2)
        line('twisted, it turns with the fingers', 0.4 < t.ev('__app.photo.look.a') < 0.8, t.ev('__app.photo.look.a'))
        for _ in range(4): t.draw((600, 300), (600, 1400))
        for _ in range(4): t.draw((200, 400), (1100, 400))
        q = t.ev(SEEN + ", (() => { let n = 0; for (let x = 0; x < 1206; x += 20) for (let y = 0; y < 2144; y += 20) if (__app.px(x, y)[0] + __app.px(x, y)[1] + __app.px(x, y)[2] > 20) n++; return n; })()")
        line('pushed away over and over, some of it always stays in reach', q > 20, q)
        t.pg.locator('[data-hit="photo-whole"]').click()
        line('"whole" puts it back in the middle, straight', t.ev('[__app.photo.look.x, __app.photo.look.y, __app.photo.look.a, __app.photo.look.s]') == [0, 0, 0, 1])
        x, y = t.scr(600, 400)
        t.down(1, x, y); t.up(1); t.wait(60)
        line('a tap on the drawing goes back to drawing', t.ev('__app.ui.mode') == 'rest' and t.ev('__app.piece.ops.length') == ops)

        # drawing over it
        t.ev('__app.photo.look.show = 0.5; __app.piece.tool = "pencil"; __app.piece.color = "#ffd64a"; __app.piece.tools.pencil.size = 0.9; __app.ui.render()')
        t.draw((300, 700), (900, 700), up=False)
        live = t.ev("(() => { const A = __app; A.frame(performance.now()); return A.r.pick(600, 700).concat(A.r.pick(200, 400)); })()")
        t.up(1); t.wait(60)
        rest = t.ev("(() => { const A = __app; A.frame(performance.now()); return A.r.pick(600, 700).concat(A.r.pick(200, 400)); })()")
        line('the photo stays under the line while it is drawn, the same as after', near(live, rest, 1) and near(rest[3:], dim(RED, 0.5)), [live, rest])
        bare = t.ev("(() => { const A = __app; A.photo.look.on = false; A.frame(performance.now()); const c = A.r.pick(600, 700); A.photo.look.on = true; return c; })()")
        line('the pencil covers it, as it covers any ground', near(rest[:3], bare, 2), [rest[:3], bare])
        t.tap('core'); t.tap('scoop')
        x, y = t.scr(200, 400)
        t.down(1, x, y); t.move(1, x + 1, y); t.up(1); t.wait(60)
        got = t.ev('__app.piece.color')
        line('the scoop takes a colour out of the photo', near([int(got[i:i + 2], 16) for i in (1, 3, 5)], dim(RED, 0.5)), got)
        t.ev("__app.ui.setMode('rest')")

        # what is saved
        flat = lambda im, at: im.getpixel(at)
        clean = [flat(saved(t, m), (200, 400)) for m in ('as drawn', 'on black', 'see-through', 'key colour')]
        line('saved as drawn, on black, see-through or keyed: no photo in it', clean[0][:3] == (0, 0, 0) and clean[1][:3] == (0, 0, 0) and clean[2][3] == 0 and clean[3][1] > 200, clean)
        t.tap('save')
        t.pg.locator('[data-hit="save-on-the-photo"]').click()
        t.wait(200)
        both = Image.open(io.BytesIO(bytes(t.ev("__app.ui.ready.file.arrayBuffer().then(b => [...new Uint8Array(b)])")))).convert('RGB')
        line('"on the photo" saves the two together, as he sees them', both.size == (1206, 2144) and near(both.getpixel((200, 400)), dim(RED, 0.5)) and near(both.getpixel((600, 700)), rest[:3], 3), [both.getpixel((200, 400)), both.getpixel((600, 700))])
        t.ev("__app.ui.setMode('rest')")
        t.ev('__app.undo()'); t.wait(40)
        line('undo takes the line, never the photo', t.ev('__app.piece.ops.length') == ops and t.ev('!!__app.photo.here'))
        t.ev('__app.redo()')

        # out and back
        hold(t, 'photo')
        t.wait(80)
        a = seen(t, (200, 400))[0]
        line('held, the frame puts the photo out', near(a, (0, 0, 0), 1) and t.ev('__app.ui.mode') == 'rest', a)
        hold(t, 'photo')
        t.wait(80)
        line('held again, it is back', near(seen(t, (200, 400))[0], dim(RED, 0.5)))

        # kept
        t.ev('__app.photo.look.show = 0.3; __app.photo.look.x = 77; __app.photo.moved()')
        t.wait(1600)
        t.ev('__app.saveNow(true)'); t.wait(300)
        v = t.ev('__app.plain().v')
        t.reload(); t.pg.wait_for_function('!!__app.photo.here', timeout=8000)
        L = t.ev('__app.photo.look')
        line('opened again: the photo is there, where and as bright as he left it', L['show'] == 0.3 and L['x'] == 77 and t.ev('__app.piece.ops.length') == ops + 1, L)
        line('the piece itself knows nothing of it, so an older app still opens the piece', 'photo' not in t.ev('JSON.stringify(__app.plain())') and v <= 2, v)
        t.ev("__app.photo.look.x = 5; __app.photo.moved(); window.dispatchEvent(new Event('pagehide'))"); t.wait(400)
        t.reload(); t.pg.wait_for_function('!!__app.photo.here', timeout=8000)
        line('put away right after moving it: the move is kept', t.ev('__app.photo.look.x') == 5, t.ev('__app.photo.look'))

        # other photos
        t.tap('photo')
        bring(t, side)
        h = t.ev('[__app.photo.here.w, __app.photo.here.h]')
        line('a photo taken with the phone held sideways comes in upright', h == [1200, 1600], h)
        bring(t, land)
        line('a wide one comes in whole', t.ev("(() => { const l = __app.photo.lie(); return [Math.round(l.w), Math.round(l.h)]; })()") == [1206, 904], t.ev("(() => { const l = __app.photo.lie(); return [l.w, l.h]; })()"))
        bring(t, p916)
        line('a story-sized one fits to the pixel', t.ev("(() => { const l = __app.photo.lie(); return [Math.round(l.w), Math.round(l.h)]; })()") == [1206, 2144])
        big = t.ev('Math.max(__app.photo.here.w, __app.photo.here.h)')
        bring(t, bad)
        line('a file that is no photo: it says so, and the photo he had stays', "can't open" in words() and t.ev('Math.max(__app.photo.here.w, __app.photo.here.h)') == big, words()[:120])
        t.pg.locator('[data-hit="photo-drop"]').click()
        t.wait(300)
        line('"take it away": gone from the piece', near(seen(t, (200, 400))[0], (0, 0, 0), 1) and t.pg.locator('[data-hit="photo-pick"]').count() == 1)
        t.reload(); t.wait(500)
        line('and gone after opening again', t.ev('__app.photo.here') is None)
        t.tap('save')
        line('with no photo, save doesn\'t offer it', t.pg.locator('[data-hit="save-on-the-photo"]').count() == 0)
        t.ev("__app.ui.setMode('photo')")

        t.ev("__app.ui.setMode('rest')"); hold(t, 'photo')
        line('held with no photo in, the frame opens its menu', t.ev('__app.ui.mode') == 'photo')
        # a phone with no room
        t.ev("""(() => { const put = IDBObjectStore.prototype.put; window.__put = put; IDBObjectStore.prototype.put = function (v, k) { if (k === 'photo') throw new DOMException('full', 'QuotaExceededError'); return put.call(this, v, k); }; })()""")
        bring(t, p34)
        t.pg.wait_for_function('!!__app.photo.word', timeout=8000)
        line('no room to keep it: he can still draw over it, and it says it goes', t.ev('!!__app.photo.here') and 'no room to keep it' in words(), words()[:110])
        t.ev('__app.photo.look.x = 60; __app.photo.moved()'); t.wait(1500)
        left = t.ev("import('./js/store.js').then(m => m.loadPhoto()).then(r => !!r.photo)")
        line('and then nothing of it stays behind', left is False, left)
        t.ev('void (IDBObjectStore.prototype.put = window.__put)')
        line('no page errors', not t.errs, t.errs[:3])
        ctx.close()

        # its menu at every size
        for w, h in ((320, 568), (375, 667), (402, 874), (440, 956), (874, 402), (667, 375)):
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            serve(ctx, ROOT)
            t = Phone(ctx)
            t.ev("__app.ui.setMode('photo')")
            bring(t, p34)
            t.wait(300)
            r = t.ev("""(() => { const P = document.getElementById('panel'), b = P.getBoundingClientRect(), bad = [];
              for (const e of P.querySelectorAll('[data-hit]')) { e.scrollIntoView({ block: 'nearest' }); const q = e.getBoundingClientRect();
                if (q.height < 43.5) bad.push('low ' + e.dataset.hit); if (e.scrollWidth > e.clientWidth + 1) bad.push('cut ' + e.dataset.hit);
                const at = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (!at || at.closest('[data-hit]') !== e) bad.push('covered ' + e.dataset.hit); }
              if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) bad.push('off'); 
              return [bad, P.scrollHeight > P.clientHeight + 1, Math.round(100 * b.width * b.height / innerWidth / innerHeight)]; })()""")
            line(f'its menu at {w} x {h}: every control 44 tall, in reach, no word cut', not r[0], r)
            top_ = t.ev("""(() => { const q = [...document.querySelectorAll('#chrome > [data-hit]')].filter(e => ['guide', 'photo', 'tone', 'link', 'save'].includes(e.dataset.hit)).map(e => e.getBoundingClientRect()).sort((a, b) => a.x - b.x); return q.every((r, i) => !i || r.left >= q[i - 1].right - 0.5); })()""")
            line(f'the top row at {w} x {h}: no lamp on another', top_)
            ctx.close()
        b.close()
    n = sum(r[1] == 'PASS' for r in K.R)
    print(f'{n} PASS, {len(K.R) - n} FAIL')
    json.dump(K.R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photo_check_results.json'), 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
