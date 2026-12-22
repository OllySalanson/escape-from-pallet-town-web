# A moment's heading is its name, and the keys line says how to go on

The two moments a menu plays - a disc read (`teachMomentBody` in `src/game/ui/teachScreen.ts`) and a stone's evolution (`evolveMomentBody` in `src/game/ui/evolveMoment.ts`) - each said how to leave three times. The heading's note said ANY KEY SKIPS or ANY KEY CARRIES ON, the CARRY ON button stood under the words, and the keys line under the screen said "Any key · back to the pack" (or your things, or the chest). The notes are gone; the button and the keys line stay.

| Before | After |
|---|---|
| ![](teach-before.png) | ![](teach-after.png) |
| ![](evolve-before.png) | ![](evolve-after.png) |

The disc is TM39 read to GEODUDE in a raid's pack, as `tools/playtest/raidPackFixes.mjs` photographs it (`5-disc-read.png`). The evolution is a Thunder Stone used on PIKACHU from YOUR THINGS, as `tools/playtest/yourThings.mjs` photographs it (`06-evolved.png`), part-way through the flicker. Both are at 1200x768 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
