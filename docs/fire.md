# Rescue Day

Drive a heavy fire engine from the station through a village, park by the smoke,
raise the ladder and put water on it. Ten calls. When a call is cleared there is
a rainbow, a star and a thank-you from the neighbours. Nobody is ever hurt, there
is no clock and there is no way to lose.

## Three ages

| Age | Driving | Ladder and water |
| --- | --- | --- |
| 2-4 | Drives itself. The menu starts by itself after a few seconds. | Raises and aims itself; any key or tap splashes, and it carries on alone if left |
| 5-8 | Hold the gas pedal or the up key; steering is helped and the engine is kept on the road, so holding it always arrives | Press Up, nudge Left and Right, hold Water |
| 9+ | Steer, brake and reverse, park in the box facing either way (hints say which way) | Turn, lift, extend and aim by hand; a ring shows where water will fall |

## Stars

Every finished call gets a ★ on its button in the menu. The stars are kept for the next
visit, which picks the first call still without one.

## Controls

Driving uses the controls every vehicle game here shares: slide a finger on the
left half to steer, and press the gas (higher is faster) and brake pedals in the
lower right corner. The easy drive button leaves only a wide brake, and the
engine goes by itself after the first touch. Holding the brake at rest backs up.
Horn and Ladder sit along the top, so a second finger can press them while the
first drives. A finger that was down through a menu does nothing until lifted.
The youngest age drives itself and shows no driving controls. A gamepad's stick
and triggers steer and drive. Keys:

| Key | Does |
| --- | --- |
| Arrows or WASD | Drive and steer; turn and lift the ladder |
| Hold Down (or Up) at rest | Change between forwards and backwards |
| Space | Horn while driving, water while spraying |
| Enter | Go, Ladder, Up, Drive again, Next |
| Up or W when parked (5-8, 9+) | Raise the ladder |
| E, Q | Ladder out, ladder in (age 9+) |
| R, F on the nozzle | Raise and lower the nozzle |
| Z, X, C | Pick an age on the menu |
| 1 to 9, 0 | Pick a call on the menu |
| M | Sound on or off |

A controller's A button (Space) also goes on to the next call, two seconds into the cheer.

A finger can also tap the open picture to start or splash, and drag to aim.

## The station crew

The station dog sits by the parking bay and wags, so the place to stop has a
friend in it. Once the engine is parked a firefighter stands beside it, watches
the smoke, then turns round and waves on the cheer. Reduced motion stops the wag.

Smoke that is being soaked ducks and turns pale, and each lot that goes out pops
a little confetti. Reduced motion keeps the pale tone and drops the ducking.

As the engine parks, the box flashes a spreading green ring. Reduced motion keeps the ring still and only fades it.

## Size

- Module: 238.3 KB.
- Scene: 112,880 triangles held; up to about 255,000 drawn a frame including the
  shadow pass; the draw list peaks near 6,500 floats of 32,768 (a scripted run
  of all ten calls through the module in Node).
- No model, texture or audio files.

## Where it differs from the design

- No camera switch button; the camera chooses its own view.
- Wind on the windy call is 6 (design: 3) so that it can be felt; the last call gusts.
- One smoke source on the last call moved to keep the ladder within reach.
- The full ladder raise takes about 4.0 seconds (design: 4.2).
- The parking box for ages 5-8 accepts 1.8 m of error.
- The station stands further back so it does not block the first view.
- Houses, trees, stalls, poles, hedges, people and the sheep field are solid,
  and the chase camera rises to keep a clear view of the engine.

## Not proven

- Never run on a real phone or tablet, and touch emulation was not tried. Frame
  rate on a phone is unknown.
- Sound was muted for every browser run, so nobody has listened to it.
- In the browser: age 2-4 call 1 to All clear and Next; age 5-8 call 3 to All
  clear after deliberately steering off with Go held; age 9+ call 1 driven,
  parked, ladder raised, driven off and back, sprayed and aimed by dragging, but
  not taken to All clear by hand. All ten calls at all three ages are completed
  by the headless tests (`blood test fire`).
- Reduced motion has not been compared by eye with the normal view. Pausing when
  hidden was not exercised.
- No child has played it.
