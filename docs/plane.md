# Little Airfield

A small yellow plane over green fields and a turquoise coast. Take off, fly through
rings and land. Nothing can crash, there are no timers and nothing is lost.

Build and serve:

    ./build.sh plane
    python3 -m http.server 4204 --bind 127.0.0.1 -d build    # then open /plane/

## Ages

- 2-4: the plane flies the whole level itself. Left and right shift its aim.
- 5-8: the child steers and climbs; speed and takeoff are looked after. After four
  seconds with no input the plane flies on by itself.
- 9-15: adds the throttle, the landing and a Help button that turns help off. With
  help off, holding the nose up stalls the wing; letting go recovers. With help on,
  eight seconds with no input hands the plane to the autopilot (three seconds once
  every ring is taken), and help slows the engine on final approach.

## Where it can land

The wheels only touch the two runways: the main strip and the island strip. Anywhere
else a soft cushion holds the plane a few metres up and the engine picks up. A plane
parked past the runway with rings left can always be taken off again. On level 10 a
plane rolling off the far end of the island hops back into the air.

## Levels

1 Hello, 2 Turn, 3 Hills, 4 Coast, 5 Lift off, 6 Land, 7 Wind, 8 Soar, 9 Eight,
10 Island. All are open from the start.

A collected ring swells and vanishes where it was (not with reduced motion), and a
puff rises at each wheel on touchdown.

## Stars

Every landed level gets a ★ beside its name in the menu. The stars are kept for the next
visit, which opens on the first level still without one.

## Controls

| Key | Touch | Action |
|---|---|---|
| Left/A, Right/D | drag sideways | bank, or steer on the ground |
| Up/W, Down/S | drag up or down | climb, descend |
| E, Q | Fast, Slow | throttle (9-15) |
| Space | Brake, Toot | brake on the ground, toot in the air |
| H | Help | help on or off (9-15) |
| V | Calm | level horizon and a quieter engine |
| C | View | behind, side, pilot's seat |
| P | Menu | ages and levels (keys 1-9 and 0, then Q W E for the age); tap a disc or its caption |
| Enter, N | Again, Next | after landing |

A controller has no Enter or N: its A button (Space) goes on to the next level two seconds
after the landing. A finger that only rests does not count as input.
| R | | start the level again |
| M | sound button | mute |

Calm is on by itself when the device asks for reduced motion.

## Size and cost

Module 208 KB (limit 300 KB). About 60,500 triangles held, about 94,000 to 101,000 drawn
in a frame, shadow pass included. The draw list peaks near 2,100 floats.

## Beside the strip

Ailerons, elevator and rudder follow the finger. By the start there is a hangar, fuel
drums and eight friends who wave, and jump for a good landing; they wave more gently
under Calm, and are not drawn once the plane is far away.

## Differences from the design brief

- The throttle is two buttons and a column of lamps, not a slider.
- Ring heights on level 3 are 24, 38, 52, 38, so the autopilot passes them at every
  speed.
- On level 8 the engine rests for the youngest, and for 5-8 only while the child is
  flying.
- The pilot's seat view shows no cockpit and no propeller.
- The arrow to the next ring hides while that ring is nearly straight ahead.
- After the last ring an arrow always points along the way home until touchdown, so
  "Time to land" never appears with nothing to follow.
- Level 1 is a short trip with a short approach: with no input it takes about 75 s at
  ages 2-4.
- The island runway runs 20 m longer than first built, the main runway is longer at
  its far end, and the landing stretch of each is in `course.blood`.

## Not proven

- No real phone or tablet, and no real finger: touch was tried with synthetic pointer
  events in desktop Chrome.
- Nobody has listened to the sound.
- No child has played it.
- Finishing every level at every age with one key and then nothing rests on headless
  runs of the module. In the browser only some levels were looked at, mostly with the
  game stepped quickly by script rather than watched in real time.
- A 9-15 level was not flown by hand to a landing in the browser, and a stall was not
  flown by hand there.

## Tests

`blood test plane` covers the physics, the autopilot and, in `play_tests.blood`, the
game layer driven by keys and pointers. `tests/wasm.test.mjs` loads only the harbour
module.
