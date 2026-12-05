# THE PRIZE WINDOW's wall is the whole screen

The prize window has no wood floor of its own: the wall is its room. A screen's body keeps a margin round its cards, where the dimmed place behind shows through. Here the wall fills almost all of it, so the place showed only as thin slivers round the wall, including half a place name under the title bar. That was at every window size.

The prize room's body now has no margin, so the wall meets the title bar and the frame.

At 1366x768, shown at 2x. Main is on top and the branch below:

![](before-after.png)

The whole screen at 800x600 on the branch:

![](800x600-after.png)

Made with `tools/playtest/menusAudit.mjs --only=game-corner-prizes` at 1366x768 and 800x600 (with `--fit`, which found nothing outside its screen) against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch.
