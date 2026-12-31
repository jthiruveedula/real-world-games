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
  help off, holding the nose up stalls the wing; letting go recovers.

## Levels

1 Hello, 2 Turn, 3 Hills, 4 Coast, 5 Lift off, 6 Land, 7 Wind, 8 Soar, 9 Eight,
10 Island. All are open from the start.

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
| P | Menu | ages and levels (keys 1-9 and 0, then Q W E for the age) |
| Enter, N | Again, Next | after landing |
| R | | start the level again |
| M | sound button | mute |

Calm is on by itself when the device asks for reduced motion.

## Size and cost

Module 191.2 KB (limit 300 KB). 55,643 triangles held, about 87,000 to 94,000 drawn
in a frame, shadow pass included. 60 frames a second in headless Chrome on the
development Mac.

## Differences from the design brief

- The throttle is two buttons and a column of lamps, not a slider.
- Ring heights on level 3 are 24, 38, 52, 38, so the autopilot passes them at every
  speed.
- On level 8 the engine rests for the youngest, and for 5-8 only while the child is
  flying.
- The wing does not wiggle at a ring or wobble in a stall; the stall has its sound.
- The pilot's seat view shows no cockpit and no propeller.
- At 9-15 the autopilot does not fly to a missed or waiting ring.

## Not proven

- No real phone or tablet, and no real finger: touch was tried with synthetic pointer
  events in desktop Chrome.
- Nobody has listened to the sound.
- No child has played it.
- Level 6 and 10 were watched to a landing at 5-8 (level 1 at 2-4). Other levels were
  watched in part in the browser; finishing them rests on the headless autopilot test.
- A 9-15 level was not flown by hand to a landing in the browser.
