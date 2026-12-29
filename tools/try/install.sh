#!/bin/sh
# Tries tools/install.sh with what may be there already: sh tools/try/install.sh dist
set -eu
here="$(cd "$(dirname "$0")/../.." && pwd)"
dist="$(cd "$1" && pwd)"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
mkdir "$t/from"
cp "$dist"/bloodstudio-* "$t/from/"
(cd "$t/from" && if command -v sha256sum > /dev/null; then sha256sum bloodstudio-*; else shasum -a 256 bloodstudio-*; fi > SHA256SUMS)
export BLOODSTUDIO_FROM="file://$t/from"
base="/usr/bin:/bin:/usr/sbin:/sbin"
install() { HOME="$1" PATH="$2" sh "$here/tools/install.sh" 2> /dev/null; }
says() { case "$out" in *"$1"*) ;; *) echo "it does not say \"$1\": $out"; exit 1 ;; esac; }
old() { mkdir -p "$(dirname "$1")"; printf '#!/bin/sh\necho "%s"\n' "$2" > "$1"; chmod 755 "$1"; }

out="$(install "$t/new" "$base")"; says "is in $t/new/.local/bin."; says "Add it to your PATH"
version="$("$t/new/.local/bin/bloodstudio" version)"
out="$(install "$t/new" "$t/new/.local/bin:$base")"; says "bloodstudio $version is in $t/new/.local/bin again."
echo "nothing there, and the same one: ok"

old "$t/a/tools/bloodstudio" 0.0.9
out="$(install "$t/a" "$t/a/tools:$base")"; says "went from 0.0.9 to $version"
test "$("$t/a/tools/bloodstudio" version)" = "$version"; test ! -e "$t/a/.local/bin/bloodstudio"
echo "an older one in another folder: ok"

old "$t/b/source/bin/bloodstudio" "Unknown command"; mkdir -p "$t/b/.local/bin"; ln -s "$t/b/source/bin/bloodstudio" "$t/b/.local/bin/bloodstudio"
out="$(install "$t/b" "$t/b/.local/bin:$base")"; says "from an earlier version to $version"; says "It was a link to $t/b/source/bin/bloodstudio"
test "$("$t/b/source/bin/bloodstudio")" = "Unknown command"; test ! -L "$t/b/.local/bin/bloodstudio"
echo "a link into a source folder: ok"

mkdir -p "$t/c/.local/bin"; ln -s "$t/gone" "$t/c/.local/bin/bloodstudio"
out="$(install "$t/c" "$t/c/.local/bin:$base")"; says "went from an earlier version"; test "$("$t/c/.local/bin/bloodstudio" version)" = "$version"
echo "a link that leads nowhere: ok"

if [ "$(id -u)" != 0 ]; then
  old "$t/d/system/bloodstudio" 0.0.9; chmod 555 "$t/d/system"
  out="$(install "$t/d" "$t/d/system:$t/d/.local/bin:$base")"; says "is in $t/d/.local/bin."; says "still finds another one first: $t/d/system/bloodstudio"
  chmod 755 "$t/d/system"
  echo "one that may not be changed: ok"
fi

for f in "$t"/from/bloodstudio-*; do echo x >> "$f"; done
if out="$(install "$t/a" "$t/a/tools:$base")"; then echo "a damaged download went in"; exit 1; fi
test "$("$t/a/tools/bloodstudio" version)" = "$version"; test "$(ls -A "$t/a/tools")" = bloodstudio
echo "a damaged download leaves the old one: ok"
