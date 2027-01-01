# Harbour Pilot

A tugboat that is also a small ferry. Carry passengers across a lagoon, hook
the waiting ship, tow it to the cargo dock, and go round again. Ten levels
raise the wind (0 to 10), the current (0 to 0.6) and the waves. There is no
timer, no damage and no way to lose.

All rules, physics, cameras, shaders and sound choices are Blood
(`games/boat/`). The kit and the host shim are unchanged.

## Ages and controls

The Age button cycles the three stages; keys 1, 2 and 3 pick one.

The Menu button, the P key or a controller's Back button pauses the game and
shows the ten levels, reading from the top left; holding the Age button does the
same. Tap a level, or move the ring with the arrows and press Space or Enter.
Picking the level being played starts it again. Close, P or Back carries on. The
engine is quiet while paused, and a key or finger still down when the menu shuts
does nothing until it is lifted. R does nothing while the menu is open.

| Stage | Keyboard | Touch or mouse |
|---|---|---|
| 1 (age 2-4): the boat sails itself | any key to start, Left and Right lean the course | press to start, hold the left or right half |
| 2: point where to go | arrows, Space for the horn | press or hold on the water, near or far (a press on the sky steers that way too); a press on the berth docks |
| 3: wheel and throttle | arrows, Space horn, H to unhook | wheel and lever on screen, Horn, Unhook |

Left or Right alone at age 5-7 gives the tug enough way on to turn. The drawn lever follows the
keys. At age 2-4 a tap made while she is loading counts. On a phone held sideways the Horn sits in
the top row, clear of the tug. A toot blows a cloud from the funnel and the passengers hop. At age
2-4 rings spread from the tug until the first press, and each touch leaves a ripple.

On short screens the text panel drops to two lines so it does not cover the
destination. With reduced motion there are no dolphins, the cheer balloons hang
still and the water jets do not move.

Everywhere: C changes the view, M mutes, pressing the tug makes it toot. On a phone
that can vibrate, a toot, a bump, the hook taking hold and a docking each buzz once.

Every ferry crossing has up to three rubber ducks floating near the way. Sail close
and a duck follows the tug, six at most. Nothing depends on them; a new level starts
without any, and they are not kept between visits.

## Build and test

From the workspace root:

    blood test boat
    ./build.sh boat
    node --test tests/boat.test.mjs
    python3 -m http.server 4202 --bind 127.0.0.1 -d build

Then open http://127.0.0.1:4202/boat/.

## Measured

- Module 220.2 KB, page 336.5 KB (limit 300 KB for the module).
- The meshes hold 44,729 triangles (`window.sim.stats.tris`).
- Per frame, over all ten levels in Node at 375x667 and 1280x720: at most 68,660
  triangles submitted (shadow pass included) and 3,608 draw-list floats of 32,768.
- 55 headless Blood tests cover the menu, the handling numbers, the direction of wind,
  heel and reef push, hull contact, the tow rope, the ducks and a full loop on every
  level (mostly steered by the automatic pilot). Module tests run the built wasm.
- Stage 1 with no input, levels 1 to 10 in seconds of game time: 84, 136, 136,
  140, 140, 138, 140, 144, 142, 205 (level 10 makes two trips).

## Choices that depart from real handling

- Stages 1 and 2 add helper forces and a gentle shove near a berth so that a
  young child always arrives.
- Stage 1 runs its world 1.6 times faster while under way, to keep sittings
  short.
- Stage 2 damps the heading run-on when the player is not steering and helps
  square up near a berth. Stage 3 keeps the true run-on until the player has
  gone past a berth three times, or has spent four minutes on one leg, then gets
  the same help when close to the berth.
- The towed ship returns to its anchorage between rounds.
- Island detours are computed, not hand-placed waypoints.
- Level 9 brings a shower, and the wind turns with it. With reduced motion the sky greys and the
  decks darken, but no drops fall.

## Not proven

- Sound has not been heard (tests ran muted).
- No real phone or tablet; touch was tried with synthetic events only.
- Stage 3 ferry docking and hooking pass headlessly with lever and wheel.
  With a ship in tow, after 30 seconds near the berth the tug brings herself in.
  A person has not docked the tow by hand in a browser.
  A boat hovering beside a finger pier is outside the area where help applies.
- The hull can still overlap a finger pier by up to about 0.3 m.
- Heel, reef buoys, wheel feel and hand docking have not been tuned by play, and
  no child has tried the game.
- The age and level are kept in the browser between visits; the trip itself starts again.
