"""The link's faults and what α0.4.5 added, one line each, over real http and a local handshake helper (the same open-source
server PeerJS runs). Before the first run: npm i peer in any folder, then PEERJS=<that folder>/node_modules/.bin/peerjs
Usage: PEERJS=... python3 tools/link_settle.py      (CUL_ROOT=<folder> checks another copy; stills go to /tmp/settle_*.png)
Waits always go through the page (wait), never time.sleep: a sleeping script also stops the test browser's network handler."""
import contextlib, functools, http.server, io, json, os, signal, socket, subprocess, sys, threading, time
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('CUL_ROOT', os.path.dirname(HERE))
PEERJS = os.environ.get('PEERJS', 'peerjs')
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', str(note)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  · {note}' if note != '' else ''), flush=True)


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *a):
        pass


def serve():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Files, directory=ROOT))
    s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/'


class Helper:
    def __init__(self):
        s = socket.socket()
        s.bind(('127.0.0.1', 0))
        self.port = s.getsockname()[1]
        s.close()
        self.up()

    def up(self):
        quiet = {'stdout': subprocess.DEVNULL, 'stderr': subprocess.DEVNULL, 'start_new_session': True}
        self.p = subprocess.Popen([PEERJS, '-H', '127.0.0.1', '--port', str(self.port)], **quiet)
        for _ in range(100):
            with contextlib.suppress(OSError):
                socket.create_connection(('127.0.0.1', self.port), 0.2).close()
                return
            time.sleep(0.1)
        raise RuntimeError('the helper did not start')

    def down(self):
        with contextlib.suppress(Exception):
            os.killpg(self.p.pid, signal.SIGKILL)
            self.p.wait(5)


def wait(pg, js, ms=15000):
    try:
        pg.wait_for_function(js, timeout=ms)
        return True
    except Exception:
        return False


class Rig:
    def __init__(self, p):
        self.h, self.url = Helper(), serve()
        self.b = p.chromium.launch(args=ARGS)
        self.q = f'helper=127.0.0.1:{self.h.port}'
        self.errs = []

    def watch(self, pg, who):
        pg.on('pageerror', lambda e: self.errs.append(f'{who}: {e}'))
        return pg

    def pc(self, ctx=None, ready=True):
        ctx = ctx or self.b.new_context(viewport={'width': 1904, 'height': 901})
        pg = self.watch(ctx.new_page(), 'pc')
        pg.goto(self.url + '?pc&' + self.q)
        if ready:
            wait(pg, "window.__app && __app.pcLink.state === 'waiting'")
        return pg

    def phone(self, ctx=None, tail=''):
        ctx = ctx or self.b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=1, has_touch=True, is_mobile=True)
        pg = self.watch(ctx.new_page(), 'phone')
        pg.goto(self.url + '?' + self.q + tail)
        pg.wait_for_selector('body[data-ready]')
        pg.evaluate('window.__home && __home.dismiss(true)')
        pg.wait_for_timeout(60)
        return pg

    def link(self, ph, pc):
        ph.evaluate(f"__app.link.start('{pc.evaluate('__app.pcLink.id')}')")
        return wait(ph, "__app.link.state === 'linked'") and wait(pc, "__app.pcLink.state === 'linked'")


def draw(ph, y, x0=60, x1=340):
    ph.mouse.move(x0, y)
    ph.mouse.down()
    for i in range(1, 11):
        ph.mouse.move(x0 + (x1 - x0) * i / 10, y)
    ph.mouse.up()
    ph.wait_for_timeout(60)


def lines(pg):
    return pg.evaluate('__app.piece.ops.length')


def same(a, b):
    h = [q.evaluate('__app.snapshot(), __app.hash()') for q in (a, b)]
    return h[0] == h[1]


LOG = "(() => { window.LOG = []; const L = __app.link || __app.pcLink, o = L.set.bind(L); L.set = (s, w) => { LOG.push(s); o(s, w); }; })()"


