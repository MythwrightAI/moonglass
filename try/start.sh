#!/bin/bash
# Run from the project root. Only the two temporary dist directories are served.
set -eu
base=$PWD
mkdir -p test/out
work=$(mktemp -d "$base/test/out/dist-try.XXXXXXXX")
today=${1:-7931}
next=${2:-7932}
cleanup() {
  for pid in ${left:-} ${right:-}; do kill "$pid" 2>/dev/null || :; done
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 0' INT TERM
build_side() (
  mkdir "$work/$1"
  git archive "$1" > "$work/source.tar"
  cd "$work/$1"
  tar xf ../source.tar
  ln -s "$base/node_modules" node_modules
  ./build
  mkdir dist/try
  node -e 'const fs=require("fs"), names=["scripts/update.mjs","updates/0.314.2.json"].filter(f=>fs.existsSync(f)); console.log(JSON.stringify({names,note:names[1] && require("./"+names[1])}))' > dist/try/files.json
  cp "$base"/try/{index.html,scene.js,cards.json} dist/try/
  sed -i "s/TODAYPORT/$today/" dist/try/index.html
  sed -e 's#\./demo.css#/demo.css#;s#\./main.js#/main.js#' \
    -e 's#</body>#<script type="module" src="./scene.js"></script></body>#' demo/index.html > dist/try/scene.html
  sed -i "s/<html/<html data-revision=\"$1\"/" dist/try/scene.html
)
build_side a86792f
build_side 97c2a4e
python3 -m http.server "$today" -b 127.0.0.1 -d "$work/a86792f/dist" &
left=$!
python3 -m http.server "$next" -b 127.0.0.1 -d "$work/97c2a4e/dist" &
right=$!
echo "Open http://127.0.0.1:$next/try/"
wait -n
