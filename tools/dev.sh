#!/bin/sh
# The studio while you change it: http://localhost:5190 (or PAGE_PORT). A changed page shows at once, and a changed .blood file
# builds the program again and starts it. Data goes to .data/ (or DATA).
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
[ -d web/node_modules ] || (cd web && npm ci --no-audit --no-fund)
exec node tools/dev.mjs
