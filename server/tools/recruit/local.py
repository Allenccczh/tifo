"""Loopback-only simulator bridge for trusted development files."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess
import sys
import time

host = '127.0.0.1:39997'
recent = []


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if (self.path != '/read' or self.headers.get('Host') != host or
                self.headers.get('X-FindTeam-OCR') != 'devtools' or
                self.headers.get('Origin') not in (None, 'http://' + host)):
            return self.send_error(403)
        recent[:] = [t for t in recent if time.monotonic() - t < 60]
        if len(recent) >= 6:
            return self.send_error(429)
        recent.append(time.monotonic())
        self.connection.settimeout(15)
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if not 0 < n <= 10485760:
                return self.send_error(413)
            out = subprocess.run([sys.executable, str(Path(__file__).with_name('reader.py'))],
                                 input=self.rfile.read(n), stdout=subprocess.PIPE,
                                 stderr=subprocess.DEVNULL, check=True, timeout=50).stdout
        except Exception:
            return self.send_error(422)
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(out)))
        self.end_headers()
        self.wfile.write(out)


if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 39997), Handler).serve_forever()
