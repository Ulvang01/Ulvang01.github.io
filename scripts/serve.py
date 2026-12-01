# The local dev server: python scripts/serve.py [port]. Serves the repo like
# `python -m http.server`, but tells the browser never to cache, so a plain reload always runs
# the latest modules (a stock server lets the browser keep old .js files for hours).
import functools
import http.server
import os
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
handler = functools.partial(NoCache, directory=root)
print(f"Serving {root} at http://localhost:{port}/")
http.server.ThreadingHTTPServer(("", port), handler).serve_forever()
