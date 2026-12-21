#!/bin/bash
cd "$(dirname "$0")"
export PATH="$PWD/../.local/node-v24.24.0-darwin-arm64/bin:$PATH"
exec node server/local/official.mjs
