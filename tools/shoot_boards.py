import sys, pathlib
from playwright.sync_api import sync_playwright
base = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(sys.argv[2]); out.mkdir(exist_ok=True)
shots = [('rest','home'),('rest','chrome'),('finger','home'),('settings','home'),('colours','home'),('ramp','home'),('layers','home'),('save','home')]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width':402,'height':874}, device_scale_factor=3)
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    for s,r in shots:
        pg.goto(f'file://{base}?state={s}&r={r}'); pg.wait_for_function("document.title==='ready'")
        pg.wait_for_timeout(150)
        pg.screenshot(path=str(out/f'{s}_{r}.png'))
    print('errors', errs)
    b.close()
