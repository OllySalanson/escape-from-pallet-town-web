# Oak's minute warning is one page

The first raid to reach a minute left hears what 0:00 does, once a save. Oak's line, "OAK: One minute left! At 0:00 the hunters turn ENRAGED, and you've 15 seconds to get out. Head for an exit!", was too long for the box. It ran to a second page with no speaker on it, and said "get out" twice. Now it is one page: "OAK: One minute left! At 0:00 the hunters turn ENRAGED - 15 seconds to get out!".

| Before, page 1 | Before, page 2 | After |
|---|---|---|
| ![](before-1.png) | ![](before-2.png) | ![](after.png) |

Taken with a scratch copy of `tools/playtest/firstRaid.mjs --shots` on a new save, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). Once the first raid's landing box is read, the copy calls `WorldScene.warnOfEnrage(59000)`, the method the clock calls at a minute left, so the real warning is shown on the real screen. The first raid's clock does not run while its catch is waiting, so standing still never reaches the minute. That is why the clock in the pictures reads 4:56 and 4:58 rather than 1:00.
