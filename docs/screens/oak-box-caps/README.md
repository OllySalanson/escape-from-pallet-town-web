# Oak's box names what it needs as the raid names things

A Poké Ball run's box said "2 Poké Balls left in the box. Now get home!" a step after the raid's own "You found 2 POKé BALLS!". Its caption shouted "NEEDS 2 POKÉ BALLS", with an accent no other caption writes, and Oak's landing lines ("Take 2 Potions to my box", "You're 2 Potions short, though!") named the thing in sentence case. All of them now go through `fireRedCaps`: "2 POKé BALLS left in the box.", "NEEDS 2 POKé BALLS", "Take 2 POTIONS to my box.", "You're 2 POTIONS short, though!". The board's own description keeps sentence case, as its screens do.

| Before | After |
|---|---|
| ![](before-box.png) | ![](after-box.png) |

Taken with `node tools/playtest/raid.mjs <url> --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --banked=4 --shot-dialogs --shot=<dir>/raid.png`. Board round 4 deals the vale a Poké Ball run. Before is a `VITE_EPTW_TEST_MODE=pixels` build of main this morning, after is this change.
