#!/bin/sh
# Runs the one file of a release alone, in an empty home, without the sources: sh tools/try/one.sh dist/bloodstudio-macos-arm64
set -eu
port="${PORT:-8290}"
home="http://127.0.0.1:$port"
t="$(mktemp -d)"
pid=""
end() { code=$?; [ -z "$pid" ] || kill -9 "$pid" 2> /dev/null || true; [ $code = 0 ] || { echo "failed"; tail -20 "$t/log" 2> /dev/null; }; rm -rf "$t" 2> /dev/null || true; exit $code; }
trap end EXIT
mkdir "$t/home" "$t/alone"
cp "$1" "$t/alone/bloodstudio"
cd "$t/alone"
unset DATA PAGE XDG_DATA_HOME XDG_CACHE_HOME 2> /dev/null || true
export HOME="$t/home"
get() { if command -v curl > /dev/null; then curl -fs "$1"; else wget -qO- "$1"; fi; }
begin() {
  ./bloodstudio local --port "$port" > "$t/log" 2>&1 &
  pid=$!
  i=0
  until get "$home/health" > /dev/null 2>&1; do i=$((i + 1)); [ $i -lt 100 ] || { echo "it does not answer"; return 1; }; sleep 0.2; done
}
stop() { kill -INT "$pid"; wait "$pid"; pid=""; }

echo "version $(./bloodstudio version)"
begin
get "$home/" > "$t/page"
grep -q "<title>bloodstudio" "$t/page"
script="$(grep -oE '/built/[A-Za-z0-9_.-]+\.js' "$t/page" | head -1)"
test "$(get "$home$script" | wc -c)" -gt 20000
get "$home/api/workspaces/home/projects" > /dev/null
echo "the page and its script: ok"
stop
# The second time nothing is unpacked again.
begin
test "$(ls -d "$HOME"/.cache/bloodstudio/*/ | wc -l)" -eq 1
stop
echo "once more: ok"
# What a cleaner took away comes back.
rm "$HOME"/.cache/bloodstudio/*/page/index.html
begin
get "$home/" | grep -q "<title>bloodstudio"
stop
echo "after the cache was cleared: ok"
