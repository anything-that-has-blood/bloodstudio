#!/bin/sh
# How far the goal is: one line for each point of "Finished" in GOAL.md. Ends well only when all of them hold.
# It runs the walks, and remembers those that passed on this commit. `--look` runs nothing and says what is known.
set -eu
exec node --no-warnings "$(dirname "$0")/finished.mjs" "$@"
