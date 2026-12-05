# HELP's MORE strip leaves no key line cut

At 1920x1080 HELP's cards are taller than the window, and the pane shows a MORE strip at its foot. The strip went through the last line of two cards ("Oak on the radio: the job, and the..." and "Q E Walk a box or a list"), leaving their top halves drawn over it.

The strip rises to cover a row it would cut, but only a row named in `SCROLL_ROWS` (`ui/MenuOverlay.ts`). HELP's key lines are list items (`li.cs-key`), and they were not named. They are now, so the strip covers a cut line whole and every line above it is whole.

1920x1080, the foot of HELP. Main on top, this branch below:

![](1920x1080.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch, through `tools/playtest/menusAudit.mjs --only=help`. The strip's cover is 63 pixels at 1920x1080 (it was 39, the strip alone). At 800x600 it is 26, the strip alone, as before.
