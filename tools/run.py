import sys, json
from playwright.sync_api import sync_playwright
URL='http://localhost:8765/'
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
def phone(p, clear=True):
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':402,'height':874}, device_scale_factor=3, has_touch=True, is_mobile=True)
    pg=ctx.new_page()
    errs=[]; pg.on('pageerror', lambda e: errs.append('pageerror '+str(e))); pg.on('console', lambda m: errs.append(m.type+' '+m.text) if m.type in ('error','warning') else None)
    pg.goto(URL); pg.wait_for_selector('body[data-ready]', timeout=20000)
    return b, ctx, pg, errs
if __name__=='__main__':
    with sync_playwright() as p:
        b,ctx,pg,errs=phone(p)
        pg.screenshot(path='/tmp/a_rest.png')
        print(errs)
        print(pg.evaluate("({ceil: __app.ceiling, layers: __app.piece.layers.length, coal: __app.stats.coalesced})"))
        b.close()
