#!/bin/sh
# Makes the programs of a release in dist/: one file for each system, with the page in it.
#   macOS   bloodstudio-macos-arm64 and bloodstudio-macos-x86_64
#   Linux   bloodstudio-linux-x86_64 or bloodstudio-linux-arm64, which need no library of the system. Install musl-tools first.
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
sh tools/build.sh
mkdir -p dist

# make TARGET NAME
make() {
  parts="$(mktemp -d)"
  blood build cli --release --target "$1" -o "$parts/program"
  mkdir "$parts/with"
  cp -R web/dist "$parts/with/page"
  bin/bloodstudio attach "$parts/program" "$parts/with" "dist/$2"
  rm -r "$parts"
  ls -l "dist/$2"
}

case "$(uname -sm)" in
  "Darwin arm64")
    make aarch64-apple-darwin bloodstudio-macos-arm64
    make x86_64-apple-darwin bloodstudio-macos-x86_64 ;;
  "Linux x86_64")
    # Any 64-bit processor, also one without AVX2.
    export BLOOD_CPU=generic
    make x86_64-unknown-linux-musl bloodstudio-linux-x86_64 ;;
  "Linux aarch64") make aarch64-unknown-linux-musl bloodstudio-linux-arm64 ;;
  *) echo "There is no release for $(uname -sm)." >&2; exit 1 ;;
esac
