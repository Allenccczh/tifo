#!/bin/bash
set -eu
cd "$(dirname "$0")/../../.."
builder=$(find node_modules/.pnpm -path '*/esbuild@*/node_modules/esbuild/bin/esbuild' -print -quit)
"$builder" server/tools/recruit/form.ts --bundle --alias:@=./app/src --global-name=FindTeam --format=iife --outfile=.git/Recruit/form.js
