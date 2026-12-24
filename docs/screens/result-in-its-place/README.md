# The card a raid ends on stands in its place again

**When a raid ends, the player feels** what happened to them in big letters first: YOU WENT DOWN. or PIDGEY CAUGHT!

From 22 to 24 December 2026 those letters were cut. The card a raid ends on and the scenes drawn over the whole screen (a move taught, a stone used, a fossil woken, a chest opened) had come to share one name in the stylesheet, `moment-stage`, and a rule meant for the scenes lifted the card out of its place, won or lost, at every size. It ran up under its own title and down over its own keys line, so the big letters were half hidden on a small phone, and so was the line that says JOY must revive somebody before the next raid.

The scenes have a name of their own now, `moment-whole`, and the card goes between its title and its keys line, where it fits itself to the room there really is.

| | Before | After |
|---|---|---|
| 375x667, lost to VENUS & PLUTO | ![](before-lost-small-phone.png) | ![](after-lost-small-phone.png) |
| 375x667, a first mission home with a catch | ![](before-won-small-phone.png) | ![](after-won-small-phone.png) |
| 800x600, a catch | ![](before-won-800x600.png) | ![](after-won-800x600.png) |
| 1280x720, lost | ![](before-lost-1280x720.png) | ![](after-lost-1280x720.png) |

Six lost raids and nine won were opened at 375x667, 800x600 and 1280x720, and the lost ones on a tall phone too: every one stood out of its place before, and none does after.

Taken by `tools/playtest/lossFrames.mjs` on the reports `tools/playtest/lossReports.ts` writes, and by `tools/playtest/resultMoment.mjs`, on `VITE_EPTW_TEST_MODE=pixels` builds, through `tools/playtest/filmOnline.mjs --before`. Both now fail when the card is not between its title and its keys line (`tools/playtest/resultStage.mjs`): asked only whether everything was inside the card, they had no way to see that the card itself had moved.
