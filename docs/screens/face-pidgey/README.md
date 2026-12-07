# The first raid's landing says where SPACE is pressed

The first raid lands with one box from Oak. It said "Follow the compass to PIDGEY. Press SPACE!". Ending a box on "Press SPACE!" reads as the key that closes the box. The line it was cut from said "Walk up to it and press SPACE.", and the fight does start by facing the PIDGEY and pressing SPACE. Now it says "Follow the compass. Face PIDGEY, press SPACE!", still eight words with the speaker, on one row.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a scratch copy of `tools/playtest/firstRaid.mjs --shots` that waits for the landing box to finish typing before its picture, a new save from the title to the first raid, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
