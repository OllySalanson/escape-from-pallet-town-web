# THE PRIZE WINDOW's last shelf is whole on a screen 360 high

At 1280x720 and 2560x1440, which are both 360 game pixels high, the FOR THE HOUSE plate under the last shelf lost its bottom edge. The help bar draws a one-pixel rule up over the body's foot (`box-shadow` a pixel up). #1226 took the prize room's padding to 0 so the wall would fill the screen, and that put the wall's last pixel, with the plate's frame on it, under the rule.

The room keeps one game pixel at its foot again (its top and sides stay at 0, so no harbour shows round the wall). The four shelves are designed to fit the authored 360-high screen, and with that pixel back they missed by two. The gap between shelves goes from four pixels to three, so they fit whole with no MORE strip.

1280x720, the foot of the wall. Main on top and this branch below:

![](1280x720.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch, through `tools/playtest/menusAudit.mjs --only=game-corner-prizes --fit`, at 1280x720, 1366x768, 1920x1080 and 2560x1440. On the branch the wall holds its shelves exactly at 1280x720 (598 in 598), 1366x768 and 2560x1440. At 1920x1080 it shows its MORE strip, as before.
