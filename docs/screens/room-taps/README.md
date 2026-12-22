# Every room answers a tap

The new-phone testers, 22 Dec 2026. Jess, on an upright phone, tapped THE CHEST in their own house,
walked up to it and nothing opened. Then Jess tapped the mat to leave, walked onto it, tapped again,
and was still indoors. Only the pad's DOWN let them out. In a raid Ravi met the same thing on the mat
of MILLBROOK's POKéMON CENTER, with the clock running.

The base kept a list of the rooms that answer a tap, and eight of the thirteen were not on it: the
house and its upstairs, THE GAME CORNER, its PRIZE WINDOW, THE BATTLE ARENA, THE GREAT LIBRARY, THE
CHART ROOM, and most of THE RAID ARENA's hall. The list is gone. A tap on somebody or something walks up and
asks it, and a tap on the mat, the stairs or an archway goes out by it, in every room. In a raid, a tap on
a room's mat goes out too, even when the player is already standing on it.

Each pair is the same save, the same upright iPhone (390x844) and the same real touch, on `main` and on this
branch.

| THE CHEST tapped, before: stood in front of it | After: it opens |
| --- | --- |
| ![](house-chest-before.png) | ![](house-chest-after.png) |

| The mat tapped twice, before: still indoors | After, one tap: out in the yard |
| --- | --- |
| ![](house-mat-before.png) | ![](house-mat-after.png) |

| THE MARSHAL of THE RAID ARENA tapped, before: nothing | After: they say hello |
| --- | --- |
| ![](marshal-before.png) | ![](marshal-after.png) |

| A raid: the Center's mat tapped three times, before: still inside | After, one tap: out in the street |
| --- | --- |
| ![](raid-mat-before.png) | ![](raid-mat-after.png) |

## Making them again

`node tools/playtest/roomTaps.mjs <test-mode pixels build url> <dir> --only=bolthole,raid-arena,raid`,
on this branch's build, and with `--before` on `main`'s. With no `--only` it plays every room there is and
fails if one ignores a finger.
