#!/usr/bin/env python3
"""Serves the game for the Duo Safari workflow (.github/workflows/duo.yml), with a probe laid over the page.

usage: python3 testing/duo-probe.py [port]      (default 8765), then open http://localhost:<port>/ in a simulator

The page is index.html as it is, plus a box that prints what Safari tells it: the window and screen sizes, the fold
(viewport segments and device posture, when Safari has them), the layout the page chose (fold-v: a book, fold-h:
propped up) and where the board is, against the middle of the screen. A screenshot of the simulator then answers
what a phone in a shop would: does the board lie across the fold. It also scrolls the page and says whether the
board kept its size. With APP_STORE_ID set, the page has Safari's app banner, as the website does. Nothing here is part of the website.
"""
import http.server, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PROBE = r'''<script>
addEventListener("load", () => setTimeout(() => {
  const box = document.createElement("pre");
  box.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:2147483647;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.82);color:#7f7;border-radius:8px;pointer-events:none;white-space:pre-wrap;max-width:calc(100vw - 24px)";
  const line = document.createElement("div");
  line.style.cssText = "position:fixed;top:0;bottom:0;left:calc(50% - 1px);width:2px;background:rgba(255,0,0,.7);z-index:2147483646;pointer-events:none";
  document.body.append(line, box);
  const vh = u => { const d = document.createElement("div"); d.style.height = "100" + u; d.style.position = "absolute"; document.body.append(d); const h = d.getBoundingClientRect().height; d.remove(); return Math.round(h); };
  const frame = () => { const r = document.getElementById("frame").getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const seg = window.viewport && window.viewport.segments;
  const c = document.documentElement.classList;
  const f1 = frame(), mid = innerWidth / 2;
  const s = [
    "window " + innerWidth + "x" + innerHeight + "  screen " + screen.width + "x" + screen.height + "  dpr " + devicePixelRatio,
    "svh " + vh("svh") + "  dvh " + vh("dvh") + "  lvh " + vh("lvh"),
    "viewport.segments: " + (window.viewport ? JSON.stringify(seg && seg.map(r => [r.left, r.top, r.width, r.height].map(Math.round))) : "no API"),
    "devicePosture: " + (navigator.devicePosture ? navigator.devicePosture.type : "no API") + "  mq h-segments=2: " + matchMedia("(horizontal-viewport-segments: 2)").matches + "  v-segments=2: " + matchMedia("(vertical-viewport-segments: 2)").matches,
    "layout: " + (c.contains("fold-v") ? "book (fold-v)" : c.contains("fold-h") ? "propped up (fold-h)" : "usual"),
    "board " + f1.join(",") + "  " + (f1[2] <= mid + 1 || f1[0] >= mid - 1 ? "clear of the middle" : "ACROSS THE MIDDLE"),
  ];
  box.textContent = s.join("\n");
  const report = t => fetch("/probe-report", { method: "POST", body: location.search + "\n" + t }).catch(() => {});          // into the workflow's log
  scrollTo(0, 400);
  setTimeout(() => { const f2 = frame(); box.textContent += "\nafter a scroll: board " + (f2[2] - f2[0]) + " wide (was " + (f1[2] - f1[0]) + ")"; scrollTo(0, 0); report(box.textContent); }, 1500);
}, 2500));
</script>'''


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        if self.path.split('?')[0] in ('/', '/index.html'):
            html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace('</body>', PROBE + '</body>', 1)
            if os.environ.get('APP_STORE_ID'):          # Safari's app banner, as the website build adds it (pages.yml)
                html = html.replace('<meta name="description"', f'<meta name="apple-itunes-app" content="app-id={os.environ["APP_STORE_ID"].strip()}">\n<meta name="description"', 1)
            html = html.encode()
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(html))); self.end_headers()
            self.wfile.write(html); return
        super().do_GET()

    def do_POST(self):
        if self.path == '/probe-report':
            body = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode('utf-8', 'replace')
            print('--- probe ---\n' + body, flush=True)
        self.send_response(204); self.end_headers()

    def log_message(self, *a): pass


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
print(f'serving the game with the probe on http://localhost:{port}/', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
