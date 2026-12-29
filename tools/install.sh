#!/bin/sh
# Installs or updates bloodstudio for macOS and Linux:
#   curl -fsSL https://github.com/anything-that-has-blood/bloodstudio/releases/latest/download/install.sh | sh
# It takes the place of a bloodstudio that is on the PATH already. Otherwise it goes to ~/.local/bin. BLOODSTUDIO_BIN names
# another folder. Projects and the login are kept elsewhere and stay as they are.
set -eu
from="${BLOODSTUDIO_FROM:-https://github.com/anything-that-has-blood/bloodstudio/releases/latest/download}"
there="$(command -v bloodstudio || true)"
case "$there" in /*) ;; *) there="" ;; esac
to="${BLOODSTUDIO_BIN:-}"
if [ -z "$to" ]; then
  to="$HOME/.local/bin"
  if [ -n "$there" ] && [ -w "$(dirname "$there")" ]; then to="$(dirname "$there")"; fi
fi
case "$(uname -sm)" in
  "Darwin arm64") name=bloodstudio-macos-arm64 ;;
  "Darwin x86_64") name=bloodstudio-macos-x86_64 ;;
  "Linux x86_64") name=bloodstudio-linux-x86_64 ;;
  "Linux aarch64" | "Linux arm64") name=bloodstudio-linux-arm64 ;;
  *) echo "bloodstudio has no program for $(uname -sm). It runs on macOS and Linux, on Windows in WSL." >&2; exit 1 ;;
esac
mkdir -p "$to"
to="$(cd "$to" && pwd)"
if [ -d "$to/bloodstudio" ]; then echo "$to/bloodstudio is a folder. Name another place with BLOODSTUDIO_BIN." >&2; exit 1; fi
# What is there now, if it can tell its version.
old=""
if [ -e "$to/bloodstudio" ] || [ -L "$to/bloodstudio" ]; then
  old="$("$to/bloodstudio" version 2> /dev/null < /dev/null || true)"
  case "$old" in [0-9]*.[0-9]*.[0-9]*) ;; *) old="an earlier version" ;; esac
fi
linked=""
if [ -L "$to/bloodstudio" ]; then linked="$(readlink "$to/bloodstudio")"; fi
new="$(mktemp -d "$to/.bloodstudio.XXXXXX")"
trap 'rm -rf "$new"' EXIT
echo "Downloading $name"
curl -fL --progress-bar "$from/$name" -o "$new/$name"
curl -fsSL "$from/SHA256SUMS" -o "$new/SHA256SUMS"
(
  cd "$new"
  grep " $name\$" SHA256SUMS > sum
  if command -v sha256sum > /dev/null; then sha256sum -c sum; else shasum -a 256 -c sum; fi
) > /dev/null 2>&1 || { echo "The download is not what was released, so nothing was installed. Try again." >&2; exit 1; }
chmod 755 "$new/$name"
version="$("$new/$name" version)" || { echo "The program does not run on this computer, so nothing was installed." >&2; exit 1; }
# This replaces a link, and never what it leads to. One that runs goes on with its own files until it ends.
mv -f "$new/$name" "$to/bloodstudio"
if [ -z "$old" ]; then echo "bloodstudio $version is in $to."
elif [ "$old" = "$version" ]; then echo "bloodstudio $version is in $to again."
else echo "bloodstudio in $to went from $old to $version."; fi
if [ -n "$linked" ]; then echo "It was a link to $linked, which is still there."; fi
if [ -n "$there" ] && [ "$there" != "$to/bloodstudio" ]; then echo "Your terminal still finds another one first: $there. Remove it, or put $to before it in your PATH."; fi
if command -v pgrep > /dev/null && pgrep -f "bloodstudio local" > /dev/null; then echo "A bloodstudio is running. Stop and start it to use this version."; fi
case ":$PATH:" in *":$to:"*) ;; *) echo "Add it to your PATH: export PATH=\"$to:\$PATH\"" ;; esac
echo "Start it with: bloodstudio local"
