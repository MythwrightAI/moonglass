#!/bin/sh
# A build to copy into an app beside moonglass (rename it build): esbuild and preact (and three, for a 3D view) are
# read, read only, from moon glass's own node_modules beside it (APP_NODE_MODULES names another); NODE_PATH lets
# esbuild find them from moon glass's sources too. Code splitting keeps three in a chunk of its own, loaded when its
# view is first shown.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
modules=${APP_NODE_MODULES:-$here/../moonglass/node_modules}
for need in .bin/esbuild preact; do
  [ -e "$modules/$need" ] || { echo "build: $modules/$need is not there; fill moon glass's node_modules (npm ci there), or set APP_NODE_MODULES." >&2; exit 1; }
done
[ -f "$here/../moonglass/src/core/app.ts" ] || { echo "build: moon glass is not beside this repository (../moonglass)." >&2; exit 1; }
mkdir -p "$here/dist"
cp "$here/app/index.html" "$here/dist/index.html"
mode=--minify
[ "${1:-}" = --watch ] && mode=--watch
NODE_PATH=$modules exec "$modules/.bin/esbuild" "$here/app/main.tsx" "$here/app/app.css" \
  --bundle --format=esm --target=es2022 --jsx=automatic --jsx-import-source=preact \
  --splitting --chunk-names='chunks/[name]-[hash]' \
  --sourcemap --outdir="$here/dist" --entry-names='[name]' --log-level=warning $mode