def two_phones(g):
    pc, a, b = g.pc(), g.phone(), g.phone()
    draw(a, 200)
    draw(b, 300)
    draw(b, 400)
    g.link(a, pc)
    a.evaluate(LOG)
    b.evaluate(LOG)
    g.link(b, pc)
    seen = []
    for _ in range(20):
        pc.wait_for_timeout(500)
        seen.append(lines(pc))
    drops = [q.evaluate("LOG.filter(s => s === 'lost').length") for q in (a, b)]
    line('two phones on one code: the newer one takes over, the older one is not thrown about', drops == [0, 0] and seen[2:] == [2] * 18, f'drops {drops}, the PC showed {sorted(set(seen))}')
    line('the older phone is told and stops', a.evaluate('__app.link.state') == 'taken' and b.evaluate('__app.link.state') == 'linked', a.evaluate('__app.link.state'))
    a.evaluate("__app.ui.setMode('link')")
    line('its menu says what happened, and offers the PC again in one tap', 'took that PC' in a.inner_text('#panel') and a.locator('[data-hit="link-link"]').count() == 1)
    a.locator('[data-hit="link-link"]').click()
    back = wait(a, "__app.link.state === 'linked'") and wait(b, "__app.link.state === 'taken'")
    pc.wait_for_timeout(800)
    line('one tap there takes the PC back, and the other one lets go', back and lines(pc) == 1 and same(a, pc))
    b.evaluate("__app.link.setView('pad')")
    line('a phone that lost the PC is never left as a dark pad', b.evaluate("getComputedStyle(document.getElementById('art')).opacity") == '1')


def helper_down(g):
    pc, a = g.pc(), g.phone()
    g.link(a, pc)
    draw(a, 200)
    pc.evaluate(LOG)
    g.h.down()
    pc.wait_for_timeout(5000)
    draw(a, 300)
    pc.wait_for_timeout(600)
    line('the helper goes away: the link stays and the lines keep coming', pc.evaluate('__app.pcLink.state') == 'linked' and lines(pc) == 2 and same(a, pc), 'never left linked' if set(pc.evaluate('LOG')) <= {'linked'} else pc.evaluate('LOG'))
    g.h.up()
    up = wait(pc, '__app.pcLink.helper && __app.pcLink.peer.open', 20000)
    line('the helper is back: the PC is on it again by itself, under the same name', up and pc.evaluate("__app.pcLink.peer.id === __app.pcLink.id") and set(pc.evaluate('LOG')) <= {'linked'})
    b = g.phone()
    line('and a new phone can link again', g.link(b, pc))


def code_back(g):
    pc, ctx = g.pc(), None
    a = g.phone()
    code = pc.evaluate('__app.pcLink.id')
    shown = "!document.querySelector('.pc-qr').hidden"
    draw(a, 200)
    g.link(a, pc)
    line('linked: the code is away', not pc.evaluate(shown))
    a.evaluate("__app.ui.setMode('link')")
    a.locator('[data-hit="link-unlink"]').click()
    t = time.time()
    ok = wait(pc, shown, 9000)
    line('unlink: the PC shows its code again, and the last picture stays', ok and lines(pc) == 1, f'{time.time() - t:.1f} s')
    pc.screenshot(path='/tmp/settle_after_unlink.png')
    g.link(a, pc)
    a.context.close()
    t = time.time()
    ok = wait(pc, shown, 9000)
    line('the phone\'s app is closed: the code is back within 7 seconds', ok and time.time() - t < 7, f'{time.time() - t:.1f} s')
    b = g.phone()
    ok = g.link(b, pc)
    b.evaluate("__app.link.ping = () => {}; clearTimeout(__app.link.pingT)")
    quiet = wait(pc, shown, 9000)
    draw(b, 500)
    line('a phone gone quiet (locked): the code shows; its next word brings the link straight back', ok and quiet and wait(pc, "__app.pcLink.state === 'linked'", 3000) and lines(pc) == 1)
    line('it was the same code all along', pc.evaluate('__app.pcLink.id') == code)


