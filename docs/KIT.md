# simkit: read this before starting a game

`kit/` is the shared Blood package (`simkit`). Each game is a package under
`games/`. All games share one host (`host-shim/`) and one build script.

```
workspace.blood     Workspace { members: ["kit", "games/harbour", "games/sample"] }
kit/                package simkit: generic maths, meshes, drawing, sound
games/harbour/      Harbour Run
games/sample/       a small complete game: copy this
host-shim/          the page and the JavaScript host
build.sh            ./build.sh <game>  writes build/<game>/index.html
```

## Before you start

| Need | Note |
| --- | --- |
| Blood **0.0.28** | `blood --version` must say exactly this; it lives in `~/.blood/bin` |
| Node.js | Packing and tests; tested with 26 |
| `clang` | The macOS system one, given to Blood as `BLOOD_CC` |
| `wasm-ld` | From LLVM or wasi-sdk, given as `BLOOD_WASM_LD` or found on `PATH` |

`.tools/` (the local copy of wasi-sdk) is **not in git**. A fresh clone or worktree
does not have it, so point `BLOOD_WASM_LD` at a `wasm-ld` that exists. `build.sh`
picks up `.tools/wasi/bin/wasm-ld` by itself when the folder is there; `blood`
run by hand does not.

```sh
export PATH="$HOME/.blood/bin:$PATH" BLOOD_CC=/usr/bin/clang
export BLOOD_WASM_LD=/path/to/wasm-ld
./build.sh sample
python3 -m http.server 4193 --bind 127.0.0.1 -d build   # any free port
```

Then open `http://127.0.0.1:4193/sample/`. Give each server its own port when more
than one person is building.

## Start a new game

For a game called `boats`:

1. `cp -R games/sample games/boats`
2. In `games/boats/package.blood` set `name: "boats"`. Keep the `simkit`
   dependency and the `ffi.symbols` list.
3. In every `.blood` file under `games/boats/src` change `namespace sample` to
   `namespace boats`.
4. Add `"games/boats"` to `members` in `workspace.blood`.
5. Change `sim_title`, `sim_help` and `sim_hud` in `exports.blood`, and `pads`
   and `look` in `world.blood`.
6. `./build.sh boats`, then serve `build/` and open `/boats/`.

Folder name and package name must match: `build.sh` uses one word for both.

Run Blood from the repository root, never from inside a package, with the
environment above:

```sh
blood load .
blood check boats
blood test
```

`sample/src/world.blood` is the game loop to copy:

- `pads` and `look` declare the game's buttons and its sky.
- `world_new` builds every mesh once and keeps the list.
- `update(inp)` reads the buttons, merges them with the keys, runs physics in
  fixed ticks, moves the camera, picks the pressed spot and sets the sounds.
- `render(inp, out)` blends the two newest ticks and writes the draw list.

The sample shows own buttons with labels and keys, its own look, its own shader
program and uniform, a one-shot horn and three tests. Harbour uses the older
fixed driving buttons; a new game should use pads.

## Conventions

- Metres, seconds, radians. `y` is up. Yaw 0 faces +z; a positive yaw turns
  towards +x. `m4_yaw(pos, yaw)` places a model that way.
- Matrices are column-major.
- Triangles are counter-clockwise seen from the front.
- Screen and pointer positions are CSS pixels. `pixels_wide` and `pixels_high`
  are the canvas's own pixels, used for offscreen pictures.

## Public names

A game writes `simkit.name` for a free function, type or constant. Methods are
called on the value: `m.block(...)`, `d.mesh(...)`.

### Maths (`math.blood`)

| Name | Meaning |
| --- | --- |
| `PI`, `TAU` | Half and full turn in radians |
| `V3 { x, y, z }`, `v3(x, y, z)` | Vector |
| `a.add(b)`, `a.sub(b)`, `a.scale(s)` | Sum, difference, multiple |
| `a.dot(b)`, `a.cross(b)` | Dot and cross product |
| `a.len()`, `a.norm()`, `a.lerp(b, t)` | Length, unit vector, blend |
| `clampf(x, lo, hi)`, `lerpf(a, b, t)` | Clamp and blend numbers |
| `smooth_to(current, target, rate, dt)` | Ease towards a target at any frame rate |
| `wrap_angle(a)` | Bring an angle into -PI..PI |
| `M4`, `m4_identity()` | 4x4 matrix and the identity |
| `m4_basis(x, y, z, t)` | Matrix from three axes and a position |
| `m4_yaw(pos, yaw)`, `m4_rot_x(pos, a)`, `m4_rot_z(pos, a)` | Position plus one rotation |
| `m.mul(n)` | Matrix product |

### Random numbers (`rng.blood`)

| Name | Meaning |
| --- | --- |
| `Rng`, `rng_seed(seed)` | Same seed, same sequence |
| `r.unit()`, `r.range(lo, hi)` | Next number in 0..1 or lo..hi |

### Meshes (`mesh.blood`)

