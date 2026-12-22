# The tab closed on the way home

A veteran player who keeps leaving, 22 Dec 2026. They brought a mission home, closed the tab part-way through the thank
you, and came back. Whatever they had been about to be shown was gone for good.

Each pair is the first thing on screen after CONTINUE: `main` on the left, this branch on the right.

| Closed on | | On `main` | On this branch |
| --- | --- | --- | --- |
| "You handed over the MEDICINE BAG." | A laptop, 1280x720 | ![](laptop-present-before.png) | ![](laptop-present-after.png) |
| | A big phone, 412x915 | ![](portrait-present-before.png) | ![](portrait-present-after.png) |
| | A small phone, 375x667 | ![](small-present-before.png) | ![](small-present-after.png) |
| THE BOSS at his window | A laptop | ![](laptop-boss-before.png) | ![](laptop-boss-after.png) |
| | A big phone | ![](portrait-boss-before.png) | ![](portrait-boss-after.png) |
| | A small phone | ![](small-boss-before.png) | ![](small-boss-after.png) |
| BROCK's "Come in. I'll show you." | A laptop | ![](laptop-workshop-before.png) | ![](laptop-workshop-after.png) |
| | A big phone | ![](portrait-workshop-before.png) | ![](portrait-workshop-after.png) |
| | A small phone | ![](small-workshop-before.png) | ![](small-workshop-after.png) |

`tools/playtest/comeBack.mjs` plays each one: home with the mission, the tab closed on the words named, CONTINUE, and
everything said and shown after it.