def library(g):
    ctx = g.b.new_context(viewport={'width': 1904, 'height': 901})
    hits = []

    def once(r):
        hits.append(1)
        if len(hits) == 1:
            r.abort()
        else:
            r.continue_()
    ctx.route('**/peerjs.min.js', once)
    pc = g.pc(ctx, ready=False)
    line('one failed load of the link: the PC really tries again', wait(pc, "window.__app && __app.pcLink.state === 'waiting'", 12000) and len(hits) == 2, f'asked for {len(hits)} times')
    ctx = g.b.new_context(viewport={'width': 1904, 'height': 901})
    first = []

    def qr(r):
        first.append(1)
        if len(first) == 1:
            r.abort()
        else:
            r.continue_()
    ctx.route('**/qrcode.js', qr)
    pc = g.pc(ctx)
    line('one failed load of the code: it is drawn after all, never an empty square', wait(pc, '!!__app.view.drawn', 9000), f'asked for {len(first)} times')


def lit(pc, y):
    im = Image.open(io.BytesIO(pc.screenshot())).convert('RGB')
    x0, y0, w, h = pc.evaluate("(() => { const b = document.getElementById('art').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()")
    at = int(y0 + h * y)
    return max(max(im.getpixel((int(x0 + w * .5), at + d))) for d in range(-4, 5))


def graphics(g):
    pc, a = g.pc(), g.phone()
    a.evaluate("Object.assign(__app.piece, { tool: 'pencil', color: '#ffd64a' }); __app.piece.tools.pencil.size = 0.8")
    g.link(a, pc)
    f = a.evaluate('__app.ui.frame')
    draw(a, f['y'] + f['h'] * .2)
    pc.wait_for_timeout(700)
    before = lit(pc, .2)
    pc.evaluate("window.STILL = 1; window.X = __app.r.gl.getExtension('WEBGL_lose_context'); X.loseContext()")
    pc.wait_for_timeout(500)
    a.evaluate('__app.addLayer(false)')
    draw(a, f['y'] + f['h'] * .4)
    pc.wait_for_timeout(300)
    pc.evaluate('X.restoreContext()')
    pc.wait_for_timeout(1500)
    draw(a, f['y'] + f['h'] * .6)
    pc.wait_for_timeout(900)
    after = [lit(pc, y) for y in (.2, .4, .6)]
    line('the PC\'s graphics taken away and given back: everything is on the screen again, what was drawn meanwhile too',
         before > 100 and min(after) > 100 and pc.evaluate('window.STILL === 1') and same(a, pc), f'{before} → {after}')
    pc.evaluate("window.X = __app.r.gl.getExtension('WEBGL_lose_context'); X.loseContext()")
    ok = wait(pc, 'window.STILL === undefined && window.__app && !!__app.pcLink', 12000)
    back = wait(pc, "__app.pcLink.state === 'linked'", 60000)
    pc.wait_for_timeout(1000)
    line('never given back: the page opens itself again and the phone finds it', ok and back and same(a, pc))


def slow_helper(port):
    """the helper as it is over a real network: every new line to it takes 0.4 s before the first word gets through"""
    srv = socket.create_server(('127.0.0.1', 0))

    def pipe(a, b):
        with contextlib.suppress(OSError):
            while (d := a.recv(65536)):
                b.sendall(d)
        for s in (a, b):
            with contextlib.suppress(OSError):
                s.close()

    def one(c):
        time.sleep(0.4)
        try:
            up = socket.create_connection(('127.0.0.1', port))
        except OSError:
            return c.close()
        threading.Thread(target=pipe, args=(c, up), daemon=True).start()
        pipe(up, c)

    def run():
        while True:
            c, _ = srv.accept()
            threading.Thread(target=one, args=(c,), daemon=True).start()
    threading.Thread(target=run, daemon=True).start()
    return srv.getsockname()[1]