| Name | Meaning |
| --- | --- |
| `Mesh`, `mesh_new()` | Triangle list being built |
| `VERTEX_FLOATS` | 12: position, normal, colour, material |
| `Mat`, `paint(r, g, b)` | Matte colour |
| `surface(r, g, b, rough, metal)` | Colour with roughness and metalness |
| `glow(r, g, b, amount)` | Colour that gives off its own light |
| `mat.tint(k)` | Same material, colour scaled |
| `m.vert(p, n, mat)` | One raw vertex |
| `m.tri(a, b, c, mat)`, `m.quad(a, b, c, d, mat)` | Flat triangle or quad |
| `m.floor(x0, z0, x1, z1, y, mat)` | Upward rectangle |
| `m.block(x0, y0, z0, x1, y1, z1, mat)` | Axis-aligned box |
| `m.obox(c, hx, hy, hz, yaw, mat)` | Turned box from centre and half sizes |
| `m.hexa(b0, b1, b2, b3, t0, t1, t2, t3, mat)` | Solid from a bottom and a top ring |
| `m.cylinder(c, r0, r1, h, sides, mat)` | Upright prism or cone |
| `m.axle_cylinder(c, r, half_w, sides, mat)` | Wheel with its axle along x |
| `m.triangles()` | Triangle count |
| `screen_mesh()` | Full-screen triangle for sky and post |
| `disc_mesh()`, `arrow_mesh()` | Flat shapes for the touch buttons |

### Input, buttons and overlay (`input.blood`, `hud.blood`)

| Name | Meaning |
| --- | --- |
| `INPUT_FLOATS` | Size of the oldest input block still read in full, 40 |
| `read_input(raw)` | Decode the host's block into `Input` |
| `Input` | `dt, width, height, pixels_wide, pixels_high, calm, touch, keys, camera_key, reset_key, rain_key, mute_key, px, py, codes` (DOM codes of the held keys), `ids, typed, analog, easy, finger_last, away` |
| `Controls`, `no_controls()` | `throttle, back, left, right, handbrake` |
| `BTN_LEFT, BTN_RIGHT, BTN_GAS, BTN_BRAKE, BTN_DRIFT, BTN_CAMERA, BTN_RESET, BTN_RAIN` | Button numbers 0..7 |
| `ALL_BUTTONS` | Mask with all eight |
| `Button`, `buttons(width, height)` | Where each button sits |
| `touch_layout(inp)` | True on touch screens and small windows |
| `read_touches(inp, shown)`, `Touches` | `held` buttons and a `free` pointer for orbiting |
| `NO_POINTER` | `free` when no pointer is spare |
| `with_buttons(keys, held)` | Keys plus held driving buttons |
| `hud_begin(d, out)` | Start the flat overlay |
| `draw_pointer(d, out, inp, bearing, disc, arrow)` | Arrow towards a goal |
| `draw_buttons(d, out, inp, held, shown, disc, arrow)` | The fixed driving buttons |
| `mark(d, out, inp, mesh, x, y, r, turn)` | Draw a flat mesh at a screen spot |

The `BTN_*` set is the fixed driving layout Harbour Run uses: pick buttons with a
mask such as `(1 << simkit.BTN_LEFT) | (1 << simkit.BTN_GAS)` and pass the same
mask to `read_touches` and `draw_buttons`. Anything else should use pads.

### Your own buttons (`pads.blood`)

Declare them once; the kit lays them out, reads them, draws the discs and names
them. They show on every screen, desktop included.

```blood
pub fn pads() -> Vec<simkit.Pad> {
    let all: Vec<simkit.Pad> = []
    //            id        label   place                size              hold   key
    all.push(simkit.pad(PAD_GO, "Go", simkit.PAD_LOW_RIGHT, simkit.PAD_BIG, true, 0))
    all.push(simkit.pad(PAD_HORN, "Horn", simkit.PAD_LOW_MID, simkit.PAD_MEDIUM, false, 72))
    all
}
```

| Part | Meaning |
| --- | --- |
| `id` | 0..31, the bit this button sets. Unique per game |
| `label` | Written over the disc by the host, at 16px or more. Keep it short |
| `place` | `PAD_LOW_LEFT`, `PAD_LOW_MID`, `PAD_LOW_RIGHT`, `PAD_TOP_RIGHT` |
| `size` | Radius wanted: `PAD_BIG` 44, `PAD_MEDIUM` 36, `PAD_SMALL` 30. Shrinks to fit, never below `PAD_LEAST` 22 |
| `hold` | True: read it from `held`. False: read it from `pressed` |
| `key` | A DOM key code that does the same, or 0 |

In `update`:

```blood
let touch = simkit.read_pads(all, inp, w.down)
w.down = touch.down                       // keep it: it finds the press edge
if (touch.held & (1 << PAD_GO)) != 0 { ... }      // every frame while down
if (touch.pressed & (1 << PAD_HORN)) != 0 { ... } // one frame per press
```

`touch.free` is the first finger or mouse on no button, or `NO_POINTER`.

In `render`, after `hud_begin`, call
`simkit.draw_pads(mut d, mut out, inp, pads(), w.down, MESH_DISC)`. For the labels,
export `sim_labels` and list it in `ffi.symbols`:

```blood
@export("sim_labels")
pub fn export_labels(h: u64, width: f32, height: f32, mut out: [u8]) -> u32 {
    simkit.copy_text(simkit.label_lines(pads(), width, height), mut out)
}
```

