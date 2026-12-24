#!/bin/bash
set -eu
cd "$(dirname "$0")"
umask 077
exec .git/Recruit/.py312/bin/python -B - <<'PY'
from pathlib import Path
import subprocess,os,tempfile
home=Path('../.local/findteam-ai')
home.mkdir(exist_ok=True,parents=True,mode=0o700)
r=subprocess.run(['/usr/bin/osascript','-e','tell application "System Events" to activate','-e','tell application "System Events" to display dialog "请粘贴智谱「模型标准 API」的完整密钥，不使用套餐密钥。保存在本机私有文件，仅用于 GLM-4.7-Flash。" default answer "" with hidden answer buttons {"取消","保存"} default button "保存" cancel button "取消" with title "找踢 · 设置智谱密钥"','-e','return text returned of result'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
if r.returncode:raise SystemExit('未保存')
key=r.stdout.strip()
if not 16<=len(key)<=512 or not all(33<=b<=126 for b in key) or key.startswith(b'sk-'):raise SystemExit('请检查智谱密钥格式')
with tempfile.NamedTemporaryFile(dir=home,delete=False) as f:
    f.write(key)
os.replace(f.name,home/'zhipu.key')
print('已保存智谱密钥')
PY
