"""One-off private browser session for trusted local test files."""
from http.server import HTTPServer
from pathlib import Path
import webbrowser
import local


class Page(local.Handler):
    def do_GET(self):
        if self.path != '/' or self.headers.get('Host') != local.host:
            return self.send_error(404)
        data = Path(__file__).with_name('offline.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)


with HTTPServer(('127.0.0.1', 0), Page) as server:
    local.host = '127.0.0.1:' + str(server.server_port)
    url = 'http://' + local.host
    print(url)
    webbrowser.open(url)
    server.serve_forever()
