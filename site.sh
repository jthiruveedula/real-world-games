#!/bin/sh
# Build every game and collect the files that go online into _site/.
set -eu
cd "$(dirname "$0")"
games="rally harbour train boat tractor plane fire rocket digger"
mkdir -p _site
cp site/* _site/
for game in $games; do
    ./build.sh "$game"
    mkdir -p "_site/$game"
    cp "build/$game/index.html" "_site/$game/index.html"
done
