# Farm Day (`games/tractor`)

A tractor and trailer on a small farm: plough, sow, watch it grow, harvest, and take
the grain home. Nothing crashes, nothing is timed and nothing can be lost.

Run: `./build.sh tractor`, serve `build/`, open `/tractor/`.

## Helpers and jobs

- **Chick**: no words, no menu. A ring and a tapping hand say "touch me". Any touch sounds
  the horn and the tractor drives itself; touching to one side nudges it.
- **Dog**: the child drives (buttons, arrows or a finger on the ground), with help lining up.
- **Horse**: manual tool up and down, a third camera, a gold star for straight rows.

Ten jobs: plough, sow with rain, harvest to the silo, big field, mud, harvest then back into
the barn, heavy harvest in two trips, round the oak, rain, and the whole year.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Drive and steer | arrows or W A S D | Go, Back, Left, Right, or touch the ground |
| Tool up or down (Horse) | E | Tool |
| Camera | C | View |
| Menu | Escape | Menu |
| Next job when done | | Next |
| Choose job / helper | 1 to 9 and 0 / Q (in the menu) | tiles in the menu |
| Horn, restart job | H, R | |
| Mute | M | Sound button |

## Size

- Module 216.3 KB, page 307.6 KB (limit for the module: 300 KB). No model, texture or audio files.
- Triangles drawn per frame, counted by wrapping `drawArrays` and `drawElements` in the
  browser (shadow, sky and post passes included), at 1280x720: between about 40,000 and
  53,000 on jobs 1, 5, 7, 8, 9 and 10. A headless test holds the upper bound under 60,000.
  The `tris` figure in `sim_stats` is the size of all meshes held, not what a frame draws.

## Not proven

- Nothing has been tried on a real phone or tablet, or by a child.
- Sound has never been heard: every browser run was muted.
- Touch was exercised with a mouse pointer in a desktop browser, not with fingers.
- Long runs were played with the browser clock stepped forward, so the feel of the motion
  at real speed was only seen in short stretches.
- Barn assist: the test backs in from 12 to 14 metres out. From 10 metres out, 4 metres off
  line and pointing the wrong way, it can miss the door (about 3.2 metres off).
- Mud, soft ground, the edge slow-down and the oak are covered only by whole-job and
  mashing tests, not by numbers of their own.
- Reduced motion was emulated once (steady camera behind the tractor); no other check.

## Cut for the triangle budget

Three sheaves per ripe cell instead of four, plainer apples and hedge leaves, and the far
trees cast no shadow. The field fences became low flower verges, because nothing stopped the
tractor driving through them.
