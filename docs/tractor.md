# Farm Day (`games/tractor`)

A tractor and trailer on a small farm: plough, sow, watch it grow, harvest, and take
the grain home. Nothing crashes, nothing is timed and nothing can be lost.

Run: `./build.sh tractor`, serve `build/`, open `/tractor/`.

## Helpers and jobs

- **Chick**: no words, no menu. A ring and a tapping hand say "touch me". Any touch sounds
  the horn and the tractor drives itself; touching to one side nudges it.
- **Dog**: the child drives (wheel and pedals, arrows or a finger on the ground), with help lining up.
- **Horse**: manual tool up and down, a third camera, a gold star for straight rows.

Ten jobs: plough, sow with rain, harvest to the silo, big field, mud, harvest then back into
the barn, heavy harvest in two trips, round the oak, rain, and the whole year.

A finished job wears a star on the menu. The stars, the helper and the job are kept in the
browser between visits; the job itself starts again. A Chick's tractor that has done no new
work for a minute goes back to where the job began, so a muddled job can still be finished.

On a phone that can vibrate, the horn, the silo, a finished job and ploughing give gentle
buzzes. A parked tractor never buzzes. The engine note rises while it works.

## Getting unstuck (Dog and Horse)

A nose against the barn with the trailer folded could once leave no way out. Now:

- The tractor keeps a short trail of places it has been (`games/tractor/src/rescue.blood`).
- After about 2 seconds of pushing without getting anywhere, an arrow and a few words show
  which way to press (`Hold Brake to go back`, `Press Go`, or `Keep holding: help is coming`).
- After about 3.5 seconds (Horse: 4.5) the tractor is eased back along its own trail to a
  clear place, with the words `Backing you out`. No progress on the job is lost.
- Nothing is towed unless the driver is pushing into something.

Near the oak (job 8) the Dog's row help is switched off, because it steered into the tree.

A Chick's finished job shows no words: a big drawn arrow and a tapping hand mark the button.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Drive and steer | arrows or W A S D, or a game pad | slide to steer on the left, pedals on the right, or touch the ground |
| Brake, then back up | down arrow or S | Brake |
| Stop | | Stop |
| Tool up or down (Horse) | E or Space | Tool (top right) |
| Camera | C | View |
| Menu | Escape | Menu |
| Next job when done | | Next |
| Choose job / helper | 1 to 9 and 0 / Q (in the menu) | tiles in the menu |
| Horn, restart job | H, R | |
| Mute | M | Sound button |

Driving uses the kit's shared controls (`kit/src/drive.blood`). Steering and pedals are
proportional: a small slide turns the wheel a little, the height of the press sets the speed.
With easy mode on, the gas holds itself once a control is touched. The controls show only when
the child is driving (not for Chick, in a menu or after a job), and a finger held through a win
or a menu does nothing until it is lifted.
A finger that rests, without sliding, on the left half drives to the ground under it. A key or
stick held through a win or a menu also does nothing until it is let go. A game pad's A button
goes on to the next job, and the horn puffs from the exhaust
and sets the sheep and ducks hopping. A Horse player who sits with the tool up sees a hand tap the
Tool button.

## Size

- Module 240.0 KB, page 349.2 KB (limit for the module: 300 KB). No model, texture or audio files.
- Triangles drawn per frame are reported by `sim_stats` (`window.sim.stats.drawn` in the
  browser), counted from the draw list. `tests/tractor.test.mjs` runs 600 frames of the built
  module and holds the figure between 10,000 and 60,000. Earlier browser counts across the
  ten jobs were about 40,000 to 53,000.
- `window.sim.stats.tris` is the size of all meshes held, not what a frame draws.

## Tests

`blood test` from the workspace root, and `node --test tests/tractor.test.mjs` after
`./build.sh tractor`. The Blood tests finish all ten jobs as Chick, Dog and Horse with scripted
drivers, mash the controls in every job and check there is a way out, and check soft-ground
slowing, sinkage and plough drag.

## Not proven

- Nothing has been tried on a real phone or tablet, or by a child.
- Sound has never been heard: every browser run was muted.
- Touch was exercised with a mouse pointer in a desktop browser, not with fingers.
- Dog and Horse jobs have been finished only by scripted drivers, not by a person.
- Long runs were played with the browser clock stepped forward, so the feel of the motion
  at real speed was only seen in short stretches.
- The way out was checked by random driving with fixed seeds, which cannot cover every pose.
- Barn assist: the test backs in from 12 to 14 metres out. From 10 metres out, 4 metres off
  line and pointing the wrong way, it can miss the door (about 3.2 metres off).
- Reduced motion was emulated once (steady camera behind the tractor); no other check.

## Cut for the triangle budget

Three sheaves per ripe cell instead of four, plainer apples and hedge leaves, and the far
trees cast no shadow. The field fences became low flower verges, because nothing stopped the
tractor driving through them.
