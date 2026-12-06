# oaksTour.mjs plays a save that has raided for its missions

`tools/playtest/oaksTour.mjs --mission=N` plays one raid, then writes the save as if missions 1 to N had come home. It never said how many raids that took, so a save with every mission home counted a single raid. The harbour then showed it the newcomer's way to THE RAID ARENA (`showsTheWayToTheArena`, under three raids): a gold chevron at the screen's edge through every walk and in every picture, which no real save at mission 3 or later ever sees. The driver now records one raid per mission, the fewest a save that earned them can have had.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are `12-the-next-keeper.png` from `node tools/playtest/oaksTour.mjs <url> <dir> --mission=14`, on a `VITE_EPTW_TEST_MODE=pixels` build of `main`, with the driver from `main` (before) and from this branch (after).