- `pads_fit(pads, width, height)` is true when every disc is at least 44px across,
  on screen and clear of the others. Test it at 375x667, 667x375, 768x1024 and
  1280x720, as `sample` does. Too many buttons will not fit: ask the test.
- `pad_layout(pads, width, height)` gives the discs if you want to draw on them.
- The bottom 46px are left for the host. Bottom groups stay in the lower part of
  the screen.
- A pad's `key` does not stop the kit's own meaning of that key. Avoid W, A, S, D,
  the arrows, Space and M unless you want both.
- A pad key also counts while the mouse or a finger is down; the two merge.
- A stage or level picker is a set of tap pads shown while choosing: give
  `read_pads`, `draw_pads` and `label_lines` the list for the current screen
  (`sim_labels` gets the world handle, so it can look).

### Fixed step (`step.blood`)

| Name | Meaning |
| --- | --- |
| `MAX_STEP` | 0.05 s, the longest frame that is caught up |
| `Steps`, `steps_new(tick)` | Accumulator for a fixed tick |
| `s.add(dt)` | Take in a displayed frame, clamped |
| `s.next()` | True while a tick is due, and uses it |
| `s.blend()` | Fraction of a tick left, for interpolation |
| `lerp_angle(a, b, t)` | Blend angles the short way |

### Cameras (`camera.blood`, `chase.blood`, `box.blood`)

| Name | Meaning |
| --- | --- |
| `Camera { eye, target, fov }` | A view |
| `perspective(fovy, aspect, near, far)`, `look_at(eye, target)` | Projection and view matrices |
| `sphere_visible(vp, c, radius)` | False when a sphere is wholly off screen |
| `Box2 { x0, z0, x1, z1 }` | Ground rectangle the camera stays out of |
| `ChaseSpec`, `chase_spec()` | Camera distances; defaults suit a car |
| `Rig`, `rig_new()` | Chase and orbit camera state |
| `rig.toggle()` | Swap chase and orbit |
| `rig.follow(pos, yaw, speed, inp, free, boxes, spec)` | Move the camera each frame |
| `rig.camera(speed, spec)` | The resulting `Camera` |

`ChaseSpec` fields: `aim_height, back, back_per_speed, rise, look_ahead,
orbit_back, orbit_rise, block, fov`.

### Drawing (`gfx.blood`, `passes.blood`)

| Name | Meaning |
| --- | --- |
| `Draw`, `draw_new()` | Draw list writer |
| `d.pass(out, target, w, h, samples)` | Choose a target and clear it |
| `d.program(out, id)` | Choose a shader |
| `d.sampler(out, slot, unit)` | Point a sampler at a texture unit |
| `d.float`, `d.vec3`, `d.vec3s`, `d.vec4`, `d.matrix` | Set a uniform |
| `d.mesh(out, id)` | Draw a mesh |
| `d.state(out, depth, write, blend, cull)` | Blend 0 off, 1 alpha, 2 add; cull 0 none, 1 back, 2 front |
| `d.end(out)` | Close the list, return its length |
| `aspect_of(inp)`, `view_fovy(fov, aspect)` | Screen shape; wider view on tall phones |
| `view_proj(cam, fovy, aspect)`, `flat_ahead(cam)` | Combined matrix; camera direction on the ground |
| `shadow_pass(d, out, light)` | Begin the shadow map |
| `lit_begin(d, out, light, harmonics, time, wet)` | Set up the lit shader |
| `mirror_pass(d, out, inp)` | Begin the wet-ground reflection |
| `scene_pass(d, out, inp, wet)` | Begin the visible picture; call even when dry |
| `draw_sky(d, out, cam, fovy, aspect, time, wet, screen)` | Sky behind everything |
| `glow_begin(d, out, vp, eye, time, clip, front, back, around)` | Begin halos and light pools |
| `draw_beam(d, out, vp, model, eye, time, ink, strength, mesh)` | Sweeping light beam |
| `draw_spray(d, out, vp, eye, model, vel, axle, time, amount, mesh)` | Spray behind two wheels |
| `draw_rain(d, out, vp, eye, time, wet, mesh)` | Falling rain |

`out` is always passed as `mut out`, and the writer as `mut d`.

### Your own look (`look.blood`)