def woken(g):
    pc, a, b = g.pc(), g.phone(), g.phone()
    draw(a, 200)
    draw(b, 300)
    draw(b, 400)
    g.link(b, pc)
    b.evaluate("window.CONNECT = __app.link.connect.bind(__app.link); __app.link.connect = () => {}; __app.link.wire.conn.close()")
    wait(pc, "__app.pcLink.state === 'waiting'")
    g.link(a, pc)
    b.evaluate("__app.link.connect = CONNECT; CONNECT()")
    told = wait(b, "__app.link.state === 'taken'")
    pc.wait_for_timeout(1500)
    line('a phone that wakes up never takes the PC back from the one linked since', told and a.evaluate('__app.link.state') == 'linked' and lines(pc) == 1, f"{a.evaluate('__app.link.state')}, {b.evaluate('__app.link.state')}, {lines(pc)} line")
    q, g.q = g.q, f'helper=127.0.0.1:{slow_helper(g.h.port)}'
    c = g.phone()
    g.link(c, pc)
    c.evaluate("__app.link.peer.disconnect(); __app.link.wire.conn.close()")
    t = time.time()
    ok = wait(c, "__app.link.state === 'linked'", 30000)
    line('locked and woken: the first try links, over a slow helper too', ok and time.time() - t < 6, f'{time.time() - t:.1f} s')
    g.q = q


def name_held(g):
    pc, a = g.pc(), g.phone()
    g.link(a, pc)
    pid = pc.evaluate('__app.pcLink.id')
    pc.goto('about:blank')
    ctx = g.b.new_context()
    ghost = ctx.new_page()
    ghost.goto(g.url + 'manifest.webmanifest')          # the dead session: a line to the helper that nobody answers on
    ghost.evaluate(f"new Promise(r => {{ window.G = new WebSocket('ws://127.0.0.1:{g.h.port}/peerjs?key=peerjs&id={pid}&token=ghost&version=1.5.5'); G.onmessage = r; }})")
    pc.goto(g.url + '?pc&' + g.q)
    pc.wait_for_timeout(11000)
    same_name = pc.evaluate('__app.pcLink.id') == pid
    ctx.close()
    line('the helper still holds the PC\'s name from before: it is asked for until it is given, and the phone finds it',
         same_name and wait(pc, "__app.pcLink.state === 'linked'", 40000) and wait(a, "__app.link.state === 'linked'"))


def last_pc(g):
    pc = g.pc()
    ctx = g.b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=2, has_touch=True, is_mobile=True)
    a = g.phone(ctx)
    a.evaluate("__app.ui.setMode('link')")
    line('before any link: only the scan is offered', a.locator('[data-hit="link-link"]').count() == 0 and a.locator('[data-hit="link-scan"]').count() == 1)
    g.link(a, pc)
    code = pc.inner_text('.pc-code') if pc.locator('.pc-code').count() else ''
    a.close()
    a = g.phone(ctx)
    a.evaluate("__app.ui.setMode('link')")
    say = a.inner_text('#panel')
    want = pc.evaluate("__app.pcLink.code.slice(0, 3) + ' ' + __app.pcLink.code.slice(3)")
    line('the app opened again: the last PC is one tap, by its letters', want in say, want)
    a.screenshot(path='/tmp/settle_last_pc.png')
    a.locator('[data-hit="link-link"]').click()
    line('one tap, no scan: linked', wait(a, "__app.link.state === 'linked'") and wait(pc, "__app.pcLink.state === 'linked'"))
    pc.reload()
    t = time.time()
    ok = wait(pc, "window.__app && __app.pcLink.state === 'linked'", 60000)
    line('the PC page reloaded: the same name, and the phone comes back by itself', ok and same(a, pc), f'{time.time() - t:.0f} s')
    two = g.pc(pc.context)
    ids = [q.evaluate('__app.pcLink.id') for q in (pc, two)]
    kept = pc.evaluate("'culx' + localStorage.getItem('cl.pcCode')")
    line('a second PC tab takes a name of its own; the remembered one stays the first tab\'s', wait(two, "__app.pcLink.state === 'waiting'", 20000)
         and two.evaluate('__app.pcLink.id') != ids[0] and kept == ids[0] and pc.evaluate('__app.pcLink.state') == 'linked')


