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

| Touch | Keys | Does |
| --- | --- | --- |
| GO (hold) | Up or W | engine |
| Left, Right | Left, Right or A, D | tilt |
| middle button, only when useful | Space | Launch, Legs, Drop, Let go, Next |
| Menu | P | choose a level |
|  | R | start the level again |

Steady is on by default and holds the rocket upright when nobody tilts it.

## What is real and what is not

Real: thrust, fuel that burns away so the rocket speeds up faster, gravity, drag
that fades with height, an engine that swivels to turn the rocket, wind.

Simplified: heights and speeds are shrunk so a flight takes under half a minute.
Space starts a few hundred metres up and the satellite speed is nowhere near true
orbital speed. There is no orbit: gravity stays the same all the way up.

The launch counts 3, 2, 1. It is a countdown to watch, not a time limit;
`docs/KIT.md` otherwise asks for no countdowns.

## Size and cost

127.3 KB of the 300 KB budget. In the scripted flights of all eight levels the
draw list peaks at about 2,500 floats and 1,800 triangles are drawn in a frame.
One screen pass, no shadows or post-processing.

## Not proven

- Not tried on a real phone or tablet, nor in Safari or Firefox.
- Sound has not been listened to by a person (sample peaks are 0.8 or lower and the
  two loops join without a jump, measured); haptics have not been felt.
- Not play-tested with a child. Someone who flies past a star has to let go of GO
  to come back down, and nothing says so.
- The page's sound button sits over the top left and is placed by the shared page,
  so the game lays its buttons out around it.

## Tests

    blood load . && blood test rocket
    ./build.sh rocket && node --test tests/rocket.test.mjs

The Blood tests cover the physics and each level's win and fail rules. The Node
test flies all eight levels with only keys and taps, then restores the progress.
