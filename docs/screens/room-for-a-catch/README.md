# No room for a catch is not a full pack

Every panel on the way to THE RIM warns when the pack has no room for a catch. A catch takes a 2x2 block of squares (`DeploymentFlow.packHasRoomForACatch`). The warning said **Your pack is full: leave 4 squares free for a catch.**, but in this raid the pack holds 16 squares of 18 (`the-pack.png`), so it was not full. Now it says **No room in your pack for a catch: a Pokémon takes 4 squares.**

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

![The same pack on YOUR THINGS: 16/18](the-pack.png)

The pictures are `rim-1280x800.png` and `locker-1280x800.png` from `node tools/playtest/menuShots.mjs <url>?testmode=pixels <dir> --raid --window=1280x800`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