`Look` holds what makes a game's day its own. Start from `day()` or `evening()`
(Harbour's), change fields, and return it from one function:

```blood
pub fn look() -> simkit.Look {
    let l = simkit.day()
    l.sun = simkit.v3(0.45, 0.72, 0.53)
    l.sunlight = simkit.v3(1.0, 0.96, 0.88)
    l.haze = 0.0016
    l
}
```

| Fields | Meaning |
| --- | --- |
| `sun`, `sunlight` | Direction to the sun, and its colour and strength |
| `zenith, mid, horizon, sunward, halo, ground, disc` | Sky colours |
| `cloud, cloud_sunlit, clouds` | Cloud colours and amount |
| `haze` | Fog density |
| `exposure, contrast, saturation, vignette` | Final grade |
| `bloom, bloom_from` | Glow strength and where it starts |
| `focus_x, focus_y, shadow_half` | Where the sharp middle sits; half width of the shadow area in metres |

Use the `_with` form of each call, **all of them**, or the sky and the light will
disagree:

| Instead of | Call |
| --- | --- |
| `shader_source(prog, stage, room)` | `shader_source_with(prog, stage, room, look)` |
| `shadow_matrix(centre)` | `shadow_matrix_with(look, centre)` |
| `lit_begin(d, out, ...)` | `lit_begin_with(d, out, look, light, harmonics, time, wet)` |
| `draw_sky(d, out, ...)` | `draw_sky_with(d, out, look, cam, fovy, aspect, time, wet, screen)` |
| `draw_post(d, out, ...)` | `draw_post_with(d, out, look, wide, high, blur, screen)` |
| `sky_harmonics()` | `sky_harmonics_with(look)` |
| `env_level(level, out)` | `env_level_with(look, level, out)` |

`sky_glsl(look)` is `skyColour` and fog for a shader written from scratch.

**Optional effects.** Rain: pass `wet` 0.0 and do not call `mirror_pass` or
`draw_rain`. Motion blur: pass `no_smear()`. Beam, spray, glow and headlamps:
do not call them (headlamps are dark unless a game sets `U_HEAD`); use
`NO_ROOM` for no lit windows.

### Sky, light, shadow (`sky.blood`, `ibl.blood`, `shadow.blood`)

| Name | Meaning |
| --- | --- |
| `sun_dir()` | Direction to the sun |
| `SKY_GLSL` | `skyColour` for your own shaders |
| `env_radiance(d)` | Light arriving from a direction |
| `sky_harmonics()` | Nine ambient-light terms; compute once |
| `ENV_WIDTH`, `ENV_LEVELS`, `env_level(level, out)` | Prefiltered sky map |
| `SHADOW_SIZE`, `shadow_matrix(centre)` | 2048 px shadow map around a point |

### Rain, spray, glow, beam

| Name | Meaning |
| --- | --- |
| `MIRROR_Y`, `MIRROR_CLIP`, `MIRROR_MAX` | Mirror height, clip height, largest mirror size |
| `wetness(wet, raining, dt)` | Ease the ground wet or dry |
| `mirror_matrix()`, `mirrored(p)` | Reflection in the ground plane |
| `rain_mesh()`, `RAIN_VS`, `RAIN_FS` | Raindrops and their shader |
| `SPRAY_PER_WHEEL`, `spray_strength(wet, speed)` | Particle count and how hard it sprays |
| `spray_mesh()`, `SPRAY_VS`, `SPRAY_FS` | Spray particles and shader |
| `glow_quad(m, at, radius, ink, strength, kind, face)` | Add one halo or pool to a mesh |
| `HALO`, `POOL`, `PULSE` | Values for `kind` |
| `lamp_gain(wet)` | Brighter lamps in rain |
| `GLOW_VS`, `GLOW_FS` | Glow shader |
| `BEAM_LENGTH`, `BEAM_NEAR`, `BEAM_SPREAD`, `BEAM_DIP` | Beam shape |
| `beam_model(at, turn, time)`, `beam_mesh()` | Turning beam transform and cones |
| `BEAM_VS`, `BEAM_FS` | Beam shader |

### Post (`post.blood`)

| Name | Meaning |
| --- | --- |
| `smear(speed, turn, calm)`, `Smear` | Motion blur amount; none when `calm` |
| `draw_post(d, out, wide, high, blur, screen)` | Bloom and finish onto the screen |
| `SCENE_UNIT`, `BRIGHT_UNIT`, `SOFT_UNIT` | Picture targets 3, 4, 5 |
| `SCENE_SAMPLES` | 4x multisampling |
| `BLOOM_FROM` | Brightness where bloom starts |
| `POST_VS`, `BLOOM_FS`, `POST_FS` | Post shaders |

### Shaders (`shaders.blood`)

| Name | Meaning |
| --- | --- |
| `PROG_LIT, PROG_DEPTH, PROG_SKY, PROG_OWN, PROG_HUD, PROG_RAIN, PROG_SPRAY, PROG_GLOW, PROG_BEAM, PROG_BLOOM, PROG_POST` | Program numbers 0..10 |
| `PROG_COUNT` | 11 |
| `U_VP, U_MODEL, U_CAM, U_SUN, U_SHADOW_MAT, U_SHADOW, U_TIME, U_RIGHT, U_UP, U_FWD, U_TINT, U_SH, U_ENV, U_HUD, U_ROT, U_REFL, U_CLIP, U_WET, U_VEL, U_AXLE, U_HEAD, U_HEAD_DIR, U_SRC, U_GLOW, U_POST` | Uniform slots 0..24 |
| `UNIFORMS` | The uniform names in slot order |
| `HEAD` | First lines of every shader |
| `NO_ROOM` | `room` code for games without windows |
| `shader_source(prog, stage, room)` | GLSL for a kit program; stage 0 vertex, 1 fragment |

### Sound (`synth.blood`, `mix.blood`)

| Name | Meaning |
| --- | --- |
| `SOUND_RATE` | 22050 samples a second |
| `seconds(n)`, `time_of(i)` | Seconds to samples and back |
| `wave(hz, t)` | Sine wave |
| `normalise(v)` | Scale to a safe peak |
| `seamless(long, fade)` | Make a loop with no click |
| `hiss(length, low, high, seed)` | Filtered noise |
| `engine_voice()`, `squeal_voice()`, `rain_voice()`, `sea_voice()`, `chime_voice()` | Ready-made sounds |
| `MASTER` | Overall volume, 0.8 |
| `Mixer`, `mixer_new(loops)` | Levels for each voice; `loops` is one flag per id |
| `mixer.key(pressed)` | Mute toggle on key press |
| `mixer.voice(id, gain, rate)` | Set a voice's loudness and speed |
| `mixer.shot(id, start)` | Start one-shot voice `id` this frame, or not; call every frame |
| `mixer.write(out)`, `mixer.label()` | Send to the host; button text |

On a game pad the bumpers pick any on-screen button (it gets a white outline)
and X presses it, so a game needs no pad mapping of its own. Driving lets go of
the pick. Holding X holds the button. Back (Select, View) presses the button
labelled Menu, Close or Reset without picking it first; in a game with no
on-screen buttons it sends R. Give a new menu or restart button one of those
words, and make every level or restart choice a button.

### Driving controls (`drive.blood`)

One layer for touch, keys and game pads. Keep a `simkit.DriveControls` in the
`World` (`simkit.drive_controls()`), and once per frame, before the buttons:

```blood
let d = w.drive.read(inp, inp.dt, w.speed)   // speed in metres a second
// d.steer -1..1 (+1 full left), d.throttle 0..1, d.brake 0..1, d.handbrake
let touch = simkit.read_pads_beside(pads(), inp, w.down, w.drive)

// render, after hud_begin
w.drive.draw(mut d, mut out, inp, MESH_DISC)
// sim_labels
text.push(w.drive.label_lines(width, height))
// exports.blood, and "sim_drive" in ffi.symbols in package.blood
@export("sim_drive")
pub fn export_drive() -> u32 { 1 }
```

- Brake at a standstill meaning reverse is the game's choice.
- `w.drive.uses(i)` is true when finger `i` is working a control, so it is not for
  the camera. `read_pads_beside` already allows for it.
- The two lower corners belong to these controls: put buttons of your own
  elsewhere, such as `PAD_TOP_RIGHT`.
- Touch: slide the left thumb to steer; gas and brake press harder higher up;
  "Drift" is the handbrake. Keys ramp, gentler at speed. Nothing is drawn while
  keys, mouse or a pad are in use.
- **Easy drive** is automatic gas: one finger steers, one wide button brakes. It is
  **on** by default on touch, because a small child can manage one thumb long
  before two, and the car still waits for the first touch. The player's choice is
  remembered. After time away the car waits for a touch again; `w.drive.reset()`
  does the same when a game puts the car back. A finger still held counts as a touch.
- It does not stop by itself while the page is showing and nobody touches it.

**Ways of steering.** On touch screens the host shows a second button that cycles
them, remembered across games and visits. A game does nothing for this: `read`,
`draw` and `label_lines` follow the input block. All three work with Easy drive,
and keys and pads work the same in each.

- **Slide** (the default): the left thumb slides.
- **Wheel**: a steering wheel, lower left. Grab it anywhere and turn it round its
  middle, 120 degrees to full lock; let go and it springs back. It turns with the
  car whatever is steering it. With reduced motion it does not spin back.
- **Tilt**: turn the device like a wheel, full lock at about 30 degrees. Level is
  however it was held when tilting began; a small wobble is ignored. A touch on
  the left starts the easy gas. Offered only where the sensor speaks (an iPhone or
  iPad asks first). If it is refused, missing or stops, the slide comes back and a
  short note says so.

A change of way, a turned screen and time away all start again from straight.

### Vibration (`haptic.blood`)

A gentle buzz for phones and tablets that can vibrate. Keep a `simkit.Haptics`
in your `World`, ask for a cue when something happens, and let the host drain it.

| Name | Meaning |
| --- | --- |
| `Haptics`, `haptics_new()` | The waiting cue and the gap since the last one |
| `.tap()` | Light tap: a button the child pressed |
| `.bump()` | Soft bump: nudging a fence or a post |
| `.thud()` | Heavy thud: a hard landing or a big load set down |
| `.success()` | Three short pulses: a job or level done |
| `.rumble()` | Tiny tick: rough ground or a straining engine; safe to call every step |
| `.tick(dt)` | Call once a frame, before asking for cues |
| `.drain(out) -> u32` | Writes on, off, on... in milliseconds; 0 for nothing |

Only one cue waits at a time and the stronger one wins (success, thud, bump,
tap, rumble). A short gap follows each cue; a stronger cue may break it.

```
// world.blood
buzz: simkit.Haptics,              // in World
buzz: simkit.haptics_new(),        // in world_new
w.buzz.tick(inp.dt)                // once a frame
if landed { w.buzz.thud() }

// exports.blood, and "sim_haptic" in ffi.symbols in package.blood
@export("sim_haptic")
pub fn export_haptic(h: u64, mut out: [f32]) -> u32 {
    let .Some(w) = std.hot.try_box_take<World>(h) else { return 0 }
    let n = w.buzz.drain(mut out)
    std.hot.box_put(h, move w)
    n
}
```

The host calls it once after each frame. It vibrates only where the browser can
(`navigator.vibrate`: Android; not iPhone or iPad), only after the player has
touched the page, and never while the tab is hidden. On a touch device that can
vibrate, a button beside the sound button turns it off; that choice is separate
from mute and is remembered.

### Host helpers (`host.blood`)

| Name | Meaning |
| --- | --- |
| `copy_text(text, out)` | Write a string for the host |
| `copy_floats(v, out)` | Write floats; returns the count even if `out` is too small |
| `sound_info(loops, out)` | Voice count, rate and loop flags |

## Cinema

`simkit.Cinema` plays a short camera shot: an opening once a visit, a finish shot when a job is done.

    // in World:        shot: simkit.Cinema        (simkit.cinema_new())
    // level starts:    w.shot.open(path, 3, 3.4, inp)
    // every other frame: let _ = w.shot.step(inp)
    // while holding:   do not tick the game or feed its step clock
    // job done:        w.shot.finish(path, 4, 2.6, inp)
    // drawing:         let cam = w.shot.camera(live_camera)
    // overlay:         w.shot.draw(mut d, mut out, inp, quad), before the buttons
    // leaving a level: w.shot.stop()

- A path is up to four `simkit.ShotPoint` values: offsets of the eye and the aim from the game's camera, and
  extra field of view. End an opening, and start and end a finish, on `simkit.live_point()`, so the
  picture cannot jump.
- Any new key or finger ends the shot inside `step`. Call `step` before the game reads the frame's input,
  so the same press is also the first move. What was already held does not count.
- `holding()` is true during an opening, `playing()` during either shot, `stop()` ends one.
- With reduced motion (`inp.calm`) there is no shot.
- `quad` is a mesh from -1 to 1 (`simkit.shot_mesh()`), not `screen_mesh`, which is a triangle.
- A game that starts straight into play opens on its first frame; tests call `spend()` to skip that.
- Keep offsets above the ground: the shot does not know where it is.
- Bars are 7% of the height (22 to 64 points). Nothing is allocated and there is no extra pass.

## Export contract

Every game exports these and lists them in `ffi.symbols`. The handle is the boxed
`World`. Copy `sample/src/exports.blood` and change the bodies.

| Export | Returns |
| --- | --- |
| `sim_init(seed) -> u64` | World handle |
| `sim_title(out)`, `sim_help(out)` | Page title and canvas label (512 bytes), read at build time |
| `sim_program_count()` | Number of shader programs |
| `sim_shader(prog, stage, out)` | GLSL text (65536 bytes) |
| `sim_uniforms(out)` | Space-separated uniform names |
| `sim_mesh_count(h)`, `sim_mesh(h, id, out)` | Meshes; the float count comes back even with an empty `out` |
| `sim_frame(h, input, out)` | Updates and draws; returns the draw list length |
| `sim_stats(h, out)` | `[triangles in world, triangles drawn]` |
| `sim_hud(h, touch, out)` | Overlay text (256 bytes); first line is the large one |
| `sim_env(level, out)` | One sky mip level; 0 floats past the last |
| `sim_sound_label(h, out)` | Sound button text |
| `sim_mix(h, out)` | `[master, (gain, rate) per voice, a start flag per one-shot in id order]` |
| `sim_sound_info(out)` | `[voices, rate, loop flag per voice]` |
| `sim_sound(id, out)` | Samples of one voice |
| `sim_progress(h)` | Optional, with `sim_restore`. One number for how far the child has got; 0 means nothing to keep. The host stores it when it changes |
| `sim_restore(h, saved)` | Optional. Called once after `sim_init` with a stored number. Ignore any value `sim_progress` could not have given |
| `sim_labels(h, width: f32, height: f32, out)` | Optional. Pad labels (2048 bytes), `x, y, radius, label` per line |
| `sim_haptic(h, out) -> u32` | Optional. After each frame: up to 16 floats, a vibration pattern in milliseconds; returns the count |
| `sim_drive() -> u32` | Optional. Return 1 if the game uses the driving controls: the host then offers "Easy drive" and "Steer" on touch screens |

The module imports nothing. Exports take the box with
`std.hot.try_box_take<World>(h)` and must put it back with
`std.hot.box_put(h, move w)` before returning.

## Input

45 floats. The first 32 have not moved, and a module that reads only those runs unchanged:
`[dt, width, height, touch, keyCount, key x8, calm, pointerCount, (id, x, y) x5, pixelsWide, pixelsHigh]`

A pointer's id is a small number from 1, the same while that finger stays down.

| Slot | `Input` | Meaning |
| --- | --- | --- |
| 32, 33 | `analog.x`, `analog.y` | Pad stick, -1..1, right and down positive |
| 34, 35 | `analog.gas`, `analog.brake` | Right and left trigger, 0..1 |
| 36 | (used for `typed`) | How many key codes at the end of the list were made from the stick and triggers |
| 37 | `easy` | 1 when the player has automatic gas on |
| 38 | `finger_last` | 1 when a finger is what was used last |
| 39 | `away` | 1 for one frame after the page was hidden, lost the window or lost the picture |
| 40 | `steer_mode` | `STEER_SLIDE` 0, `STEER_WHEEL` 1, `STEER_TILT` 2 |
| 41, 42 | `tilt.beta`, `tilt.gamma` | The device's `deviceorientation` angles, degrees |
| 43 | `tilt.screen` | `screen.orientation.angle`, degrees |
| 44 | `tilt.live` | 1 while the sensor is speaking |

Slots 40 to 44 are filled only for games exporting `sim_drive`. A block of 40
floats, from an older page, steers by sliding.

Keys are DOM key codes:

| Codes | Meaning |
| --- | --- |
| 87, 38 (W, up) | `keys.throttle` |
| 83, 40 (S, down) | `keys.back` |
| 65, 37 (A, left) | `keys.left` |
| 68, 39 (D, right) | `keys.right` |
| 32 (Space) | `keys.handbrake` |
| 67 (C) | `camera_key` |
| 82 (R) | `reset_key` |
| 84 (T) | `rain_key` |
| 77 (M) | `mute_key`; the sound button also sends it |

The `_key` flags and `inp.codes` are true for as long as the key is held. To act
once per press, give the key to a tap pad, or keep last frame's value and act on
the change. Any other key: give it to a pad, or look in `inp.codes`. A tap shorter
than a frame is still seen once.

## Draw list

A flat list of floats:

| Words | Meaning |
| --- | --- |
| `1, target, w, h, samples` | Pass. Target 0 screen, 1 shadow map, 2+ picture on that texture unit |
| `2, program` | Use a program |
| `3, slot, kind, count, values` | Uniform; kind 0 sampler, 1, 3, 4, 16 floats |
| `4, mesh` | Draw |
| `5, depth, write, blend, cull` | State |
| `0` | End |

Keep this order each frame. Harbour uses all of it; `sample` leaves out 2 and 6,
and draws its own-program mesh at 3.

1. `shadow_pass`, then every caster.
2. `lit_begin`, then `mirror_pass` and the reflected scene (only when wet).
3. `scene_pass`, camera uniforms, solid meshes. Then `own_begin` and your own
   solid meshes, so the sky is not painted where they are.
4. `draw_sky`, so covered pixels are skipped.
5. See-through things: your own programs, markers, water; farthest first, depth
   test on and depth write off.
6. Additive effects: glow, beam, spray, rain.
7. `draw_post`.
8. `hud_begin`, `draw_pointer`, `draw_buttons` or `draw_pads`.

`scene_pass` must run even when dry: it points the reflection sampler at a unit
that does not clash with the shadow sampler. WebGL refuses to draw when two
sampler types share a unit.

## Shaders

- GLSL ES 3.00, written as Blood multi-line strings. `HEAD` goes first.
- Mesh attributes: `location 0` position, `1` normal, `2` colour, `3` material
  (`roughness, metalness, glow`). A material glow below -0.5 marks a window;
  its seed is `-glow - 1` and the game's `room` function paints what is behind it.
- Uniform names start with `u`, varyings with `v`, attributes with `a`.
- The host looks up only the names `sim_uniforms` returns.

### Add your own program

`PROG_OWN` (3) is free in every game. `own_shader` gives it the kit's mesh vertex
shader, the sky, fog, sunlight and shadows; you write your uniforms and `main`:

```blood
pub const RING_BODY: str = """
    uniform float uPulse;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 c = shade(vColour * uPulse, n);
      outColour = vec4(finish(fogMix(c, vWorld - uCam, uSun)), 1.0);
    }
"""
```

```blood
// sim_shader
let text = if prog == simkit.PROG_OWN {
    simkit.own_shader(stage, RING_BODY, look())
} else {
    simkit.shader_source_with(prog, stage, simkit.NO_ROOM, look())
}

// render: once a frame, then your uniforms and meshes
simkit.own_begin(mut d, mut out, simkit.PROG_OWN, l, light, w.harmonics, vp, cam.eye, w.time)
d.float(mut out, U_PULSE, pulse)
d.mesh(mut out, MESH_RING)
```

Inside `main` you have `vWorld, vNormal, vColour, vMat, vScreen`, the uniforms
`uCam, uSun, uTint, uSH, uTime`, and `shade(albedo, n)` and `sunlight(world, n)`.
Set `U_MODEL` before a mesh that moves. A program that moves vertices (a water
surface, say) writes its own vertex shader instead: start from `MESH_VS`, build
the text with `HEAD`, `sky_glsl(look)` and `OWN_LIGHT_GLSL`. `own_shader`'s shadow
pass is the kit's, so moved vertices do not move their shadows.

For more programs, use numbers from `simkit.PROG_COUNT` upwards and return the
larger count from `sim_program_count`. No game does this yet.

### Add your own uniform

**Never edit `UNIFORMS` in the kit.** Every game would fight for slot 25 and
Harbour's comparison test would fail. Return the kit's names followed by yours,
and number yours from `simkit.UNIFORM_COUNT` (25) in the same order:

```blood
const U_PULSE: u32 = simkit.UNIFORM_COUNT          // 25
const U_WAVE: u32 = simkit.UNIFORM_COUNT + 1       // 26

@export("sim_uniforms")
pub fn export_uniforms(mut out: [u8]) -> u32 {
    let names = ""
    names.push(simkit.UNIFORMS)
    names.push(" uPulse uWave")
    simkit.copy_text(names, mut out)
}
```

### Add a mesh

Build it in a function, push it in `world_new`, and give its index a `const`.
The index is its id in `d.mesh`. Meshes are uploaded once at start, so move them
with `U_MODEL`, not by rebuilding.

### Add a sound

1. Make samples: a kit voice, or your own `Vec<f32>` using `seconds`,
   `time_of`, `wave` and `hiss`. Call `normalise`, and `seamless` for loops.
2. Return it from `sim_sound` for its id.
3. Add its loop flag to `sim_sound_info`.
4. Set its level and speed each frame with `mix.voice(id, gain, rate)`; for a
   one-shot also call `mix.shot(id, condition)`.

Keep one list of loop flags and give it to both `mixer_new` and `sound_info`, and
dispatch `sim_sound` by id, as `sample/src/sounds.blood` does:

```blood
pub fn sound_loop_list() -> Vec<bool> {
    let loops: Vec<bool> = [true, false]   // 0 engine loops, 1 horn plays once
    loops
}
```

`shot` starts that voice from the top when its condition is true, so the
condition must hold for one frame only: a pad's `pressed` bit, or a change you
detect against last frame's state. Call it every frame, true or false. Each
one-shot has its own flag, so one does not set off the others. Browsers start
sound only after a key press or touch.

### Pick a spot in the world (`pick.blood`)

`pick_ground(cam, fovy, inp, px, py, ground, far)` returns where the ray through a
screen spot meets the flat plane `y = ground`, or nothing if it misses or is
farther than `far`. Use the same `cam` and `fovy` you draw with. For a press
rather than a hold, act when `touch.free` appears and was not there last frame.

## Phones and browsers

The host needs WebGL 2 and 64-bit numbers between WebAssembly and JavaScript:
about Chrome 85, Samsung Internet 14, Firefox 79 and Safari 15. Anything older
gets a plain message instead of a blank page.

What the host does on its own, so a game does not have to:

- **Slow devices.** When frames stay slow the picture is drawn at fewer pixels,
  then without smoothing; it recovers when things are calm. `inp.width` and
  `inp.height` do not change, so pads and text stay put. `inp.pixels_wide` and
  `inp.pixels_high` are the size actually drawn.
- **Notches and home bars.** The canvas stays inside the safe area, and pointer
  positions are measured from its corner.
- **Game controllers.** The stick or cross sends W A S D; A Space, B H, Y C;
  the left and right triggers S and W; Start is Enter; Back works the Menu, Close
  or Reset button. A game that takes keys needs nothing more.
  The stick and triggers are also sent whole, for the driving controls.
- **Children's tablets.** No page scroll, pull to refresh, pinch or double-tap
  zoom, text selection or long-press menu. A device that had to shrink the picture
  starts next time where it ended, and climbs back if it has time to spare.
- **Home screen.** The front page has a manifest. There is no offline copy, so a
  new version is never held back by an old one.

## Limits

| Thing | Limit |
| --- | --- |
| Draw list | 32768 floats; extra words are dropped without an error |
| Module | under 300 KB; `build.sh` fails above it |
| Shader or uniform text | 65536 bytes |
| Title, help | 512 bytes |
| HUD and sound button text | 256 bytes |
| Pad labels | 2048 bytes |
| Pads | ids 0..31; fewer fit on a phone |
| Keys, pointers | 8 and 5 |
| Voices | 31 (`sim_mix` reads 64 floats) |
| Meshes | no fixed number |
| Uniform slots | 0..24 are the kit's; yours start at 25 |
| Fragment uniform vectors | set by the device; WebGL 2 guarantees 224 |

## Blood pitfalls

| Symptom | Fix |
| --- | --- |
| `dot_call: no method .taper on simkit.Mesh` | A game cannot add methods to a kit type. Write a free function: `fn taper(mut m: simkit.Mesh, ...)` |
| `argument_arity_mismatch` on a call to your own function | It shares a name with a kit function and got a `simkit.` prefix, or lost one. Kit `shader_source` takes three arguments |
| A kit name is not found from a game | It needs `pub`, on the item and on methods in the kit; the game writes `simkit.name` |
| Blood cannot find `simkit` | Run from the repository root, and list the package in `workspace.blood` |
| A function does not change its argument | Declare `mut x: T` and pass `f(mut x)` |
| The world is gone after an export | Every path after `try_box_take` must `box_put` |

## Tests

Put a game's tests in `games/<id>/src/<name>_tests.blood`, in the game's
namespace; `blood test` from the root runs every member's tests. See
`sample/src/world_tests.blood`:

```blood
namespace sample

test "the toy stays on the ground" {
    ...
    assert(...)
}
```

```sh
blood test
./build.sh && node --test tests/wasm.test.mjs
node tests/same.mjs before.wasm [after.wasm]   # Harbour Run behaves identically
```

For a change to the kit that should not change Harbour Run, build the old module
first, keep it, and compare with `tests/same.mjs`. It checks shaders, meshes, sky,
sounds and 6000 frames of draw list, HUD text and mix, value for value.

Not in the kit, so build it in your game if you need it: more than one driven body, water, heightfield terrain.

`draw_pointer` draws its arrow at the top centre; the text panel is kept clear of
it. A game with top-right pads sizes the panel to those pads instead, so check the
arrow on a narrow screen if you use both.

Children from 2 to 15 play these games. No losing, no countdowns, no one gets
hurt. No model, texture or audio files.
