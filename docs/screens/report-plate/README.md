# The report's plate says only what its panes don't

Home from a new save's first raid, press L and the full report opened under a plate of three lines:

> YOU GOT OUT WITH THE GOODS.
> You brought home PIDGEY, JOY's MEDICINE BAG and ₽32. 2 Poké Balls and your Raid Pack were at risk, and came home safe. 3 Potions came home in THE LOCKER.

Every sentence after the headline was a pane under it read out loud. BROUGHT HOME shows PIDGEY, the bag and the ₽32, each with a tick. AT RISK shows the Poké Balls with a tick, the PACK row says CAME HOME, and THE LOCKER shows the Potions. A job done is its row's DONE stamp, gear walked out is its row, and a level is the Field experience rows, and the plate said those too when nothing else came home. The newcomer pass of 2 Dec cut the pack's own sentence for the same reason, because its row already said CAME HOME (`docs/screens/result-report-newcomer/`). This takes that rule to the rest of the plate.

The plate now says only the headline, unless a job came home by the wrong exit: "Job unpaid: SOUTH GATE is not WEST CULVERT." is said nowhere else, so it stays (`escapeSummary` in `src/game/run/extractionReport.ts`). A lost raid's plate is unchanged: there, what was lost and what waits where you fell are not panes.

At 1280x800 the two lines it gave back bring AT RISK, with its Poké Balls, up from under MORE:

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

At 800x600 the plate is one line instead of three:

| Before | After |
|---|---|
| ![](before-800x600.png) | ![](after-800x600.png) |

The tell-apart the old sentence had for two of a kind ("PIDGEY Lv 6 ... PIDGEY Lv 4", the break-it test of 23 Nov 2026) is now in every list of stakes. The AT STAKE pane's "Had you gone down, you would have lost PIDGEY and PIDGEY." never had it.

## How it was made

`tools/firstRaidReport.ts` here builds the game's own report (`buildExtractionReport`) for a first raid like the one `tools/playtest/firstRaid.mjs --shots --catch --home` played on 8 Dec 2026: CHARMANDER in the partner's place, a PIDGEY caught, JOY's MEDICINE BAG and ₽32 home, 2 Poké Balls at risk, 3 Potions in THE LOCKER. It was run once with main's `extractionReport.ts` (before) and once with this branch's (after); the before's plate is word for word what that real raid said. `tools/reportShot.mjs` opens each on a `VITE_EPTW_TEST_MODE=pixels` build of this branch, presses L for the full report, and photographs it, the loop paused and stepped. The scene's one change is drawing no empty line under the headline, so a plate with words in it is drawn as main draws it.

    npx vite-node docs/screens/report-plate/tools/firstRaidReport.ts -- <report.json>
    node docs/screens/report-plate/tools/reportShot.mjs <build url> <report.json> <out.png> [WxH]
