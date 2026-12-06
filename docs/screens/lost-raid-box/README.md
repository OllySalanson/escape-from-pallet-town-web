# A lost raid's THIS RAID box says money as money, and JOY as JOY

The missions tester (6 Dec 2026): a lost raid's THIS RAID box read **Put down to
make room: 32x Pokédollars**, where money everywhere else is a sum (₽32), and
**MEDICINE BAG went down with the pack - Nurse Joy will want to hear**, where
every other line calls her JOY. Now: **Put down to make room: ₽32**
(`itemText` in `src/game/scenes/ExtractionScene.ts`, which `Used:` reads too),
and **MEDICINE BAG went down with the pack - JOY will want to hear**, the giver
called as every line calls them (`giverCalled`, in the report's pressure lines
in `src/game/run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/resultShots.mjs <url> <dir>` (its `lost` report now
has ₽32 put down for room) on a `VITE_EPTW_TEST_MODE=pixels` build of `main`
(before) and of this change (after). The giver's line is written by the report
from a save, so `extractionReport.test.ts` holds it rather than a picture.
