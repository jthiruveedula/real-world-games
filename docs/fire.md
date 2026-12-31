# Rescue Day

Drive a heavy fire engine from the station through a village, park by the smoke,
raise the ladder and put water on it. Ten calls. When a call is cleared there is
a rainbow, a star and a thank-you from the neighbours. Nobody is ever hurt, there
is no clock and there is no way to lose.

## Three ages

| Age | Driving | Ladder and water |
| --- | --- | --- |
| 2-4 | Drives itself. The menu starts by itself after a few seconds. | Raises and aims itself; any key or tap splashes, and it carries on alone if left |
| 5-8 | Hold Go; steering is helped | Press Up, nudge Left and Right, hold Water |
| 9+ | Steer, brake and reverse, park in the box (hints say which way) | Turn, lift, extend and aim by hand; a ring shows where water will fall |

## Controls

Every button is on screen. Keys:

| Key | Does |
| --- | --- |
| Arrows or WASD | Drive and steer; turn and lift the ladder |
| Hold Back (or Go) at rest | Change between forwards and backwards |
| Space | Horn while driving, water while spraying |
| Enter | Go, Ladder, Up, Drive again, Next |
| E, Q | Ladder out, ladder in (age 9+) |
| R, F on the nozzle | Raise and lower the nozzle |
| Z, X, C | Pick an age on the menu |
| 1 to 9, 0 | Pick a call on the menu |
| M | Sound on or off |

A finger can also tap the open picture to start or splash, and drag to aim.

## Size

- Module: 208.1 KB. Whole page: 296.7 KB.
- Scene: 111,788 triangles; 231,000 to 250,000 drawn a frame including the
  shadow pass (`window.sim.stats` in headless Chrome on a Mac, 60 frames a
  second there).
- No model, texture or audio files.

## Where it differs from the design

- No camera switch button; the camera chooses its own view.
- Wind on the windy call is 6 (design: 3) so that it can be felt; the last call gusts.
- One smoke source on the last call moved to keep the ladder within reach.
- The full ladder raise takes about 4.0 seconds (design: 4.2).
- The parking box for ages 5-8 accepts 1.8 m of error.
- The station stands further back so it does not block the first view.

## Not proven

- Never run on a real phone or tablet, and touch emulation was not tried. Frame
  rate on a phone is unknown.
- Sound was muted for every browser run, so nobody has listened to it.
- In the browser: age 2-4 was played on calls 1, 3, 8, 9 and 10; ages 5-8 and 9+
  on call 1 only. All ten calls at all three ages are completed by the headless
  tests (`blood test fire`), not by hand.
- Dragging to aim was not tried in the browser.
- No child has played it.
