# Real World Games

Seven gentle driving, sailing and flying games for children, playable at
<https://jthiruveedula.github.io/real-world-games/>. Every push to `main` is tested,
built and put online by `.github/workflows/deploy.yml`; `./site.sh` builds the same
files into `_site/`. The first game, and the source of the shared kit, is Harbour Run.

## Harbour Run

A small delivery-driving game for the browser. Take the orange pickup round a
harbour city at sunset and drive to each glowing drop point. Traffic, rain,
lit windows, a lighthouse beam in the sea mist and sound come with it.

All game code (city, vehicle, physics, traffic, cameras, lighting, sound, rules
and the GLSL source) is written in [Blood](https://github.com/anomalyco/blood) and
compiled to WebAssembly. A thin JavaScript host loads the module, forwards input
replays its draw list on WebGL 2 and plays the sound samples. There are no model,
texture or audio files.

Module size: **224.0 KB** (budget 300 KB). The page measures and
shows the size of the module it actually loaded.

## Other games on the same kit

| Game | Folder | Module | Notes |
| --- | --- | --- | --- |
| Coast Rally | `games/rally/` | 253.8 KB | [docs/rally.md](docs/rally.md) |
| Mountain Train | `games/train/` | 219.4 KB | [docs/train.md](docs/train.md) |
| Harbour Pilot | `games/boat/` | 218.5 KB | [docs/boat.md](docs/boat.md) |
| Farm Day | `games/tractor/` | 249.1 KB | [docs/tractor.md](docs/tractor.md) |
| Little Airfield | `games/plane/` | 207.0 KB | [docs/plane.md](docs/plane.md) |
| Rescue Day | `games/fire/` | 241.1 KB | [docs/fire.md](docs/fire.md) |
| Rocket Day | `games/rocket/` | 158.3 KB | [docs/rocket.md](docs/rocket.md) |
| Digger Site | `games/digger/` | 149.2 KB | [docs/digger.md](docs/digger.md) |

Build one with `./build.sh <folder name>` and open `/<folder name>/`. None has been
tried on a real phone or tablet yet; each page of notes lists what is unproven.

## Build

Needs:

- Blood **0.0.28** (`blood --version`), installed in `~/.blood/bin` or on `PATH`
  (Blood's own installer: `curl -fsSL https://blood-lang.org/install.sh | sh`; it
  may fetch a newer version, so check it says 0.0.28)
- `clang` (the macOS system one is fine; override with `BLOOD_CC`)
- `wasm-ld` from LLVM or wasi-sdk (tested with LLD 23.1.6). It is not part of
  this repository: put it on `PATH`, set `BLOOD_WASM_LD`, or unpack a wasi-sdk
  into `.tools/wasi`
- Node.js (tested with 26)

```sh
git clone https://github.com/jthiruveedula/real-world-games && cd real-world-games
BLOOD_WASM_LD=/path/to/wasm-ld ./build.sh          # ./build.sh sample builds the sample
python3 -m http.server 4193 --bind 127.0.0.1 -d build
```

Then open <http://127.0.0.1:4193/>. `build/index.html` is self-contained; each game is also at `build/<game>/index.html`.

## Test

```sh
export PATH="$HOME/.blood/bin:$PATH"
BLOOD_CC=/usr/bin/clang blood test     # physics, traffic, lighting, post and sound
BLOOD_CC=/usr/bin/clang blood check harbour
node --test tests/wasm.test.mjs        # the built module, after ./build.sh
```

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer (also rolls a parked truck gently) | A / D or left / right | slide a thumb on the left side, or switch to an on-screen wheel or tilt with the Steer button |
| Accelerate, brake and reverse | W / S or up / down | gas and brake pedals on the right, farther up is harder |
| Drift | Space | drift button |
| Camera: chase or orbit | C | camera button, top right |
| Rain and wet road on or off | T | drop button, right side |
| Back to the start | R | reset button, top right |
| Sound on or off | M | sound button, under the speed panel |

Sound starts with the first key press or touch and stops while the tab is hidden.
Motion blur is off when the system asks for reduced motion.

In orbit view, drag to look around. Touch buttons also appear in narrow or short
windows.

## Layout

| Folder | Holds |
| --- | --- |
| `kit/` | shared package `simkit`: maths, meshes, draw list, shaders, cameras, input, post-processing, fixed step, sky, light, shadow, rain, spray, glow, beam, sound helpers |
| `games/harbour/` | Harbour Run: world, vehicle, city, traffic, water, sounds |
| `games/train/`, `boat/`, `tractor/`, `plane/`, `fire/`, `rocket/`, `digger/` | the seven games listed above |
| `games/sample/` | the smallest game on the kit, to copy |
| `host-shim/` | the page and the JavaScript host, shared by all games |

To start another game on the kit, read [docs/KIT.md](docs/KIT.md).
See [docs/LAYERS.md](docs/LAYERS.md) for how it was built up.

## What stays in JavaScript

The host handles only what the browser requires: creating the WebGL objects
(including the multisampled pictures), sizing the canvas (pixel ratio capped at
2), collecting key and pointer events, detecting a touch screen, reading the
reduced-motion preference, timing frames, pausing when the tab is hidden, copying
the sound samples into Web Audio and setting the gains and rates Blood asks for,
the mute button (it presses M), copying the HUD and button text from the module
into the page, and measuring the module size and frame rate.

## Not verified

Not tested on a physical phone, tablet or game controller. Every game was started in
Chromium and WebKit at phone, tablet and laptop sizes, with simulated touch. The sound
has been checked by its numbers (buffers, gains, context state), not tuned by ear.
The frame rate has only been measured on a Mac.
