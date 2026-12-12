# The pack tops back up once the chest has more again

The bug hunt of 12 Dec 2026, F1. A new save's chest is cut down to one Poké Ball and one Potion. The player jumps in with the rack as it was packed for them. Then the chest is given six of each, as Oak's parcel does, and the rack at THE RAID ARENA is opened again.

| Before | After |
| --- | --- |
| ![before](before.png) | ![after](after.png) |
| The pack holds **1 Poké Ball and 1 Potion**. The other 5 of each stay in the chest, because the door saved the lean default as if the player had chosen it. | The default packs again: **3 Poké Balls and 6 Potions**. Only counts the player set are kept for the next raid. |

Made with `tools/playtest/leanPack.mjs` against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>`), one with the fix's source files set back to `main` (`--before`), at 1280x720:

    node tools/playtest/leanPack.mjs <build dir> <out dir> [--before]

The picture is the driver's `refilled.png`.
