"""Shows the mock-ups on this PC and to phones on the same Wi-Fi. Close the window to stop.
Hands out only the mock-ups and the short demo clip, nothing else in this folder."""
import http.server, os, socket, sys, urllib.parse
ROOT = os.path.dirname(os.path.abspath(__file__))
OPEN = ('/mockups/', '/songs-private/duel/demo')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.woff2': 'font/woff2'}
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s, *a): pass
    def end_headers(s): s.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def send_head(s):
        p = os.path.normpath(urllib.parse.unquote(urllib.parse.urlsplit(s.path).path)).replace('\\', '/')
        if p == '/lan':
            b = address().encode(); s.send_response(200); s.send_header('Content-Type', 'text/plain'); s.send_header('Content-Length', str(len(b))); s.end_headers(); import io; return io.BytesIO(b)
        if p in ('/', '/mockups') and not s.path.startswith('/mockups/'):
            s.send_response(302); s.send_header('Location', '/mockups/'); s.end_headers(); return None
        if p != '/mockups' and not p.startswith(OPEN): s.send_error(404); return None
        return super().send_head()
def address():
    q = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: q.connect(('192.0.2.1', 80)); return q.getsockname()[0]
    except OSError: return '127.0.0.1'
    finally: q.close()
class S(http.server.ThreadingHTTPServer): allow_reuse_address = False; request_queue_size = 128
if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8140
    srv = S(('0.0.0.0', port), H)
    print(f'\n  CONDUCTOR SIMULATOR MOCK-UPS\n\n  On this PC:    http://localhost:{port}/mockups/\n  On your phone: http://{address()}:{port}/mockups/   (same Wi-Fi)\n\n  If Windows asks, choose Allow on private networks. Close this window to stop.\n', flush=True)
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
