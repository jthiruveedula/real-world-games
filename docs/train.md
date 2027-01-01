# Mountain Train

Drive a little red train round a mountain line: collect wagons, set the points,
and stop beside the platform that matches each wagon's colour. There is no
clock and no way to lose. A missed stop is simply tried again.

## Who it is for

| Stage | How it drives |
|---|---|
| Snail | one tap takes the train to the next job; points and drops are automatic |
| Goat | hold Go or Stop; the engine helps near a platform and eases back if you pass it |
| Eagle | own throttle and brake, set points, uncouple; stop within 3 m |

Each stage has ten trips, chosen from the menu. Trip 10 is a shunting puzzle
built backwards from its solution, so it can always be solved. A different yard
is shuffled each time it is chosen from the menu; Again repeats the same one.

## Controls

Only the buttons the current screen needs are shown.

| Action | Key | Button |
|---|---|---|
| Go | W or Up | Go |
| Stop | S or Down | Stop |
| Change direction (when stopped) | X | Back |
| Uncouple the last wagon | U | Drop |
| Points: Yard, Far, Loop | 1, 2, 3 | Yard, Far, Loop |
| Whistle | Space | Toot |
| Camera: follow, side, above | C | View |
| Next trip, again (after a win) | Enter, R (Go also goes on) | Next, Again |
| Do the glowing job (Back, Drop, points, Next) | H, or B on a controller | none |
| Menu | Esc | Menu |
| Sound on or off | M | Sound |

In the menu: Z, X and V pick Snail, Goat and Eagle; 1 to 9 and 0 pick a trip.

## How it works

All rules, physics, cameras, sound and drawing are Blood, in `games/train/src`.
Each vehicle is a body on a one-dimensional line with spring couplers, grade,
curve drag, a lagged brake and throttle, and a speed governor for bends.

## Never stuck

`guide.blood` looks along the road from the train and works out the one move
that helps: go, set a named set of points, or go back past points that were
missed. The hint, the Snail and Goat helpers, the point buttons and the test
player all read that one answer. A button that is pressed while a wagon stands
on the points says to move clear first.

The tests mash buttons at random in all three stages and then check that
following the guide still finishes the trip.

For a child who cannot read the hint yet, four seconds of nothing makes the
button to press next glow (`World.nudge`). Any touch or key puts it out.

The Go button is green and Stop is red, for children who cannot read yet. A toot
also puffs a ring of steam from the engine, so it is seen as well as heard.

## Build and test

    ./build.sh train
    blood load . && blood test

## Size

- Module: 213,086 bytes (208.1 KiB) of the 300 KB limit.
- Triangles: 58,071 across all meshes.
- A scripted run of the module over all thirty trips saw at most 101,145
  triangles a frame, shadows included, and 6,693 of the 32,768 draw-list floats.

## Not proven

- Nobody has heard the sounds; the test browser was muted.
- No real phone or tablet. Layouts were checked as browser viewports and by
  the pad tests, and browser play used key events, not touch.
- No child has played it.
- Played to the end in a browser, by a script that follows the on-screen hint:
  Snail 1 and 6, Goat 1, 2 and 3, Eagle 1 and 4. All thirty are covered by
  headless tests.
- Reduced motion is handled in code and has not been looked at.
- The check that scenery keeps off the rails tests mesh vertices only.

## Differences from the brief

- No porter picture for a wrong wagon; coloured dots show the order.
- No flower reward for a gentle stop, and no pulsing Go button.
- Uncoupling is the Drop button, not a tap on the coupling.
- Points use 1, 2 and 3 rather than A and D. There is no restart during a trip;
  choose the trip again from the menu (trip 10 then shuffles a new yard).
- Trip 10 has four wagons, so it needs at most four couplings; the brief allowed
  up to six.
- Fewer pines and coarser wheels, to stay under 60,000 triangles a frame.
- The driver and trip are kept in the browser between visits; the ride itself starts again.
