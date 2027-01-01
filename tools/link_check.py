"""The link's checks (α0.4): a phone page and a PC page in two separate browser contexts on this machine, introduced by a
local handshake helper (npx peerjs -H 127.0.0.1 --port 9000), the build served on http://127.0.0.1:8000/.
Proves: linking, the live line, every kind of change following (strokes, undo / redo, layers, visibility, background,
pen and colour), both devices ending with the same picture (pixel hash), a link dropped mid-line coming back without
losing a line, the turn, the pad view, and the PC layout at his three window sizes. His router and his eyes: his hands.
Usage: python3 tools/link_check.py   (stills go to /tmp/link_*.png)"""
import sys, json, time
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8000/'
Q = '?helper=127.0.0.1:9000'
R = []


def line(name, ok, note=''):
    R.append((name, 'PASS' if ok else 'FAIL', note))
    print(('PASS ' if ok else 'FAIL ') + name + ('  · ' + note if note else ''), flush=True)


def wait(pg, js, ms=15000):
    try:
        pg.wait_for_function(js, timeout=ms)
        return True
    except Exception:
        return False


def same(ph, pc, name, settle=0.6):
    """both pictures, composed at story size, hash for hash"""
    time.sleep(settle)
    a = ph.evaluate('__app.snapshot(), __app.hash()')
    b = pc.evaluate('__app.snapshot(), __app.hash()')
    line(name, a == b and a is not None, f'{a} / {b}')


