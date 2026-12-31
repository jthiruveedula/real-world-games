# Layers

## 1. Procedural harbour city
From a bare coast road to a road loop, buildings, promenade, palms, lamps,
marina, breakwater, striped lighthouse, water and far hills, with a thin
WebGL 2 host.
Files: `package.blood`, `build.sh`, `tools/pack.mjs`, `host-shim/*`,
`src/engine/{math,mesh,rng,gfx,camera,shaders,exports,world}.blood`,
`src/city/{layout,ground,buildings,props,marina,city}.blood`,
`src/weather/sky.blood`.

## 2. Materials and the pickup
GGX physically based shading with roughness, metalness and glow per vertex, and
a detailed orange off-road pickup.
Files: `src/engine/{mesh,shaders,world}.blood`, `src/vehicle/pickup.blood`,
`src/city/*`.

## 3. Shadow mapping
One shadow-casting sun, a texel-snapped 2048 map and 3x3 filtering.
Files: `src/weather/shadow.blood`, `src/engine/{shaders,world}.blood`,
`host-shim/shim.js`.

## 4. Vehicle physics and play
Fixed 120 Hz tyre model with load transfer and drift, suspension, turning and
steering wheels, collisions, chase and orbit cameras, keyboard and touch
controls, HUD and the delivery round.
Files: `src/vehicle/{physics,physics_tests,car}.blood`,
`src/engine/{input,hud,chase,world,exports}.blood`,
`src/city/delivery.blood`, `host-shim/*`.

## 5. Life in the harbour
Eight cars in two lanes using the intelligent driver model, eighteen pedestrians
who step out of the way, and three boats under way.
Files: `src/traffic/{traffic,traffic_tests}.blood`,
`src/vehicle/physics.blood`, `src/engine/world.blood`.

## 6. Image-based sunset lighting
The module evaluates the sky, projects it to nine spherical harmonics for
diffuse light and prefilters five roughness levels for reflections.
Files: `src/weather/{ibl,ibl_tests}.blood`,
`src/engine/{shaders,world,exports}.blood`, `package.blood`,
`host-shim/shim.js`.

## 7. Rain and the wet road
Toggle with T or the drop button. The road darkens and polishes over two seconds,
puddles gather, streaks fall and a second, upside-down render of the city gives
rippled planar reflections. The second render only runs while the road is wet.
Files: `src/weather/{rain,rain_tests,sky}.blood`,
`src/engine/{gfx,shaders,world,input,hud}.blood`, `host-shim/shim.js`,
`tests/wasm.test.mjs`.

## Layer 8: tyre spray

Added: 520 particles thrown up by the rear tyres on a wet road. Positions are
worked out in the vertex shader from a per-particle seed and the clock, so only
the truck's pose, velocity and spray strength are sent each frame. Strength
follows wetness and speed. Particles trail along the truck's current velocity,
not its past path, so a sharp turn swings the whole plume with the truck.

Files: `src/weather/spray.blood`, `src/weather/spray_tests.blood`,
`src/engine/shaders.blood`, `src/engine/world.blood`.
