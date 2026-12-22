# What was packed for you stays packed

The new-phone testers, 22 Dec 2026. The game had packed three POKé BALLS for the raid. One GREAT BALL was
put in beside them, YOUR THINGS was shut and opened again, and the POKé BALLS had left the pack without a
word. A SUPER POTION packed did the same to the Potions.

Now they stay: whatever is packed beside them, however often the screen is opened, through a page opened
again, a bigger pack put on, and the jump.

Each pair is the same save, two raids in and out in the yard, the same small upright phone (375x667) and the
same real touches, on `main` and on this branch. It has to be the yard or a room: in THE RAID ARENA's hall,
where a new game starts, the pack is held open for the whole visit, so nothing was lost there.

| A GREAT BALL packed, by finger | Shut and opened again, before | After |
| --- | --- | --- |
| ![](ball-packed.png) | ![](ball-opened-again-before.png) | ![](ball-opened-again-after.png) |

| A SUPER POTION packed as well | Shut and opened again, before | After |
| --- | --- | --- |
| ![](potion-packed.png) | ![](potion-opened-again-before.png) | ![](potion-opened-again-after.png) |

## Making them again

`node tools/playtest/packStays.mjs <test-mode pixels build url> <dir>` on this branch's build, and with
`--before` on `main`'s. It fails if anything in the pack has gone.
