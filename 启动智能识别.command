#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="$PWD/../.local/node-v24.24.0-darwin-arm64/bin:$PATH"
umask 077
bash server/tools/recruit/build-form.sh
python=.git/Recruit/.py312/bin/python
if ! "$python" -c 'import socket; socket.create_connection(("127.0.0.1",39997),1).close()' 2>/dev/null; then
  "$python" -B server/tools/recruit/local.py &
  reader=$!
  trap 'kill "$reader" 2>/dev/null || true' EXIT
fi
"$python" -B server/tools/recruit/ai_local.py
