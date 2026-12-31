# simkit: read this before starting a game

`kit/` is the shared Blood package (`simkit`). Each game is a package under
`games/`. All games share one host (`host-shim/`) and one build script.

```
workspace.blood     Workspace { members: ["kit", "games/harbour", "games/sample"] }
kit/                package simkit: generic maths, meshes, drawing, sound
games/harbour/      Harbour Run
games/sample/       the smallest complete game: copy this
host-shim/          the page and the JavaScript host
build.sh            ./build.sh <game>  writes build/<game>/index.html
```

## Start a new game

For a game called `boats`:

1. `cp -R games/sample games/boats`
2. In `games/boats/package.blood` set `name: "boats"`. Keep the `simkit`
   dependency and the `ffi.symbols` list.
3. In both files under `games/boats/src` change `namespace sample` to
   `namespace boats`.
4. Add `"games/boats"` to `members` in `workspace.blood`.
5. Change `sim_title`, `sim_help` and `sim_hud` in `exports.blood`.
6. `./build.sh boats`, then serve `build/` and open `/boats/`.

Folder name and package name must match: `build.sh` uses one word for both.

Run Blood from the repository root, never from inside a package:

```sh
export PATH="$HOME/.blood/bin:$PATH" BLOOD_CC=/usr/bin/clang
blood load .
blood check boats
blood test
```

`sample/src/world.blood` is the game loop to copy:

- `world_new` builds every mesh once and keeps the list.
- `update(inp)` reads touches, merges them with the keys, runs physics in fixed
  ticks, moves the camera and sets sound levels.
- `render(inp, out)` blends the two newest ticks and writes the draw list.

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
| `INPUT_FLOATS` | Size of the input block, 32 |
| `read_input(raw)` | Decode the host's block into `Input` |
| `Input` | `dt, width, height, pixels_wide, pixels_high, calm, touch, keys, camera_key, reset_key, rain_key, mute_key, px, py` |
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
| `draw_buttons(d, out, inp, held, shown, disc, arrow)` | The touch buttons |

A game picks its buttons with a mask, for example
`(1 << simkit.BTN_LEFT) | (1 << simkit.BTN_GAS)`, and passes the same mask to
`read_touches` and `draw_buttons`.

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
| `Mixer`, `mixer_new(voices)` | Levels for each voice |
| `mixer.key(pressed)` | Mute toggle on key press |
| `mixer.voice(id, gain, rate)` | Set a voice's loudness and speed |
| `mixer.write(out)`, `mixer.label()` | Send to the host; button text |

Set `mixer.ring = true` for one frame to play every non-looping voice once.

### Host helpers (`host.blood`)

| Name | Meaning |
| --- | --- |
| `copy_text(text, out)` | Write a string for the host |
| `copy_floats(v, out)` | Write floats; returns the count even if `out` is too small |
| `sound_info(loops, out)` | Voice count, rate and loop flags |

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
| `sim_mix(h, out)` | `[master, gain, rate, ..., ring]` |
| `sim_sound_info(out)` | `[voices, rate, loop flag per voice]` |
| `sim_sound(id, out)` | Samples of one voice |

The module imports nothing. Exports take the box with
`std.hot.try_box_take<World>(h)` and must put it back with
`std.hot.box_put(h, move w)` before returning.

## Input

32 floats:
`[dt, width, height, touch, keyCount, key x8, calm, pointerCount, (id, x, y) x5, pixelsWide, pixelsHigh]`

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

The `_key` flags are true for as long as the key is held. Keep last frame's value
and act on the change, as `sample` does for the camera. A new key needs a change
in `input.blood`.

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

Keep this order each frame. Harbour uses all of it; `sample` leaves out 2, 5 and 6.

1. `shadow_pass`, then every caster.
2. `lit_begin`, then `mirror_pass` and the reflected scene (only when wet).
3. `scene_pass`, camera uniforms, solid meshes.
4. `draw_sky`, so covered pixels are skipped.
5. See-through things: your own programs, markers.
6. Additive effects: glow, beam, spray, rain.
7. `draw_post`.
8. `hud_begin`, `draw_pointer`, `draw_buttons`.

`scene_pass` must run even when dry: it points the reflection sampler at a unit
that does not clash with the shadow sampler. WebGL refuses to draw when two
sampler types share a unit.

## Shaders

- GLSL ES 3.00, written as Blood multi-line strings. `HEAD` goes first.
- Mesh attributes: `location 0` position, `1` normal, `2` colour, `3` material
  (`roughness, metalness, glow`). A material glow below -0.5 marks a window;
  its seed is `-glow - 1` and the game's `room` function paints what is behind it.
- Uniform names start with `u`, varyings with `v`, attributes with `a`.
- A uniform must be one of `UNIFORMS`. The host looks up only those names.

### Add your own program

`PROG_OWN` (3) is free in every game. In the game:

```blood
pub const PROG_WATER: u32 = simkit.PROG_OWN

pub fn shader_source(prog: u32, stage: u32) -> str {
    if prog != PROG_WATER {
        return simkit.shader_source(prog, stage, simkit.NO_ROOM)
    }
    let s = ""
    s.push(simkit.HEAD)
    s.push(if stage == 0 { WATER_VS } else { WATER_FS })
    s
}
```

Call it from `sim_shader`. For a second program, use numbers from
`simkit.PROG_COUNT` upwards and return the larger count from
`sim_program_count`. No game does this yet. A new uniform name means editing
`UNIFORMS` and adding a `U_*` slot in the kit.

### Add a mesh

Build it in a function, push it in `world_new`, and give its index a `const`.
The index is its id in `d.mesh`. Meshes are uploaded once at start, so move them
with `U_MODEL`, not by rebuilding.

### Add a sound

1. Make samples: a kit voice, or your own `Vec<f32>` using `seconds`,
   `time_of`, `wave` and `hiss`. Call `normalise`, and `seamless` for loops.
2. Return it from `sim_sound` for its id.
3. Add its loop flag to `sim_sound_info`.
4. Raise the count in `mixer_new` and set its level with `mixer.voice`.

The ids, the flag list and the mixer count must agree. Browsers start sound only
after a key press or touch.

## Limits

| Thing | Limit |
| --- | --- |
| Draw list | 32768 floats; extra words are dropped without an error |
| Module | under 300 KB; `build.sh` fails above it |
| Shader or uniform text | 65536 bytes |
| Title, help | 512 bytes |
| HUD and button text | 256 bytes |
| Keys, pointers | 8 and 5 |
| Voices | 31 (`sim_mix` reads 64 floats) |
| Meshes | no fixed number |
| Uniform slots | 25 today; all named in `UNIFORMS` |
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

```sh
blood test
./build.sh && node --test tests/wasm.test.mjs
node tests/same.mjs before.wasm [after.wasm]   # Harbour Run behaves identically
```

For a change to the kit that should not change Harbour Run, build the old module
first, keep it, and compare with `tests/same.mjs`. It checks shaders, meshes, sky,
sounds and 6000 frames of draw list, HUD text and mix, value for value.

Children from 2 to 15 play these games. No losing, no countdowns, no one gets
hurt. No model, texture or audio files.
