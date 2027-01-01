# Rocket Day

A rocket leaves a seaside pad, climbs into a sky full of stars and comes back to
stand on its own legs. A hard landing is a comic bounce and another go. Nothing
explodes and nothing is lost.

Build and serve:

    ./build.sh rocket
    python3 -m http.server 4205 --bind 127.0.0.1 -d build    # then open /rocket/

## Levels

| # | Name | What it adds |
| --- | --- | --- |
| 1 | Hop | launch, one star, land |
| 2 | Hover | hold still inside a ring |
| 3 | Pad | steer down onto the round pad |
| 4 | Stars | three stars on the way up |
| 5 | Stages | drop the empty first stage, reach space |
| 6 | Satellite | go fast sideways and let the satellite go |
| 7 | Ship | land on a drone ship that moves in the swell |
| 8 | Wind | land while the wind pushes |

Finished levels and the Steady switch are kept between visits.

## Controls

| Touch | Keys | Controller | Does |
| --- | --- | --- | --- |
| GO (hold) | Up or W | right trigger | engine (Space also fires it when there is no action) |
| Left, Right | Left, Right or A, D | stick or D-pad | tilt |
| middle button, only when useful | Space | A | Launch, Legs, Drop, Let go, Next |
| Menu (two taps in flight) | Escape or P | B | choose a level |
|  | R |  | start the level again |

In the menu the arrows move the choice and Space starts it. A tilt also starts a
level that begins in the air. Buttons light while their keys are held, and side
jets puff and sound as a tilt begins. The button to press now has a yellow halo,
and yellow dots lead to a target that is out of sight.

A key or finger already down when the screen changes is ignored until lifted.
Turning Steady off takes two taps. Steady is on by default and holds the rocket
upright when nobody tilts it.

## Extra help for the youngest (Steady on, first three flights)

Holding and releasing GO is enough to finish Hop, Hover and Pad:

- Letting go no longer drops the rocket: the engine catches the fall, even with an
  empty tank, and holds it near the ring.
- With no tilt pressed, the rocket drifts over the pad.
- A landing is forgiven up to 9 m/s down and 7 m/s sideways (6.5 and 4.5 otherwise).

A seeded script standing in for a young child (holds and releases GO at random, taps
now and then, never tilts) won Hop 20 of 20 runs, Hover 20 of 20 and Pad 20 of 20
inside 60 s. Before this help it won 0, 3 and 0. Flights four to eight, and every
flight with Steady off, keep the physics as it was.

## What is real and what is not

Real: thrust, fuel that burns away so the rocket speeds up faster, gravity, drag
that fades with height, an engine that swivels to turn the rocket, wind.

Simplified: heights and speeds are shrunk so a flight takes under half a minute.
Space starts a few hundred metres up and the satellite speed is nowhere near true
orbital speed. There is no orbit: gravity stays the same all the way up.

The launch counts 3, 2, 1. It is a countdown to watch, not a time limit;
`docs/KIT.md` otherwise asks for no countdowns.

## Size and cost

155 KB of the 300 KB budget. In the scripted flights of all eight levels the draw
list peaks at about 4,900 floats and 12,700 triangles are drawn in a frame. One
screen pass, no shadows or post-processing.

## Not proven

- Not tried on a real phone or tablet. The last browser round was WebKit only:
  Chromium-based browsers, including Silk, and Firefox were not tested in it.
- Players were simulated by scripts, not people. No child has played it.
- Sound has not been listened to by a person (sample peaks are 0.8 or lower and the
  two loops join without a jump, measured); haptics have not been felt.
- The page's sound button sits over the top left and is placed by the shared page,
  so the game lays its buttons out around it.

## Tests

    blood load . && blood test rocket
    ./build.sh rocket && node --test tests/rocket.test.mjs

The Blood tests cover the physics, each level's win and fail rules, the button
layout and the child's three flights. The Node tests fly all eight levels with only keys and taps, restore the
progress, and check that keys and on-screen buttons give the same flight tick for
tick with Steady on and off.