def opened(g):
    pc, a = g.pc(), g.phone()
    draw(a, 300)
    pid = pc.evaluate('__app.pcLink.id')
    a.evaluate(f"window.STILL = 1; location.hash = 'link={pid}'")
    a.wait_for_timeout(300)
    say = a.inner_text('#panel')
    line('a link opened in a tab that already shows the app is picked up, and asks whose PC it is',
         a.evaluate('window.STILL === 1') and 'must show these letters' in say and a.locator('[data-hit="link-not"]').count() == 1 and a.evaluate('location.hash') == '')
    line('nothing was sent before his tap', a.evaluate('__app.link.state') == 'off' and pc.evaluate('__app.pcLink.state') == 'waiting' and lines(pc) == 0)
    a.locator('[data-hit="link-link"]').click()
    line('his tap links it', wait(a, "__app.link.state === 'linked'") and wait(pc, '__app.piece.ops.length === 1'))
    a.evaluate(f"location.hash = 'link={pid}'")
    a.wait_for_timeout(300)
    line('the same link again while linked asks nothing', 'must show' not in a.inner_text('#panel') and a.evaluate('__app.link.state') == 'linked')
    a.evaluate("__app.ui.setMode('rest')")
    for i in range(6):
        draw(a, 200 + i * 40)
    ok = wait(pc, "/of that: phone \\d+ · way \\d+ · PC \\d+/.test(document.querySelector('.pc-left').innerText)", 4000)
    parts = pc.evaluate("['all', 'phone', 'way', 'pc'].map(k => __app.pcLink.touchToLight(k)).map(v => Math.round(v * 10) / 10)") if ok else ''
    line('the PC says where touch → light goes: the phone, the way, the PC', ok, parts)
    pc.screenshot(path='/tmp/settle_linked.png')
    a.evaluate("__app.link.stop()")
    a.evaluate(f"__app.link.start('{pid}')")
    ok = wait(a, "__app.link.state === 'linked'")
    a.wait_for_timeout(2500)
    line('unlinked and linked again at once: the old goodbye never drops the new link', ok and a.evaluate('__app.link.state') == 'linked' and pc.evaluate('__app.pcLink.state') == 'linked')
    pc.evaluate("__app.pcLink.phoneSpeaks = 99; __app.view.status()")
    line('a phone with a newer version: the PC says to reload', 'reload this page' in pc.inner_text('.pc-left'))


def main():
    only = sys.argv[1:]
    with sync_playwright() as p:
        g = Rig(p)
        try:
            for part in (two_phones, woken, helper_down, code_back, library, graphics, name_held, last_pc, opened):
                if only and part.__name__ not in only:
                    continue
                try:
                    part(g)
                except Exception as e:
                    line(f'{part.__name__} ran to its end', False, str(e).splitlines()[0][:160])
                for c in g.b.contexts:
                    c.close()
        finally:
            g.h.down()
            g.b.close()
    line('no page errors on either device', not g.errs, g.errs[:3] or '')
    n = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(n)
    if ROOT == os.path.dirname(HERE) and not only:
        json.dump({'totals': n, 'lines': R}, open(os.path.join(HERE, 'link_settle_results.json'), 'w'), indent=1, ensure_ascii=False)
    sys.exit(1 if n['FAIL'] else 0)


if __name__ == '__main__':
    main()
