#!/bin/sh
# Finishes a release on a Mac: adds the macOS programs, the installer and the checksums to the draft that release.yml made for
# the tag, and publishes it. First: raise VERSION in cli/main.blood, commit, and push the tag.
set -eu
cd "$(dirname "$0")/.."
tag="v$(sed -n 's/^const VERSION: str = "\(.*\)"$/\1/p' cli/main.blood)"
[ -z "$(git status --porcelain)" ] || { echo "There are changes that are not in a commit." >&2; exit 1; }
[ "$(git rev-parse HEAD)" = "$(git rev-parse "$tag^{commit}")" ] || { echo "Check out $tag first." >&2; exit 1; }
[ "$(gh release view "$tag" --json isDraft -q .isDraft)" = true ] || { echo "There is no draft for $tag. release.yml makes it." >&2; exit 1; }
rm -rf dist
sh tools/release.sh
sh tools/try/one.sh dist/bloodstudio-macos-arm64
sh tools/try/install.sh dist
gh release download "$tag" --dir dist --pattern 'bloodstudio-linux-*'
cp tools/install.sh dist/
(cd dist && for name in macos-arm64 macos-x86_64 linux-x86_64 linux-arm64; do test -s "bloodstudio-$name"; done && shasum -a 256 bloodstudio-* > SHA256SUMS && cat SHA256SUMS)
gh release upload "$tag" --clobber dist/bloodstudio-macos-* dist/install.sh dist/SHA256SUMS
gh release edit "$tag" --draft=false --latest
