import json
import os
import subprocess
import tempfile
from urllib.request import Request, build_opener
from urllib.error import HTTPError
from model import HOME, NoRedirect

BASE = 'https://api.deepseek.com'
KEY = HOME / 'deepseek.key'


def secret():
    if KEY.is_symlink() or KEY.stat().st_mode & 0o077:
        raise ValueError()
    return KEY.read_text().strip()


def balance(key):
    req = Request(BASE+'/user/balance', headers={'Authorization':'Bearer '+key})
    with build_opener(NoRedirect()).open(req, timeout=15) as response:
        data = json.load(response)
    return next(x['total_balance'] for x in data['balance_infos'] if x['currency']=='CNY')


if __name__ == '__main__':
    HOME.mkdir(parents=True,mode=0o700,exist_ok=True)
    r=subprocess.run(['/usr/bin/osascript','-e','tell application "System Events" to activate','-e',
        'tell application "System Events" to display dialog "请输入 DeepSeek 官方 API Key，仅在本机保存。保存前验证余额。" default answer "" with hidden answer buttons {"取消","保存"} default button "保存" cancel button "取消" with title "找踢 · DeepSeek"',
        '-e','return text returned of result'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
    if r.returncode:
        raise SystemExit('未保存')
    try:
        key=r.stdout.decode('ascii').strip().removeprefix('Bearer ').strip(chr(34)+chr(39))
        if not key:
            raise SystemExit('空输入，未保存')
        if not key.startswith('sk-') or not key.isprintable():
            raise SystemExit('格式不符，未保存，请复制 DeepSeek 的 sk- 开头完整密钥')
        amount=balance(key)
        with tempfile.NamedTemporaryFile(dir=HOME,delete=False) as f:
            f.write(key.encode())
        os.replace(f.name,KEY)
        print('验证成功，人民币余额',amount)
    except HTTPError as e:
        print('未保存，HTTP',e.code)
    except Exception as e:
        print('未保存',type(e).__name__)
