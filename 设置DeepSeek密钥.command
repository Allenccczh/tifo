#!/bin/bash
set -eu
cd "$(dirname "$0")"
umask 077
exec .git/Recruit/.py312/bin/python -B server/tools/recruit/deepseek_local.py
