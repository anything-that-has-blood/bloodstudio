#!/bin/sh
# Everything that has to hold before a push: the code of the program and of the page, and a walk through the page in a browser.
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
blood pkg fetch
blood check
blood test
(cd web && npm ci --no-audit --no-fund && npm run check)
sh tools/build.sh --dev
(cd tools/try && npm ci --no-audit --no-fund)
node --no-warnings tools/try/finished.mjs
# Walks at the same time: each has a program, a folder and a port of its own. Those of one line share the engine that the first one makes.
# The CI runs all of tools/try.
mkdir -p dist/try
rm -f dist/try/*.bad
walks() { for walk in "$@"; do node --no-warnings "tools/try/$walk.mjs" > "dist/try/$walk.txt" 2>&1 || echo "$walk" > "dist/try/$walk.bad"; done; }
walks shell &
walks login &
walks helper &
walks bring name &
wait
bad=0
for walk in shell login helper bring name; do
  echo "== $walk"
  cat "dist/try/$walk.txt"
  if [ -f "dist/try/$walk.bad" ]; then rm "dist/try/$walk.bad"; bad=1; fi
done
exit "$bad"
