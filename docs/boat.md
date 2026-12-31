# Harbour Pilot

A tugboat that is also a small ferry. Carry passengers across a lagoon, hook
the waiting ship, tow it to the cargo dock, and go round again. Ten levels
raise the wind (0 to 10), the current (0 to 0.6) and the waves. There is no
timer, no damage and no way to lose.

All rules, physics, cameras, shaders and sound choices are Blood
(`games/boat/`). The kit and the host shim are unchanged.

## Ages and controls

The Age button cycles the three stages; keys 1, 2 and 3 pick one. Hold the Age
button for the level picker (the boat waits while it is open).

| Stage | Keyboard | Touch or mouse |
|---|---|---|
| 1 (age 2-4): the boat sails itself | any key to start, Left and Right lean the course | press to start, hold the left or right half |
| 2: point where to go | arrows, Space for the horn | press or hold on the water; a press on the berth docks |
| 3: wheel and throttle | arrows, Space horn, H to unhook | wheel and lever on screen, Horn, Unhook |

Everywhere: C changes the view, M mutes, pressing the tug makes it toot.

## Build and test

From the workspace root:

    blood test boat
    ./build.sh boat
    python3 -m http.server 4202 --bind 127.0.0.1 -d build

Then open http://127.0.0.1:4202/boat/.

## Measured

- Module 194.2 KB, page 278.2 KB (limit 300 KB).
- 42,909 triangles drawn at the start of level 1 (`window.sim.stats.tris`),
  60 fps on a desktop browser at 1280x720.
- 17 headless tests pass, covering the handling numbers, the tow rope and a
  full loop on every level (not steered by hand).

## Choices that depart from real handling

- Stages 1 and 2 add helper forces and a gentle shove near a berth so that a
  young child always arrives.
- Stage 2 damps the heading run-on when the player is not steering and helps
  square up near a berth. Stage 3 keeps the true run-on until the player has
  gone past a berth three times, then gets the same help.
- The towed ship returns to its anchorage between rounds.
- Island detours are computed, not hand-placed waypoints.
- Level 9 changes the wind but draws no rain.

## Not proven

- Sound has not been heard (tests ran muted).
- No real phone or tablet; touch was tried with synthetic events only.
- Stage 3 docking and towing by hand was not played through in a browser; the
  level loops in the tests use the automatic pilot.
- Reduced motion was switched on in the browser and loaded without errors, but
  its effect was not inspected by eye.
- Heel, reef buoys and hand docking have not been tuned by play, and no child
  has tried the game.
- Level progress is not saved between visits.
