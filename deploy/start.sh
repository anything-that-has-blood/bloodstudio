#!/bin/bash
# Starts `bloodstudio serve` in its container, as a user without rights. The settings are the environment of the container.
set -euo pipefail
mkdir -p "$DATA"
if [ "$(id -u)" = 0 ]; then
  # A new volume belongs to root. The service gets its folder, and then runs without any rights beyond that.
  [ "$(stat -c %U "$DATA")" = app ] || chown -R app "$DATA"
  exec setpriv --reuid=app --regid=app --clear-groups --bounding-set=-all --no-new-privs /app/start.sh "$@"
fi
umask 077
mkdir -p "$HOME" "$XDG_CACHE_HOME"
exec ./bloodstudio serve "$@"
