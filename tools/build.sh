#!/bin/sh
# Builds the program into bin/ and the page into web/dist: sh tools/build.sh [--dev]
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
blood pkg fetch
mkdir -p bin
blood build cli "${1:---release}" -o bin/bloodstudio &
program=$!
(cd web && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npm run build)
wait "$program"
node tools/pack.mjs web/dist
