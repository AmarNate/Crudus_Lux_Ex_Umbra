"""Serves a build folder to a Playwright context from disk (no port opened): http://app.test/<path>."""
import mimetypes, os
def serve(ctx, root):
    def handle(route):
        path = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
        f = os.path.join(root, path)
        if os.path.isdir(f): f = os.path.join(f, 'index.html')
        if not os.path.isfile(f): return route.fulfill(status=404, body='')
        ct = mimetypes.guess_type(f)[0] or 'application/octet-stream'
        if f.endswith('.js'): ct = 'text/javascript'
        if f.endswith('.webmanifest'): ct = 'application/manifest+json'
        with open(f, 'rb') as fh: route.fulfill(status=200, body=fh.read(), headers={'content-type': ct})
    ctx.route('http://app.test/**', handle)
