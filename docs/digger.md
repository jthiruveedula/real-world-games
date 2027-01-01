# Digger Site

An excavator on a building site: tracks, a slewing cab and a jointed arm, ground
that is really dug, and a truck to load.

## Build and serve

```sh
./build.sh digger
python3 -m http.server 4205 --bind 127.0.0.1 -d build
```

Then open <http://127.0.0.1:4205/digger/>.

## Jobs

| Job | What to do |
| --- | --- |
| 1. First scoop | Fill the bucket and empty it |
| 2. Fill the truck | Load the truck until it drives away |
| 3. Trench | Dig the marked strip to depth |
| 4. Find the pipe | Dig down to the pipe, softly: knocks cost stars |
| 5. Rocks | Lift three rocks into the truck |
| 6. Flat pad | Take soil from the high places and fill the low ones |
| 7. Pond | Dig the round hole and watch it fill |
| 8. Free dig | No goal |

No job can be lost. The best stars for each job are kept between visits.

## Controls

The easy mode steers the bucket: the machine works out the joints.

| Action | Touch | Keyboard | Controller |
| --- | --- | --- | --- |
| Swing, reach | Drag bare screen (left stick) | Arrows or WASD | Left stick |
| Scoop (hold) | DIG | Space or Enter | A |
| Empty | TIP | H | B |
| Drive or arm | Drive / Arm | C | Y |
| Job menu | Menu | P | none: the shared host maps no button to it |
| Same job again | menu | R | none |
| Mute | on-screen switch | M | |

The menu has a **Joints** switch for working each joint, as on a real machine:

| Action | Touch | Keyboard | Controller |
| --- | --- | --- | --- |
| Swing, stick | Left stick | A D, W S | Left stick or cross |
| Boom, bucket | Right stick; Curl, Open | Up Down, Left Right; Space, H | Triggers (boom); A, B |

Lower the bucket into the ground to fill it, lift, swing and press Open.

## What is real and what is not

Real: the arm is a jointed chain with a two-bone inverse kinematics solver; each
joint has a hydraulic speed limit and slows under load; the body rocks with the
weight; soil is counted in whole millimetres, so none is made or lost between
ground, bucket, truck and heap; heaps slump to a natural angle.

Simplified: the ground is a height grid, so it cannot overhang; a rock is caught
by being close to it; the pipe cannot break; the truck follows a fixed path.

## Size and cost

Measured in WebKit on a Mac, not throttled.

| | |
| --- | --- |
| Module | 145.4 KB |
| Page | 226.8 KB |
| Triangles drawn, most | 12,929 |
| Mesh draws, most | 161 |
| Draw list, most | 8,244 of 32,768 floats |
| Frame time in the module and host | under 0.5 ms |

The height grid is 49 by 49 points, 0.5 m apart. Pools have fixed sizes.

## Not proven

- Chromium-based browsers, including Silk, were not tested.
- No real tablet or phone, and no slow processor.
- Sound is checked by numbers, not by ear. Vibration has not been felt.
- No controller has been plugged in.
- No child has played it.

## Tests

```sh
blood load . && blood test digger
./build.sh digger && node --test tests/digger.test.mjs tests/sound.test.mjs
```
