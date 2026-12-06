# The time left and the time used add up to the raid

Home from the first raid, the result stage said **4:15 LEFT** while its full report said **RAID CLOCK 0:44 USED OF 5:00**. Together that's 4:59, and a player adding them up wonders where the second went. The stage worked out what was left with the time-gone-by formatter, which drops a part second. A countdown counts a part second as a whole one, which is how the raid's own clock reads it. `formatRaidClock` is that rule and `formatElapsedClock` the other, both in `run/raidClock.ts`. The stage now uses the countdown's (`timeLeft` in `src/game/scenes/ExtractionScene.ts`). `resultLedger.test.ts` pins 44.6 seconds used as 4:16 left.

| | Stage | Full report |
|---|---|---|
| Before | ![](before-stage.png) | ![](before-report.png) |
| After | ![](after-stage.png) | ![](after-report.png) |

The pictures are `the-result-settled` and `the-report` from `node tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --home --window=1280x800`, run on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after). The two runs are two different raids. Before reads 4:15 + 0:44 = 4:59, and after reads 3:47 + 1:13 = 5:00.
