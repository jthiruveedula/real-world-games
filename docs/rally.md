# Coast Rally

A timed run down a coast road in a made-up rally car (about 1200 kg, 250 hp). All
simulation and game logic is Blood, in `games/rally/src/`.

## Playing

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | A / D or left / right | drag on the left |
| Go | W or up | automatic with Easy drive on |
| Brake, then reverse | S or down | brake pedal |
| Handbrake | Space | shown when Easy drive is off |
| Camera: chase or bonnet | C | View |
| Driving help on or off | H | Help |
| Back on the road (tap), start again (hold) | R | Reset |
| Sound on or off | M | sound button |

With Easy drive on, a tap anywhere off the buttons starts the count, and starts over after
the finish. The clock, splits and medals are then hidden, and finishing always celebrates.

The first press starts a 3-2-1 count. Four checkpoints give split times against your best
run, and a ghost car shows that run while the page stays open. Medals: gold 2:20, silver
2:40, bronze 3:30. The best time is saved between visits.

Driving help is on at the start: it leans the steering toward the road and slows for tight
bends. Steering held into a barrier, or off the open side of the road, slides along it and
drives away. A car that is stuck, upside down, far off the road or going the wrong way is put
back on the road. Nothing ends a run.

## The car

Four sprung wheels at 240 Hz, weight transfer, slip angle and slip ratio tyres inside a
friction circle, tarmac, gravel, grass and wet surfaces, a five or six speed automatic,
drag, downforce, ABS, traction and stability help.

Measured by the tests in `car_tests.blood`:

| Figure | Value |
| --- | --- |
| 0 to 100 km/h, tarmac / gravel / wet | 4.3 / 5.2 / 5.1 s |
| 100 to 0 km/h, ABS / no ABS / gravel / wet | 34.5 / 40.3 / 49.3 / 48.9 m |
| Cornering, tarmac / gravel / grass | 1.06 / 0.72 / 0.34 g |
| Top speed | 218 km/h |

## Checking

    blood test -k rally.
    ./build.sh rally
    node --test tests/rally.test.mjs tests/sound.test.mjs

## Not checked

- No real phone or tablet. Screens were looked at in desktop WebKit only; Chromium-based
  browsers, including Silk, were not tested.
- No game controller, and no listening test of the sound.
