#!/bin/sh
# Makes the image from what tools/build.sh built: sh tools/image.sh [NAME]
# DOCKER_BUILD can hold more words for `docker build`, such as those for a proxy.
set -eu
cd "$(dirname "$0")/.."
. tools/env.sh
version="$(sed -n 's/.*toolchain: "\(.*\)".*/\1/p' workspace.blood)"
rm -rf release
mkdir -p release
cp -R bin/bloodstudio web/dist deploy/Dockerfile deploy/start.sh LICENSE release/
mv release/dist release/page
cp -R "$HOME/.blood/toolchains/v$version" release/blood
docker build ${DOCKER_BUILD:-} -t "${1:-bloodstudio}" release
docker image inspect "${1:-bloodstudio}" --format '{{.Size}}' | awk '{ printf "The image has %.0f MB.\n", $1 / 1e6 }'
