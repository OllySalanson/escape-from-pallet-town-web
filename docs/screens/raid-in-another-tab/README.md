# A raid on in another tab

A veteran player, 22 Dec 2026. They jumped in one tab and opened the game in a second. The title said "2 POKéMON" and
nothing about the raid, and they found out at the pit's edge, on the very last press: "A raid is already under way in
another window."

Now the title says so. It asks again every few seconds, so once that tab is closed it says RAID STILL ON by itself and
offers GIVE UP RAID, as it already did.

| | On `main` | On this branch |
| --- | --- | --- |
| A laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| A big phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| A small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

And a few seconds after the other tab is closed, with nothing pressed:

![](portrait-after-tab-closed.png)

`node tools/playtest/twoTabRaid.mjs <test-mode build url> <out dir> --title [--device=portrait|small]` plays it with two
real tabs.
