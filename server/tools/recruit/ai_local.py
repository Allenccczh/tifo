"""Standalone local test backend. No application tokens, database or remote OCR."""
import json
import signal
import time
from urllib.error import HTTPError, URLError
from http.server import HTTPServer
from pathlib import Path
import local
import model

local.host = '127.0.0.1:39998'


def expired(*args):
    raise TimeoutError()


class Handler(local.Handler):
    # Release speculative browser connections on the single-threaded server.
    timeout = 3

    def do_GET(self):
        if self.path != '/' or self.headers.get('Host') != local.host:
            return self.send_error(404)
        body = Path(__file__).with_name('offline.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Security-Policy',"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'")
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path == '/read':
            return super().do_POST()
        if (self.path != '/analyze' or self.headers.get('Host') != local.host or
                self.headers.get('Origin') not in (None, 'http://'+local.host) or
                self.headers.get('X-FindTeam-OCR') != 'devtools'):
            return self.send_error(403)
        begin = time.monotonic()
        self.connection.settimeout(10)
        try:
            n = int(self.headers.get('Content-Length','0'))
            if not 0<n<=100000:
                return self.send_error(413)
            raw = json.loads(self.rfile.read(n))['source']
            if not isinstance(raw,str) or not 0<len(raw.strip())<=20000:
                return self.send_error(400)
            cfg = model.config()
            signal.setitimer(signal.ITIMER_REAL, cfg['timeout'])
            result = model.analyze(raw, spec, cfg)
        except HTTPError as exc:
            messages = {
                401: '模型密钥验证失败（401），请重新设置智谱密钥',
                403: '模型服务拒绝访问（403），请检查项目权限及服务可用性',
                404: '找不到接口或模型（404），请检查模型名称和服务地址',
                429: '模型服务限流或额度不足（429），请检查供应商用量',
            }
            if exc.code == 429:
                try:
                    code = str(json.loads(exc.read(8192))['error']['code'])
                except (ValueError, KeyError, TypeError, OSError):
                    code = ''
                if code.isdigit() and len(code)<=8:
                    messages[429] += '，智谱错误码 ' + code
            result = {'error': messages.get(exc.code, f'模型接口返回 HTTP {exc.code}')}
        except (TimeoutError, URLError) as exc:
            timed_out = isinstance(getattr(exc, 'reason', exc), TimeoutError)
            result = {'error': '智谱响应超时，请稍后重试。原文已保留。' if timed_out else
                      '无法连接智谱，请检查网络或代理。原文已保留。'}
        except OverflowError:
            result = {'error':'已达到调用频率、次数或预算上限'}
        except (ValueError, KeyError, TypeError, IndexError):
            result = {'error':'模型结果不完整或格式不符，请只保留一份公告的招募条件后重试。'}
        except Exception:
            result = {'error':'模型请求失败，请检查本机配置、网络或供应商额度'}
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)
        elapsed = round(time.monotonic()-begin, 1)
        if 'error' in result:
            result['error'] += f'（耗时 {elapsed} 秒）'
        try:
            (model.HOME/'last-status.json').write_text(json.dumps({
                'time':time.strftime('%F %T'), 'seconds':elapsed,
                'status':result.get('error','ok') if 'error' in result or result.get('items') else 'empty'
            },ensure_ascii=False))
        except OSError:
            pass
        data = json.dumps(result,ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    spec = model.schema()
    signal.signal(signal.SIGALRM, expired)
    with HTTPServer(('127.0.0.1',39998),Handler) as server:
        print('本机智能识别 http://127.0.0.1:39998  按 Control+C 停止', flush=True)
        server.serve_forever()
