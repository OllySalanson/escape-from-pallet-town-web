# The tab closed in the middle of the jump

A veteran player, 22 Dec 2026. They pressed JUMP, closed the tab, and came back to "The game closed before your
raid at Greystone Vale was over." Their pack and three Poké Balls were gone, on a raid they had never set foot in.
It could happen on the very first jump.

Now CONTINUE has them come down where they were falling to, with everything they packed.

The tab is closed here, a new game's first jump, just after JUMP is pressed:

![](laptop-1-tab-closed-here.png)

And the game is opened again and CONTINUE pressed:

| | On `main` | On this branch |
| --- | --- | --- |
| A laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after-falling.png) ![](laptop-after.png) |
| A big phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| A small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

`node tools/playtest/jumpCutOff.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small]` plays it: the
page goes at the rail, in the hop and in the fall, by a closed tab, a reload, the browser killing the page, and a
phone locked and unlocked.
