# Joy hands over her LEFTOVERS as a person would

Mission 1's hand-over, cut to eight words a box by the first-hour pass, left Joy with two stiff lines around her gift: "Held LEFTOVERS heal a little each turn.", a manual's entry rather than somebody handing a thing over, and "Give them out in YOUR THINGS (B).", where to give out is to hand round. They are now "These LEFTOVERS heal a little each turn." and "Pick a holder in YOUR THINGS (B).", still eight words with her name (`firstHourWords.test.ts`).

| Before | After |
|---|---|
| ![](before-heal.png) | ![](after-heal.png) |
| ![](before-give.png) | ![](after-give.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=1` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The same driver's first pin, `/follow me!"$/`, had gone stale when Oak's line became "...Follow me!"; it is case-blind now.
