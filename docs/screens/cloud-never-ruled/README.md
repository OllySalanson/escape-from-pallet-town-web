# The harbour's cloud never ends on a ruled line

The edge of a cloud bank is meant to wander out past the tiles it lies on, between `CLOUD_SPILL_LEAST` and the spill, and dither away. Its drift moves slowly, though, and where it held a whole side of a bank in, all that was left past the tile line was a solid three-pixel rim. The cloud ended there on a second ruled line, three pixels out from the first. With nine missions home, THE DAY-CARE's pen was a box like this on three sides: its east side, its top and its foot. The long pier's bank had one too. Across every bank, in the state where it is the next to lift, there were 13 such stretches of edge.

Now the least it spills is a solid three pixels (`LEAST_SOLID`, so the tile line stays buried), and then a dithered rim that wanders out between 9 and 19 pixels (`LEAST_WANDER`, `LEAST_WAVE`). Where the edge already reaches further, nothing changes. `harbourCloudPaint.test.ts` now fails on any straight run of edge that ends on its rim alone. It finds the 13 on `main` and none on this branch. The promenade's railing is left out, because the cloud stops at a rail on purpose.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both come from a scratch driver that seeds a save with nine missions home and starts the yard at tile (47,37), on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this branch (after), at night by the harbour's clock. The two dark posts in the cloud are the pen's fence, seen through one of the cloud's dim gaps, which are there on purpose. Nothing is drawn over the cloud.
