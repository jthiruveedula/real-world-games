#!/bin/sh
# Build one game's WASM module and pack it, with the host shim, into build/<game>/index.html.
# Usage: ./build.sh [game]   (a folder under games/; default harbour)
set -eu
cd "$(dirname "$0")"
game="${1:-harbour}"
[ -d "games/$game" ] || { echo "no such game: games/$game" >&2; exit 1; }
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-/usr/bin/clang}"
if [ -z "${BLOOD_WASM_LD:-}" ] && [ -x .tools/wasi/bin/wasm-ld ]; then
    BLOOD_WASM_LD="$PWD/.tools/wasi/bin/wasm-ld"
fi
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-wasm-ld}"
mkdir -p build
blood load . >/dev/null
blood build "$game" --target wasm32-unknown-unknown --emit cdylib --opt s -o "build/$game.wasm"
node tools/pack.mjs "$game"
