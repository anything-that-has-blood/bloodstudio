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
node tools/try/shell.mjs
node tools/try/login.mjs
node tools/try/helper.mjs
# Slower: they build a game. The CI runs all of tools/try.
node --no-warnings tools/try/bring.mjs
