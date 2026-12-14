#!/usr/bin/env bash
# PROTOTYPE - NOT FOR PRODUCTION
# Bundle src/ and vendor/pixelcore into game.js: ONE classic script, so index.html runs when opened
# straight from disk (file://), with no server. Run from anywhere: bash tools/build.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
ESBUILD="${ESBUILD:-$(command -v esbuild || echo /home/nvhnam/projects/video/node_modules/esbuild/bin/esbuild)}"
"$ESBUILD" "$HERE/src/main.js" --bundle --format=iife --target=es2022 --outfile="$HERE/game.js" --log-level=warning \
  --banner:js="// PROTOTYPE - NOT FOR PRODUCTION. Built by tools/build.sh from src/ and vendor/pixelcore (MIT). Do not edit: edit src/."
echo "built $HERE/game.js ($(wc -c < "$HERE/game.js") bytes)"