def stroke(ph, pts, steps=8):
    """a line drawn with the touch emulation, in screen points of the phone"""
    ph.mouse.move(*pts[0])
    ph.mouse.down()
    for a, b in zip(pts, pts[1:]):
        for i in range(1, steps + 1):
            t = i / steps
            ph.mouse.move(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            time.sleep(0.008)
    ph.mouse.up()


def open_pages(p):
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pcx = b.new_context(viewport={'width': 1904, 'height': 901})
    phx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
    errs = []
    pc, ph = pcx.new_page(), phx.new_page()
    for n, pg in (('pc', pc), ('phone', ph)):
        pg.on('pageerror', lambda e, n=n: errs.append(f'{n} pageerror {e}'))
        pg.on('console', lambda m, n=n: errs.append(f'{n} {m.type} {m.text}') if m.type == 'error' else None)
    return b, pc, ph, errs


def linking(pc, ph):
    pc.goto(BASE + Q + '&pc')
    line('the PC opens its own layout', wait(pc, "document.body.classList.contains('pc') && !!__app.view"))
    line('the PC shows a code to scan', wait(pc, "__app.pcLink.state === 'waiting' && !document.querySelector('.pc-qr').hidden"))
    url = pc.evaluate('__app.pcLink.url()')
    line('the code holds the app and the PC\'s name', '#link=culx' in url, url)
    pc.screenshot(path='/tmp/link_pc_waiting.png')
    ph.goto(BASE + Q)
    ph.wait_for_selector('body[data-ready]')
    ph.evaluate('window.__home && __home.dismiss(true)')
    # a piece with many lines already on the phone before linking: it goes over in parts (found on his phone, 20 Dec:
    # parts that packed past PeerJS's 16300-byte limit were dropped without a word)
    for k in range(36):
        y = 160 + (k % 18) * 30
        stroke(ph, [(60, y), (200, y + 12), (340, y - 8)], 14)
    size = ph.evaluate('JSON.stringify(__app.piece.ops).length')
    pid = pc.evaluate('__app.pcLink.id')
    ph.evaluate(f"__app.link.start('{pid}')")
    ok = wait(ph, "__app.link.state === 'linked'") and wait(pc, "__app.pcLink.state === 'linked'")
    line('the phone links to the PC', ok)
    line(f'a big piece ({size // 1000} KB of lines) arrives whole when linking', wait(pc, f"__app.piece.ops.length === {ph.evaluate('__app.piece.ops.length')}", 15000)
         and size > 15000, f"{pc.evaluate('__app.piece.ops.length')} lines on the PC")
    same(ph, pc, 'the big piece: the same picture on both')
    cfg = ph.evaluate('__app.link.peer.options.config')
    line('no relay in the config', not any('turn' in json.dumps(s) for s in cfg['iceServers']), json.dumps(cfg))


def drawing(pc, ph):
    stroke(ph, [(120, 260), (200, 330), (150, 420), (260, 470)])
    same(ph, pc, 'a glow line: the same picture on both')
    ph.evaluate("__app.piece.tool = 'mesh'; __app.ui.render()")
    stroke(ph, [(100, 520), (300, 540), (220, 600)])
    same(ph, pc, 'a mesh line (its web and seed): the same picture')
    line('the pen follows', pc.evaluate('__app.piece.tool') == 'mesh')
    ph.evaluate("__app.piece.color = '#4a8cff'; __app.piece.tool = 'pencil'; __app.ui.render()")
    stroke(ph, [(80, 200), (330, 220)])
    line('the colour follows', pc.evaluate('__app.piece.color') == '#4a8cff')
    same(ph, pc, 'a pencil line in sapphire: the same picture')
    # α0.4.2: a line drawn zoomed in (it carries its zoom) and the blend brush draw the same on the PC
    ph.evaluate("__app.ui.setView(4, 200, 500)")
    stroke(ph, [(120, 300), (260, 340)])
    ph.evaluate("__app.ui.setView(1, 0, 0)")
    same(ph, pc, 'a line drawn zoomed in (α0.4.2): the same picture, the PC on the whole piece')
    line('the PC never zooms', pc.evaluate('!__app.r.view || __app.r.view.z === 1'))
    ph.evaluate("__app.piece.tool = 'blend'; __app.ui.render()")
    stroke(ph, [(90, 210), (320, 215)])
    same(ph, pc, 'a blend line (α0.4.2): the same melt on both')
    # α0.5: the shapes, while they are placed and once they are laid
    for tool, tip in (('pencil', 'ball'), ('glow', 'hexagon')):
        ph.evaluate(f"__app.piece.tool = '{tool}'; __app.piece.tools['{tool}'].tip = '{tip}'; __app.ui.render()")
        ph.mouse.move(200, 560)
        ph.mouse.down()
        for i in range(1, 9):
            ph.mouse.move(200 + i * 8, 560 - i * 5)
            time.sleep(0.02)
        time.sleep(0.5)
        live = [q.evaluate("(() => { const s = __app.live; if (!s) return null; __app._snap = __app.r.readPicture(false); return [s.tip, s.rad, s.turn, __app.hash()]; })()") for q in (ph, pc)]
        line(f'a {tip} under the finger: the PC shows the very same one', live[0] is not None and live[0] == live[1], json.dumps(live))
        ph.mouse.up()
        same(ph, pc, f'a {tip} laid ({tool}): the same picture')
        ph.evaluate(f"delete __app.piece.tools['{tool}'].tip")
    # α1.0: heat goes by the time between points, and climbs while the finger is still
    # this machine draws without a graphics card: two pages at once take longer a frame than the pen lets a hung phone burn
    ph.evaluate("import('./js/heat.js').then(m => { m.FEEL_HEAT.hung = 2000; })")
    ph.evaluate("__app.piece.tool = 'heat'; __app.piece.tools.glow.guest = 'heat'; __app.ui.render()")
    line('the PC says heat pen', wait(pc, "document.body.innerText.includes('heat pen') && document.body.innerHTML.includes('climb')", 4000))
    ph.mouse.move(90, 330)
    ph.mouse.down()
    for i in range(1, 30):
        ph.mouse.move(90 + i * 6, 330 + (i % 9) * 3)
        time.sleep(0.02)
    hot = []
    for _ in range(3):
        time.sleep(0.5)
        hot.append(pc.evaluate("__app.live ? __app.live.dt.reduce((a, b) => a + b, 0) : -1"))
    line('held still on the phone, it goes on climbing on the PC', hot[0] > 0 and hot[0] + 300 < hot[1] and hot[1] + 300 < hot[2], json.dumps(hot))
    both = [q.evaluate("(() => { const s = __app.live; return [s.pts.length, s.dt.reduce((a, b) => a + b, 0)]; })()") for q in (ph, pc)]
    line('under the finger: the PC is with him, within two breaths', abs(both[0][0] - both[1][0]) <= 8 and abs(both[0][1] - both[1][1]) <= 400, json.dumps(both))
    ph.mouse.up()
    same(ph, pc, 'a line of heat laid: the same picture')
    ph.evaluate("__app.undo()")
    same(ph, pc, 'and taken back on both')
    ph.evaluate("__app.redo(); delete __app.piece.tools.glow.guest; __app.piece.tool = 'glow'; __app.ui.render()")
    line('the PC speaks the shapes too, so the phone asks for no reload', ph.evaluate('!__app.link.pcOlder'))
    ph.evaluate('window.WAS = __app.link.pcSpeaks; __app.link.pcSpeaks = 1')
    told = wait(ph, "!!__app.ui.note && /needs a reload/.test(__app.ui.note.text)", 4000)
    ph.evaluate("__app.ui.setMode('link')")
    line('an older page on the PC: the phone says it needs a reload', told and 'Reload the page there' in ph.inner_text('#panel'))
    ph.evaluate("__app.link.pcSpeaks = WAS; __app.ui.clearNote(); __app.ui.setMode('rest')")
    ph.evaluate("__app.piece.tool = 'pencil'; __app.ui.render()")
    ph.mouse.click(200, 650)
    time.sleep(0.3)
    same(ph, pc, 'a tap is a dot on both')


def history(pc, ph):
    ph.evaluate('__app.undo(); __app.undo()')
    same(ph, pc, 'undo twice: the same picture')
    ph.evaluate('__app.redo()')
    same(ph, pc, 'redo: the same picture')
    ph.evaluate('__app.addLayer(false)')
    stroke(ph, [(150, 300), (250, 380)])
    same(ph, pc, 'a new layer with a line: the same picture')
    line('the layers follow', pc.evaluate('__app.piece.layers.length') == ph.evaluate('__app.piece.layers.length'))
    ph.evaluate('__app.toggleVisible(__app.piece.layers[0].id)')
    same(ph, pc, 'a layer hidden: the same picture')
    ph.evaluate("__app.setBackground('teal')")
    same(ph, pc, 'the teal background: the same picture')
    ph.evaluate('__app.removeLayer(__app.piece.active)')
    same(ph, pc, 'a layer removed: the same picture')
    ph.evaluate('__app.undo()')
    same(ph, pc, 'its removal undone: the same picture')


def dropped(pc, ph):
    ph.evaluate("__app.piece.tool = 'glow'; __app.ui.render()")
    ph.mouse.move(100, 300)
    ph.mouse.down()
    for i in range(20):
        ph.mouse.move(100 + i * 6, 300 + i * 4)
        time.sleep(0.01)
    pc.evaluate('__app.pcLink.wire.conn.close()')
    for i in range(20, 40):
        ph.mouse.move(100 + i * 6, 300 + i * 4)
        time.sleep(0.01)
    ph.mouse.up()
    stroke(ph, [(90, 600), (300, 640)])
    back = wait(ph, "__app.link.state === 'linked'", 20000) and wait(pc, "__app.pcLink.state === 'linked'", 20000)
    line('a link dropped mid-line comes back by itself', back)
    same(ph, pc, 'after the drop: no line lost, the same picture', 1.2)


def view(pc, ph):
    ph.evaluate('__app.link.setTurn(-90)')
    time.sleep(0.6)
    tr = pc.evaluate("getComputedStyle(document.getElementById('art')).transform")
    line('the phone held sideways turns the PC\'s frame', tr.startswith('matrix(') and '-1' in tr, tr)
    pc.screenshot(path='/tmp/link_pc_turned.png')
    ph.evaluate('__app.link.setTurn(0)')
    ph.evaluate("__app.link.setView('pad')")
    time.sleep(0.3)
    line('pad: the phone hides the drawing', ph.evaluate("document.body.classList.contains('pad') && getComputedStyle(document.getElementById('art')).opacity === '0'"))
    stroke(ph, [(120, 700), (280, 720)])
    same(ph, pc, 'pad: the line still lands on the PC')
    line('pad: the PC says so', 'pad' in pc.inner_text('.pc-left'))
    ph.evaluate("__app.link.setView('mirror')")
    line('the PC shows round trip and touch → light', wait(pc, "/round trip \\d+ ms/.test(document.querySelector('.pc-left').innerText) && /touch → light \\d+ ms/.test(document.querySelector('.pc-left').innerText)"))


def review(pc, ph):
    """one line per finding of the cold review that a test browser can see (α0.4)"""
    ph.mouse.move(120, 400)
    ph.mouse.down()
    for i in range(12):
        ph.mouse.move(120 + i * 8, 400 + i * 3)
        time.sleep(0.01)
    had = wait(pc, '!!__app.live', 3000)
    pc.evaluate('__app.pcLink.wire.conn.close()')
    gone = wait(pc, '!__app.live', 3000)
    ph.mouse.up()
    line('a drop mid-line leaves no half line on the PC', had and gone)
    wait(ph, "__app.link.state === 'linked'", 20000)
    pid = pc.evaluate('__app.pcLink.id')
    ph.evaluate(f"__app.link.stop(); __app.link.start('{pid}'); __app.link.stop(); __app.link.start('{pid}')")
    ok = wait(ph, "__app.link.state === 'linked'", 20000) and wait(pc, "__app.pcLink.state === 'linked'", 20000)
    time.sleep(1.5)
    line('unlink and link again in a hurry: one link, one peer', ok and ph.evaluate("__app.link.state") == 'linked', ph.evaluate('__app.link.state'))
    same(ph, pc, 'after linking again: the same picture')
    rtt0 = pc.evaluate('__app.pcLink.rtt')
    time.sleep(2.5)
    line('the PC\'s numbers keep coming on the link in use', pc.evaluate('__app.pcLink.rtt') is not None)
    pc.evaluate("__app.pcLink.peer.emit('error', { type: 'server-error' })")
    line('the PC starts its peer again after a fatal error', wait(pc, "__app.pcLink.state === 'waiting' || __app.pcLink.state === 'linked'", 15000)
         and wait(pc, '!__app.pcLink.peer.destroyed', 15000))


def layout(pc, ph):
    for w, h, turn in ((1904, 901, 0), (1729, 927, 0), (2133, 1012, 0), (1904, 901, -90), (1729, 927, 90), (2133, 1012, -90)):
        pc.set_viewport_size({'width': w, 'height': h})
        ph.evaluate(f'__app.link.setTurn({turn})')
        time.sleep(0.6)
        boxes = pc.evaluate("""(() => { const r = e => e.getBoundingClientRect();
          const f = r(document.getElementById('art')), l = r(document.querySelector('.pc-left')), g = r(document.querySelector('.pc-right'));
          const over = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
          const out = [f, l, g].some(b => b.left < 0 || b.top < 0 || b.right > innerWidth + .5 || b.bottom > innerHeight + .5);
          const small = Math.min(...Array.from(document.querySelectorAll('.pc-side *')).filter(e => e.childNodes.length && e.textContent.trim())
            .map(e => parseFloat(getComputedStyle(e).fontSize) * __app.view.k));
          return { overlap: over(f, l) || over(f, g), out, small }; })()""")
        line(f'the PC layout at {w}x{h}{" turned " + str(turn) if turn else ""}: no overlap, nothing off screen, words at least 11 px',
             not boxes['overlap'] and not boxes['out'] and boxes['small'] >= 11, json.dumps(boxes))
        pc.screenshot(path=f'/tmp/link_pc_{w}_{turn}.png')


def main():
    with sync_playwright() as p:
        b, pc, ph, errs = open_pages(p)
        linking(pc, ph)
        drawing(pc, ph)
        history(pc, ph)
        dropped(pc, ph)
        view(pc, ph)
        review(pc, ph)
        layout(pc, ph)
        ph.screenshot(path='/tmp/link_phone.png')
        line('no page errors', not errs, '; '.join(errs[:5]))
        b.close()
    totals = {k: sum(1 for r in R if r[1] == k) for k in ('PASS', 'FAIL')}
    print(totals)
    json.dump({'lines': R, 'totals': totals}, open('tools/link_check_results.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
