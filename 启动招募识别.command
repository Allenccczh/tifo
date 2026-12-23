#!/bin/bash
set -eu
cd "$(dirname "$0")"
echo '仅限本机微信开发者工具使用，按 Control+C 停止。'
exec .git/Recruit/.py312/bin/python server/tools/recruit/local.py
