# FEEDBACK's SENT WITH IT says there is more

At 1920x1080 FEEDBACK's SENT WITH IT list holds two and a half of its three rows. The third, "Game version, where you are, your last 2 moves / See it all", was cut through its second line with no MORE strip over it, so nothing said there was anything there.

The panel is drawn and measured before the picture of the moment arrives. The picture's row, with its thumbnail, is taller than "None this time", but the list had been measured as fitting (`data-flush`), so it clipped instead of scrolling. Nothing measured it again. `FeedbackScene` now asks for the measured pass (`overlay.layout()`) whenever it writes a row in place: the picture arriving, a row toggled, and the voice row redrawn.

1920x1080, the foot of the panel. Main on the left, this branch on the right:

![](1920x1080.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch, through `tools/playtest/menusAudit.mjs --only=feedback --fit`. Before the fix, the list measured 258 pixels tall holding 286 and was marked `data-flush`. After, it is marked `data-more`.
