#!/bin/bash
# Starts `bloodstudio serve` in its container, as a user without rights. The settings are the environment of the container.
set -euo pipefail
mkdir -p "$DATA"
if [ "$(id -u)" = 0 ]; then
  # A new volume belongs to root. The service gets its folder, and then runs without any rights beyond that.
  [ "$(stat -c %U "$DATA")" = app ] || chown -R app "$DATA"
  # Helpers, builds and games run as the users work1 to work4. The kernel lets them reach the gate and nothing else, not even a name server.
  # The browser that takes pictures runs as eyes1 to eyes4 and reaches the studio only.
  if /usr/sbin/nft -f - 2>/dev/null <<RULES
table inet fence {
  chain out {
    type filter hook output priority 0; policy accept;
    meta skuid 9001-9004 oif lo ip daddr 127.0.0.1 tcp dport 8099 accept
    meta skuid 9011-9014 oif lo ip daddr 127.0.0.1 tcp dport $PORT accept
    meta skuid 9001-9014 counter reject
  }
}
RULES
  then
    export FENCE=on
    # Only these two stay, with which the runner starts programs as those users.
    rights=-all,+setuid,+setgid
    chmod a+x "$DATA"
  else
    export FENCE=off
    rights=-all
    [ "${1:-}" = restore ] || echo "Helpers are off, and people whom you invite can only look and play: start the container with --cap-add NET_ADMIN, so that what they do reaches only what it may." >&2
  fi
  exec setpriv --reuid=app --regid=app --init-groups --inh-caps="$rights" --ambient-caps="$rights" --bounding-set="$rights" --no-new-privs /app/start.sh "$@"
fi
umask 077
mkdir -p "$HOME" "$XDG_CACHE_HOME"
chmod 700 "$HOME"
# `docker run -i .. /app/start.sh restore -` fills an empty volume, before the service starts with it.
case "${1:-}" in restore | backup | login) exec ./bloodstudio "$@" ;; esac
# The first process of a container has to collect what others left behind when they ended, or dead programs of helpers pile up.
exec tini -s -- ./bloodstudio serve "$@"
