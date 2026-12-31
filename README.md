# Harbour Run

A small delivery-driving game for the browser. Take the orange pickup round a
harbour city at sunset and drive to each glowing drop point.

All game code (city, vehicle, physics, traffic, cameras, lighting, rules and the
GLSL source) is written in [Blood](https://github.com/anomalyco/blood) and
compiled to WebAssembly. A thin JavaScript host loads the module, forwards input
and replays its draw list on WebGL 2. There are no model, texture or audio files.

Module size: **121.9 KB** (budget 300 KB). The page measures and
shows the size of the module it actually loaded.

## Build

Needs:

- Blood **0.0.28** (`blood --version`), installed in `~/.blood/bin` or on `PATH`
- `clang` (the macOS system one is fine; override with `BLOOD_CC`)
- `wasm-ld` from LLVM or wasi-sdk (tested with LLD 23.1.6). It is not part of
  this repository: put it on `PATH`, set `BLOOD_WASM_LD`, or unpack a wasi-sdk
  into `.tools/wasi`
- Node.js (tested with 26)

```sh
git clone <this repository> harbour-run && cd harbour-run
BLOOD_WASM_LD=/path/to/wasm-ld ./build.sh
python3 -m http.server 4193 --bind 127.0.0.1 -d build
```

Then open <http://127.0.0.1:4193/>. `build/index.html` is self-contained.

## Test

```sh
export PATH="$HOME/.blood/bin:$PATH"
BLOOD_CC=/usr/bin/clang blood test     # physics, traffic and lighting
BLOOD_CC=/usr/bin/clang blood check harbour
node --test tests/wasm.test.mjs        # the built module, after ./build.sh
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | A / D or left / right | left-hand arrows |
| Accelerate, brake and reverse | W / S or up / down | right-hand arrows |
| Drift | Space | drift button |
| Camera: chase or orbit | C | camera button, top right |
| Rain and wet road on or off | T | drop button, right side |
| Back to the start | R | reset button, top right |

In orbit view, drag to look around. Touch buttons also appear in narrow or short
windows.

## Layout

| Folder | Holds |
| --- | --- |
| `src/engine` | maths, meshes, draw list, shaders, cameras, input, HUD, game loop, exports |
| `src/vehicle` | pickup model, pose and tyre physics |
| `src/city` | road loop, buildings, street furniture, marina, delivery round |
| `src/traffic` | traffic cars, pedestrians, boats |
| `src/weather` | sky, sun shadows, image-based lighting, rain and road mirror, tyre spray, lamp glow |
| `host-shim` | the page and the JavaScript host |

See [docs/LAYERS.md](docs/LAYERS.md) for how it was built up.

## What stays in JavaScript

The host handles only what the browser requires: creating the WebGL objects,
sizing the canvas (pixel ratio capped at 2), collecting key and pointer events,
detecting a touch screen, timing frames, pausing when the tab is hidden, copying
the HUD text from the module into the page, and measuring the module size and
frame rate.

## Not verified

Not tested on a physical phone or touchscreen, or in Safari or Firefox. There is no
sound yet.
