#!/bin/bash
set -eu
cd "$(dirname "$0")"
echo '仅限本机识别，使用后按 Control+C 停止。'
exec .git/Recruit/.py312/bin/python -B server/tools/recruit/offline.py
