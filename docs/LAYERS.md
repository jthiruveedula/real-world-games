# Layers

## 1. Procedural harbour city
From a bare coast road to a road loop, buildings, promenade, palms, lamps,
marina, breakwater, striped lighthouse, water and far hills, with a thin
WebGL 2 host.
Files: `games/harbour/package.blood`, `build.sh`, `tools/pack.mjs`, `host-shim/*`,
`kit/src/math.blood`, `kit/src/mesh.blood`, `kit/src/rng.blood`, `kit/src/gfx.blood`, `kit/src/camera.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/exports.blood`, `games/harbour/src/world.blood`,
`games/harbour/src/city/layout.blood`, `games/harbour/src/city/ground.blood`, `games/harbour/src/city/buildings.blood`, `games/harbour/src/city/props.blood`, `games/harbour/src/city/marina.blood`, `games/harbour/src/city/city.blood`,
`kit/src/sky.blood`.

## 2. Materials and the pickup
GGX physically based shading with roughness, metalness and glow per vertex, and
a detailed orange off-road pickup.
Files: `kit/src/mesh.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`, `games/harbour/src/vehicle/pickup.blood`,
`games/harbour/src/city/*`.

## 3. Shadow mapping
One shadow-casting sun, a texel-snapped 2048 map and 3x3 filtering.
Files: `kit/src/shadow.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`,
`host-shim/shim.js`.

## 4. Vehicle physics and play
Fixed 120 Hz tyre model with load transfer and drift, suspension, turning and
steering wheels, collisions, chase and orbit cameras, keyboard and touch
controls, HUD and the delivery round.
Files: `games/harbour/src/vehicle/physics.blood`, `games/harbour/src/vehicle/physics_tests.blood`, `games/harbour/src/vehicle/car.blood`,
`kit/src/input.blood`, `kit/src/hud.blood`, `kit/src/chase.blood`, `games/harbour/src/world.blood`, `games/harbour/src/exports.blood`,
`games/harbour/src/city/delivery.blood`, `host-shim/*`.

## 5. Life in the harbour
Eight cars in two lanes using the intelligent driver model, eighteen pedestrians
who step out of the way, and three boats under way.
Files: `games/harbour/src/traffic/traffic.blood`, `games/harbour/src/traffic/traffic_tests.blood`,
`games/harbour/src/vehicle/physics.blood`, `games/harbour/src/world.blood`.

## 6. Image-based sunset lighting
The module evaluates the sky, projects it to nine spherical harmonics for
diffuse light and prefilters five roughness levels for reflections.
Files: `kit/src/ibl.blood`, `kit/src/ibl_tests.blood`,
`kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`, `games/harbour/src/exports.blood`, `games/harbour/package.blood`,
`host-shim/shim.js`.

## 7. Rain and the wet road
Toggle with T or the drop button. The road darkens and polishes over two seconds,
puddles gather, streaks fall and a second, upside-down render of the city gives
rippled planar reflections. The second render only runs while the road is wet.
Files: `kit/src/rain.blood`, `kit/src/rain_tests.blood`, `kit/src/sky.blood`,
`kit/src/gfx.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`, `kit/src/input.blood`, `kit/src/hud.blood`, `host-shim/shim.js`,
`tests/wasm.test.mjs`.

## Layer 8: tyre spray

Added: 520 particles thrown up by the rear tyres on a wet road. Positions are
worked out in the vertex shader from a per-particle seed and the clock, so only
the truck's pose, velocity and spray strength are sent each frame. Strength
follows wetness and speed. Particles trail along the truck's current velocity,
not its past path, so a sharp turn swings the whole plume with the truck.

Files: `kit/src/spray.blood`, `kit/src/spray_tests.blood`,
`kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`.

## Layer 9: glowing lamps

Added: halos round the 27 street lamps and pools of light under them, a pulsing
glow on the lighthouse lantern, head and tail lamp halos on the pickup (tail
lamps brighten under braking) and a headlamp spotlight that lights the road and
walls ahead. Halos are one static additive mesh, drawn again in the wet-road
mirror. Lamp positions now come from one list shared by the city and its halos.
There is no screen-space bloom; layer 12 is where that belongs.

Files: `kit/src/glow.blood`, `games/harbour/src/glow.blood`, `kit/src/glow_tests.blood`, `games/harbour/src/glow_tests.blood`,
`games/harbour/src/city/props.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`.

## Layer 10: rooms behind the windows

