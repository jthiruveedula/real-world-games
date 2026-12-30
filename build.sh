#!/bin/sh
# Build the WASM module and pack it, with the host shim, into build/index.html.
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="${BLOOD_CC:-/usr/bin/clang}"
if [ -z "${BLOOD_WASM_LD:-}" ] && [ -x .tools/wasi/bin/wasm-ld ]; then
    BLOOD_WASM_LD="$PWD/.tools/wasi/bin/wasm-ld"
fi
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-wasm-ld}"
mkdir -p build
blood load . >/dev/null
blood build harbour --target wasm32-unknown-unknown --emit cdylib --opt s -o build/harbour.wasm
node tools/pack.mjs
