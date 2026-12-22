# Walk past OAK and he runs after you

Out of THE BOLTHOLE with the key home, OAK is standing in the street with something to ask. You could walk straight past him, through THE RAID ARENA and over the edge, and be sent for OAK'S PARCEL without a word from him (Olly, 22 Dec 2026).

Now he shouts, runs up to you and asks. Then the ribbon comes down, and the way you were going is the way on.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: the player walks away from OAK up the avenue. On the left they reach the pit and OAK'S PARCEL is waiting at the edge. On the right OAK runs up behind them and asks for it first](whole.gif)

| | Before: at the edge, never asked | After: he comes and asks |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-runs.png) ![](laptop-after.png) |
| Phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

## How these were made

A test-mode build of `main` and one of this change, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=pastOak [--window=1280x720|--device=portrait|small]

It walks out of THE BOLTHOLE, past OAK and on to the pit, and fails if the edge, the ribbon or the valley ever names the parcel before OAK has.