Added: interior mapping. Each pane stays one flat quad; the fragment shader
traces the view ray into a box behind it, so walls, shelves, a cupboard, a
ceiling lamp and, in some rooms, a person shift as you drive past. Every window
has its own seed: wall colour, depth, lamp warmth, curtains and whether the light
is on (under half are lit, a few by a screen's blue). Frames and glazing bars are
drawn on the pane, and the glass mirrors the sky. No new triangles.

Files: `games/harbour/src/city/interior.blood`, `games/harbour/src/city/interior_tests.blood`,
`games/harbour/src/city/buildings.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`.

## Layer 11: the lighthouse beam

Added: two opposite beams turning about the lantern, dipping towards the road.
Each is a cone; only its far side is drawn, and the fragment shader marches ten
steps of the view ray through it, adding up light scattered by drifting mist.
Stronger in rain. Banks of mist lie on the water beyond the lighthouse end.
It shows from the normal chase camera wherever the lighthouse is ahead, above
all driving seaward up the west side of the loop. It is not shadowed: anything in
front of the cone's far side hides that stretch of beam entirely.

Files: `kit/src/beam.blood`, `games/harbour/src/beam.blood`, `kit/src/beam_tests.blood`, `games/harbour/src/beam_tests.blood`,
`kit/src/shaders.blood`, `games/harbour/src/shaders.blood`, `games/harbour/src/world.blood`.

## Layer 12: motion blur and finish

Added: the scene is drawn into a 4x multisampled picture, then finished in one
pass: soft bloom from its brightest parts (worked at quarter size), a gentle
contrast and colour grade, a light vignette, and at speed a mild smear that grows
towards the edges and leaves the truck sharp. The buttons and arrow are drawn
afterwards, so they never blur. The smear is a screen-space approximation from
speed and turn rate, not a per-object velocity blur. It is off when the system
asks for reduced motion: the host passes that preference in and Blood decides.
Tone mapping (ACES) stays in each surface shader, since the pictures hold eight
bits a channel.

Files: `kit/src/post.blood`, `kit/src/post_tests.blood`,
`kit/src/gfx.blood`, `kit/src/input.blood`, `kit/src/shaders.blood`, `games/harbour/src/shaders.blood`,
`games/harbour/src/world.blood`, `host-shim/shim.js` (multisampled pictures, the
preference and the canvas pixel size), `tests/wasm.test.mjs`.

## Sound

Added: seven voices, all synthesised sample by sample at 22050 Hz: an engine
loop whose pitch climbs through four gears and rises with the throttle, tyre
rumble, skid squeal, wet-road hiss, rain, a soft sea that grows louder towards
the front, and a two-note chime on each delivery. Blood also decides every
loudness and playback rate each frame. The host copies each buffer into Web
Audio once, starts audio on the first key press or touch, and suspends it while
the tab is hidden. A labelled button under the speed panel, or M, mutes.

Files: `kit/src/synth.blood`, `games/harbour/src/audio/synth.blood`, `kit/src/mix.blood`, `games/harbour/src/audio/mix.blood`,
`games/harbour/src/audio/audio_tests.blood`, `kit/src/input.blood`,
`games/harbour/src/world.blood`, `games/harbour/src/exports.blood`, `games/harbour/package.blood`,
`host-shim/shim.js`, `host-shim/page.html`, `tests/wasm.test.mjs`.

## Frame rate with every layer and sound

Apple M5 Mac, headless Chrome (audio muted at the browser, Web Audio still
running), counting `requestAnimationFrame` over 8 s while driving. This is
**not** a phone. Other work was running on the machine (load average 5 to 60),
so the uncapped figures are low estimates.

| Canvas | Dry, vsync on | Rain, vsync on | Dry, vsync off | Rain, vsync off |
| --- | --- | --- | --- | --- |
| 1280x720 | 60 | 60 | 429 | 419 |
| 2560x1440 | 60 | 60 | 212 | 192 |
| 750x1334 (375x667 at ratio 2) | 60 | 60 | 449 | 406 |

For comparison, layer 9 with rain read 559, 383 and 548 uncapped. Nothing fell
below 60, so no layer was simplified for speed. The first page after a fresh
browser launch can show 15 to 35 with one-second gaps; a second visit reads 60.

Hidden tab, checked by overriding `document.hidden` and firing
`visibilitychange`: no frames ran for 2 s and the audio context was suspended
with its clock stopped; on return both resumed.
