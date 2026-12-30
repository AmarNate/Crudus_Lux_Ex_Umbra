"""Keeping the piece, and the small rules of α0.4.4: every line is proven by reopening the app and reading what is there.
Run:  python3 tools/keep_check.py [name of a group …]   (CUL_ROOT=<folder> checks another copy)"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from run import ARGS, ROOT, URL
from localserve import serve

R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


class Phone:
    """one tab on a phone, touched the way a phone does"""
    def __init__(s, ctx, home=False):
        s.ctx, s.pg, s.errs, s.pts = ctx, ctx.new_page(), [], {}
        s.pg.on('pageerror', lambda e: s.errs.append(str(e)[:300]))
        s.pg.goto(URL)
        s.ready()
        s.cdp = ctx.new_cdp_session(s.pg)

    def ready(s):
        s.pg.wait_for_selector('body[data-ready]', timeout=30000)
        s.pg.evaluate('window.__home && __home.dismiss(true)')
        s.pg.wait_for_timeout(60)

    def reload(s):
        s.pg.reload()
        s.ready()

    def ev(s, js, arg=None):
        return s.pg.evaluate(js, arg)

    def wait(s, ms):
        s.pg.wait_for_timeout(ms)

    def scr(s, x, y):
        f = s.ev('__app.ui.frame')
        k = f['w'] / 1206
        return f['x'] + x * k, f['y'] + y * k

    def send(s, kind):
        pts = [{'x': x, 'y': y, 'radiusX': r, 'radiusY': r, 'id': i} for i, (x, y, r) in s.pts.items()]
        s.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})

    def down(s, i, x, y, r=12):
        s.pts[i] = (x, y, r)
        s.send('touchStart')

    def move(s, i, x, y, r=12):
        s.pts[i] = (x, y, r)
        s.send('touchMove')

    def up(s, i):
        s.pts.pop(i, None)
        s.send('touchEnd')

    def draw(s, a, b, n=10, up=True):
        (x0, y0), (x1, y1) = s.scr(*a), s.scr(*b)
        s.down(1, x0, y0)
        for i in range(1, n + 1):
            s.move(1, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)
        if up:
            s.up(1)
            s.wait(40)

    def at(s, hit):
        b = s.pg.locator(f'[data-hit="{hit}"]').first.bounding_box()
        return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2

    def tap(s, hit):
        s.down(1, *s.at(hit))
        s.up(1)
        s.wait(120)

    def lines(s):
        return s.ev("__app.piece.ops.filter(o => o.k === 'stroke').length")

    def look(s):
        """the picture, as one number"""
        return s.ev('(__app.snapshot(), __app.hash())')

    def says(s):
        q = s.pg.locator('[data-hit="keep-line"]')
        return q.text_content() if q.count() else ''


def record(ph, key):
    """one record from the store, read past the app"""
    return ph.ev("""k => new Promise((res, rej) => { const q = indexedDB.open('crudus-lux', 1); q.onerror = () => rej(q.error);
      q.onsuccess = () => { const g = q.result.transaction('pieces').objectStore('pieces').get(k); g.onsuccess = () => { q.result.close(); res(g.result === undefined ? null : g.result); }; }; })""", key)


def put(ph, key, js):
    """changes a record past the app: js gets the old one as v and gives the new one"""
    ph.ev("""([k, js]) => new Promise((res, rej) => { const q = indexedDB.open('crudus-lux', 1); q.onsuccess = () => { const t = q.result.transaction('pieces', 'readwrite'), s = t.objectStore('pieces');
      t.onabort = () => rej(new Error('the record was not changed')); const g = s.get(k); g.onsuccess = () => s.put(new Function('v', js)(g.result), k); t.oncomplete = () => { q.result.close(); res(1); }; }; })""", [key, js])


def whole(ph):
    """on a slow machine three lines take longer than the longest wait, and the newest lie in the tail, not in the piece itself
    (α0.9: this check hung on that); put away as when the app is left, everything is in the piece"""
    ph.ev('async () => { __app.keep.changes++; await __app.saveNow(true); }')


# ---------- a full phone ----------
def full(b, ctx):
    a = Phone(ctx)
    a.draw((200, 400), (1000, 400))
    a.wait(1200)
    # the disk really ends the write: the put is taken, the transaction aborts (what iOS and Chrome do when it is full)
    a.ev("""() => { const real = IDBObjectStore.prototype.put; window.__full = true; IDBObjectStore.prototype.put = function (...x) { const r = real.apply(this, x);
      if (window.__full) r.addEventListener('success', () => this.transaction.abort()); return r; }; }""")
    a.draw((200, 700), (1000, 700))
    a.wait(1500)
    line('full: the drawing screen says new lines are not kept, and the way out', 'not' in a.says() and 'tap to save the picture' in a.says(), a.says())
    a.pg.screenshot(path='/tmp/cl044_full.png')
    a.draw((200, 900), (1000, 900))
    line('full: drawing goes on', a.lines() == 3)
    a.tap('guide')
    a.pg.locator('#panel .chip', has_text='the build').tap()
    a.wait(150)
    said = a.pg.inner_text('#buildstats')
    line('full: the build page never says "last saved"', 'not being kept' in said and 'last saved' not in said, said.splitlines()[-1])
    a.tap('guide')
    a.tap('keep-line')
    line('full: a tap on the words opens save', a.ev('__app.ui.mode') == 'save', a.ev('__app.ui.mode'))
    a.ev('() => { window.__full = false; __app.ui.setMode("rest"); }')
    a.wait(400)
    a.draw((200, 1100), (1000, 1100))
    a.wait(6500)
    line('room again: the words go and everything is kept', a.says() == '' and a.ev('__app.keep.savedAt === __app.keep.changes'), a.says())
    a.reload()
    line('room again: all four lines after reopening', a.lines() == 4, a.lines())
    line('full: no page errors', not a.errs, a.errs)


# ---------- the browser's own limit, not a stand-in ----------
def quota(b, ctx):
    a = Phone(ctx)
    a.cdp.send('Storage.overrideQuotaForOrigin', {'origin': URL.rstrip('/'), 'quotaSize': 1024})
    a.ev("__app.piece.tool = 'mesh'")
    for y in (700, 900, 1100):
        a.draw((200, y), (1000, y + 40), n=30)
    a.wait(2500)
    line("full by the browser's own limit: it says so", 'full' in a.says() or 'not being kept' in a.says(), a.says())


# ---------- sketching without a rest, then the app dies ----------
def killed(b, ctx):
    a = Phone(ctx)
    a.ev("__app.piece.tool = 'pencil'")
    t0, n = time.time(), 0
    while time.time() - t0 < 14:
        a.draw((250, 350 + (n * 37) % 1200), (900, 380 + (n * 37) % 1200), n=5)
        n += 1
        a.wait(180)
    tail = record(a, 'tail')
    drawn, pic = a.lines(), None
    a.ev('() => { __app.saveNow = () => {}; }')            # gone the way iOS ends an app: no goodbye
    a.pg.close()
    c = Phone(ctx)
    line('killed while sketching without a rest: at most 6 seconds of lines are missing', drawn - c.lines() <= 6 / 14 * drawn + 1 and c.lines() > 0, f'{drawn} drawn, {c.lines()} back, tail {len(tail["ops"]) if tail else 0}')
    c.draw((200, 1700), (1000, 1700))
    c.wait(1200)
    pic, n = c.look(), c.lines()
    c.reload()
    line('and the reopened piece is the same picture', c.lines() == n and c.look() == pic)
    line('killed: no page errors', not c.errs, c.errs)


# ---------- two tabs ----------
def tabs(b, ctx):
    a = Phone(ctx)
    a.draw((200, 400), (1000, 400))
    a.wait(1200)
    c = Phone(ctx)
    c.draw((200, 700), (1000, 700))
    c.wait(1500)
    a.pg.bring_to_front()
    a.wait(500)
    a.draw((200, 1000), (1000, 1000))
    a.wait(1500)
    c.pg.bring_to_front()
    c.wait(600)
    line('two tabs: every line from both is kept', a.lines() == 3 and len(record(a, 'current')['ops']) == 3, [a.lines(), c.lines()])
    # one that never heard of the other
    a.ev("() => { __app.keep.look = async () => {}; }")
    c.draw((200, 1200), (1000, 1200))
    c.wait(1500)
    a.pg.bring_to_front()
    a.draw((200, 1400), (1000, 1400))
    a.wait(4000)
    d = Phone(ctx)
    line("two tabs: one that slept never saves over the other's lines", a.lines() == d.lines() == 5, [a.lines(), d.lines()])
    # his own new layer, his eraser on it, his pen: all his after the other tab's save
    a.pg.bring_to_front()
    a.wait(800)
    a.ev("() => { __app.addLayer(); __app.piece.tool = 'eraser'; __app.piece.color = '#00ff88'; __app.keep.look = async () => {}; }")
    c.ev("__app.addLayer()")
    c.draw((200, 1600), (1000, 1600))
    c.wait(1500)
    a.pg.bring_to_front()
    a.draw((600, 300), (600, 1800))
    a.wait(3000)
    op = a.ev("__app.piece.ops.filter(o => o.tool === 'eraser').map(o => o.layer)")
    mine = a.ev("__app.piece.layers.map(l => [l.id, l.name])")
    alone = a.ev("id => __app.piece.ops.filter(o => o.k === 'stroke' && o.layer === id).length", op[0])
    line('two tabs: his new layer stays his, and his eraser touches nothing else', len(mine) == 3 and len({m[1] for m in mine}) == 3 and alone == 1, mine)
    line('two tabs: the pen in his hand stays', a.ev('[__app.piece.tool, __app.piece.color]') == ['eraser', '#00ff88'])
    # lines taken back stay taken back
    n = a.lines()
    a.ev('__app.undo()')
    a.wait(2000)
    c.pg.bring_to_front()
    c.wait(800)
    c.draw((200, 1750), (1000, 1750))
    c.wait(2500)
    line('two tabs: a line taken back does not come back', c.lines() == n, [n, c.lines()])
    # closed right after a line, the other tab saved in between
    c.ev("() => { __app.keep.look = async () => {}; }")
    a.pg.bring_to_front()
    a.wait(900)
    a.ev("__app.piece.tool = 'pencil'")
    a.draw((200, 500), (1000, 500))
    a.wait(1500)
    c.draw((200, 550), (1000, 550))
    c.ev("() => { Object.defineProperty(document, 'hidden', { get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }")
    c.wait(700)
    e = Phone(ctx)
    line('two tabs: closed right after a line, it is kept', e.lines() == n + 2, [n + 2, e.lines()])
    line('two tabs: no page errors', not a.errs + c.errs, a.errs + c.errs)


# ---------- an app from before α0.4.4 saved in between ----------
def older(b, ctx):
    a = Phone(ctx)
    a.draw((200, 400), (1000, 400))
    a.wait(1200)
    a.ev("async () => { __app.keep.since = 1; __app.scheduleSave = () => {}; }")
    a.draw((200, 500), (1000, 500))
    a.ev("async () => { __app.keep.changes++; await __app.saveNow(false, true); }")
    tail = record(a, 'tail')
    put(a, 'current', "v.ops = v.ops.concat([Object.assign({}, v.ops[0], { seed: 0.11 }), Object.assign({}, v.ops[0], { seed: 0.12 })]); return v;")
    a.ev("() => { __app.saveNow = () => {}; }")
    a.reload()
    line("an older version drew in between: its lines and the newest ones are all there", tail and len(tail['ops']) == 1 and a.lines() == 4, a.lines())
    a.wait(1200)
    put(a, 'current', "v.ops = v.ops.concat([Object.assign({}, v.ops[0], { seed: 0.13 })]); return v;")
    a.ev("document.dispatchEvent(new Event('visibilitychange'))")
    a.draw((200, 900), (1000, 900))
    a.wait(2500)
    line('an older version still open beside this one: its line stays', a.lines() == 6 and len(record(a, 'current')['ops']) == 6, a.lines())
    line('older: no page errors', not a.errs, a.errs)


# ---------- the store emptied, or its connection dead, while he draws ----------
def emptied(b, ctx):
    a = Phone(ctx)
    a.draw((200, 400), (1000, 400))
    a.wait(1200)
    a.ev("""() => new Promise(res => { const q = indexedDB.open('crudus-lux', 1); q.onsuccess = () => { const t = q.result.transaction('pieces', 'readwrite'); t.objectStore('pieces').clear(); t.oncomplete = () => { q.result.close(); res(1); }; }; })""")
    a.draw((200, 700), (1000, 700))
    a.wait(2500)
    line('the store emptied while he draws: everything on the screen is written again', len((record(a, 'current') or {'ops': []})['ops']) == 2 and a.says() == '', a.says())
    a.ev("""() => { const real = IDBDatabase.prototype.transaction; window.__dead = null; IDBDatabase.prototype.transaction = function (...x) { window.__dead = window.__dead || this;
      if (window.__dead === this) throw new DOMException('closing', 'InvalidStateError'); return real.apply(this, x); }; }""")
    a.draw((200, 1000), (1000, 1000))
    a.wait(2500)
    line('a dead connection: opened again, nothing missing', a.says() == '' and a.ev('__app.keep.changes === __app.keep.savedAt'), a.says())
    a.reload()
    line('and all three lines after reopening', a.lines() == 3, a.lines())


# ---------- a damaged piece ----------
def damaged(b, ctx):
    a = Phone(ctx)
    for y in (400, 700, 1000):
        a.draw((200, y), (1000, y))
    a.wait(1200)
    whole(a)
    put(a, 'current', 'v.ops[1].pts = null; v.ops[2].size = "wide"; return v;')
    a.reload()
    line('damaged: the sound lines open, the one that can not be drawn is said', a.lines() == 2 and '1 line could not be read' in a.says(), a.says())
    keys = a.ev("""() => new Promise(res => { const q = indexedDB.open('crudus-lux', 1); q.onsuccess = () => { const g = q.result.transaction('pieces').objectStore('pieces').getAllKeys(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; })""")
    aside = [k for k in keys if str(k).startswith('aside-')]
    line('damaged: the original is kept beside it, whole', len(aside) == 1 and record(a, aside[0])['ops'][2]['size'] == 'wide', keys)
    a.wait(900)
    a.reload()
    line('damaged: said once, copied once', a.says() == '' and sum(str(k).startswith('aside-') for k in a.ev("""() => new Promise(res => { const q = indexedDB.open('crudus-lux', 1); q.onsuccess = () => { const g = q.result.transaction('pieces').objectStore('pieces').getAllKeys(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; })""")) == 1, a.says())
    put(a, 'current', 'v.v = 9; return v;')
    a.reload()
    line('a piece from a newer version: said, never saved over', 'newer version' in a.says(), a.says())
    a.draw((200, 400), (1000, 400))
    a.wait(1500)
    line('and it is still the one that is kept', record(a, 'current')['v'] == 9)
    line('what he draws on top: said that it is not kept, and the way out is saving the picture', 'not kept' in a.says() and 'save the picture' in a.says(), a.says())
    a.pg.screenshot(path='/tmp/cl044_newer.png')
    line('damaged: no page errors', not a.errs, a.errs)


# ---------- a browser that keeps nothing ----------
def blocked(b, _):
    ctx = phone_ctx(b)
    ctx.add_init_script("Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('no', 'SecurityError'); } })")
    a = Phone(ctx)
    a.draw((200, 400), (1000, 400))
    a.wait(900)
    line('blocked: the app opens, draws, and says nothing is kept', a.lines() == 1 and 'keeps nothing' in a.says(), a.says())
    line('blocked: no page errors', not a.errs, a.errs)
    ctx.close()


# ---------- the picture handed over is the one on the screen ----------
def picture(b, ctx):
    a = Phone(ctx)
    a.draw((200, 700), (1000, 700))
    a.ev("__app.ui.setMode('save')")
    a.wait(700)
    one = a.ev("(async () => { const f = await __app.ui.file; return f ? f.size : (__app.ui.fileKey || null); })()") if a.ev("'file' in __app.ui") else None
    k1 = a.ev('__app.keep.changes')
    a.ev("__app.ui.setMode('rest')")
    a.tap('undo')
    a.draw((200, 1200), (1000, 1200))
    line('save: undo and a new line of the same count make a new picture', a.ev('__app.keep.changes') >= k1 + 2 and a.lines() == 1, one)
    line('picture: no page errors', not a.errs, a.errs)


# ---------- turning, the resting hand, names, letters, colours ----------
def small(b, ctx):
    a = Phone(ctx)
    a.draw((300, 700), (700, 760), up=False)
    a.pg.set_viewport_size({'width': 874, 'height': 402})
    a.wait(250)
    a.move(1, 600, 380)
    a.up(1)
    a.wait(150)
    op = a.ev("__app.piece.ops[__app.piece.ops.length - 1]")
    xs, ys = op['pts'][0::2], op['pts'][1::2]
    line('turned mid-line: the line ends where it was', a.lines() == 1 and max(xs) < 760 and max(ys) < 820, f'{max(xs):.0f}, {max(ys):.0f}')
    a.pg.set_viewport_size({'width': 402, 'height': 874})
    a.wait(250)
    a.ev('() => { __app.ui.pen = true; __app.r.bright = 1; __app.ui.render(); }')
    bx = a.pg.locator('[data-hit="brightness"]').bounding_box()
    x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] * 0.6
    a.down(1, x, y, 10)
    a.move(1, x, y + 20, 10)
    a.move(1, x, y + 40, 64)
    a.up(1)
    a.wait(100)
    line('pen mode: a resting hand never dims the light', a.ev('__app.r.bright') == 1, a.ev('__app.r.bright'))
    a.ev("__app.ui.setMode('layers')")
    a.wait(150)
    line('the only layer offers no remove', a.pg.locator('#panel .remove').count() == 0)
    names = a.ev("() => { __app.addLayer(); __app.addLayer(); __app.removeLayer(__app.piece.layers[1].id); __app.addLayer(); return __app.piece.layers.map(l => l.name); }")
    line('no two layers carry the same name', len(set(names)) == len(names) == 3, names)
    a.ev("() => { __app.ui.pendingLink = 'culxABCDEF'; __app.ui.setMode('link'); }")
    a.wait(150)
    said = a.pg.inner_text('#panel')
    line("a link from outside: whose PC it is, by its letters, and a way out", 'ABC DEF' in said and 'not my PC' in said, said.replace('\n', ' | ')[:260])
    a.pg.screenshot(path='/tmp/cl044_link.png')
    a.pg.locator('#panel').get_by_text('not my PC').tap()
    a.wait(120)
    line('"not my PC" forgets the link', a.ev('__app.ui.pendingLink') is None and a.ev('__app.ui.mode') == 'rest')
    line('small rules: no page errors', not a.errs, a.errs)


def narrow(b, _):
    for w, h in ((320, 568), (360, 740), (375, 667), (402, 874), (440, 956)):
        ctx = phone_ctx(b, w, h)
        a = Phone(ctx)
        a.tap('core')
        a.wait(250)
        dots = a.ev("""() => [...document.querySelectorAll('#chrome circle[data-hit][r="22"]')].filter(e => getComputedStyle(e).pointerEvents !== 'none' && !e.closest('[opacity="0"]')).map(e => { const q = e.getBoundingClientRect(); return [e.dataset.hit, q.x + q.width / 2, q.y + q.height / 2, q.width]; })""")
        off = [d[0] for d in dots if d[1] < 16 or d[1] > w - 16]
        near = [(p[0], q[0]) for i, p in enumerate(dots) for q in dots[i + 1:] if ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) ** .5 < 41]
        line(f'colours at {w} wide: every dot on the screen and none touching', len(dots) >= 18 and not off and not near, f'{len(dots)} dots {off} {near}')
        a.pg.screenshot(path=f'/tmp/cl044_colours_{w}.png')
        ctx.close()


def phone_ctx(b, w=402, h=874):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True)
    serve(ctx, ROOT)
    return ctx


GROUPS = [full, quota, killed, tabs, older, emptied, damaged, blocked, picture, small, narrow]
if __name__ == '__main__':
    want = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=ARGS)
        for g in GROUPS:
            if want and g.__name__ not in want:
                continue
            ctx = phone_ctx(b)
            try:
                g(b, ctx)
            except Exception as e:
                line(f'{g.__name__} ran to its end', False, repr(e)[:400])
            ctx.close()
        b.close()
    tot = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(tot)
    if not want:
        json.dump({'lines': R, 'totals': tot}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'keep_check_results.json'), 'w'), ensure_ascii=False, indent=1)
