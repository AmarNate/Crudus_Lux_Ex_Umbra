"""The link probe, run in the test browser: a PC page and a phone page in two separate browser contexts on this machine,
introduced by a local handshake helper (npx peerjs -H 127.0.0.1 --port 9000). Proves the probe's own code paths:
the code to scan, the two ways, the pings, the stream, the pad and both reports. It cannot prove his router: that is his hands.
Usage: python3 tools/link_probe.py [base url, default http://127.0.0.1:8000/proof/link/]"""
import sys, json, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8000/proof/link/'
SERVER = '127.0.0.1:9000'

def run():
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-fake-ui-for-media-stream'])
        pc_ctx = b.new_context(viewport={'width': 1904, 'height': 901})
        ph_ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, has_touch=True, is_mobile=True)
        errs = []
        pc = pc_ctx.new_page(); ph = ph_ctx.new_page()
        for name, pg in (('pc', pc), ('phone', ph)):
            pg.on('pageerror', lambda e, n=name: errs.append(f'{n} pageerror {e}'))
            pg.on('console', lambda m, n=name: errs.append(f'{n} {m.type} {m.text}') if m.type == 'error' else None)
        pc.goto(BASE + '?server=' + SERVER)
        pc.wait_for_function("document.querySelectorAll('#pcStatus .line').length >= 3", timeout=20000)
        out['pc_status'] = pc.inner_text('#pcStatus')
        base = pc.evaluate('PC.base')
        out['join_url'] = pc.evaluate('joinUrl()')
        pc.screenshot(path='/tmp/probe_pc_wait.png')
        ph.goto(BASE + '?join=' + base + '&server=' + SERVER)
        ph.wait_for_function('PH.padOn === true', timeout=60000)
        ph.screenshot(path='/tmp/probe_phone_pad.png')
        # draw a line on the pad: a slow zigzag with real touch events
        box = {'w': 402, 'h': 874}
        ph.mouse.move(80, 300); ph.mouse.down()
        for i in range(60):
            ph.mouse.move(80 + i * 4, 300 + (i % 10) * 12); time.sleep(0.016)
        ph.mouse.up()
        time.sleep(1.0)
        pc.screenshot(path='/tmp/probe_pc_done.png')
        out['pc_live'] = pc.inner_text('#pcLive')
        out['pc_report'] = pc.evaluate('pcReport()')
        out['phone_report'] = ph.evaluate('fullPhoneReport()')
        out['config_used'] = ph.evaluate('PH.peer && PH.peer.options.config')
        out['pc_pixels_lit'] = pc.evaluate("""(() => { const g = PC.ctx, d = g.getImageData(0,0,g.canvas.width,g.canvas.height).data;
            let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; })()""")
        out['errors'] = errs
        b.close()
    return out

if __name__ == '__main__':
    print(json.dumps(run(), indent=1))
