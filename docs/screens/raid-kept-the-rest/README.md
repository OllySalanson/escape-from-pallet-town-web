# The raid kept the rest

A lost raid's report ends its AT STAKE panel on a verdict. With something in THE LOCKER (and a newcomer's first raid has Potions there, because the rack packs them there), it said **THE LOCKER brought 3 Potions home. Pidgey, 2 Poké Balls and your Raid Pack did not make it.** Nobody says "did not make it" of a Poké Ball, and the summary over the panel has just listed what was lost. When everything was in THE LOCKER it said **Nothing else was exposed**, but the game's own word for that is AT RISK.

Now it is **THE LOCKER brought 3 Potions home. The raid kept the rest.**, which echoes the clock-out beat's THE RAID KEPT THEM, and **Nothing else was at risk.** A first try, "... went with the raid.", made the verdict four lines long, and it ran past the panel's MORE fold.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `4-report.png` from `node tools/playtest/clockLossShots.mjs <url> <report.json> <dir>`. Each report.json was the game's own `buildExtractionReport`, run from `main` (before) and from this change (after). It was made the way `clockLossReport.ts` makes its own: a first raid lost to a trainer, with Charmander as the partner, a Pidgey, 2 Poké Balls and the Raid Pack lost, and 3 Potions in THE LOCKER.
