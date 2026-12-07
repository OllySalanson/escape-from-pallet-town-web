# Empty-handed, said as every other way out is

A raid that banked nothing but experience was headed "Nothing banked, but the experience came home." or, if somebody levelled, "You came back stronger, if empty-handed.". Every other raid out is headed "You got out ...". These two read as stock consolation, and the first is no way anybody talks. They now say "You got out with nothing but experience." and "You got out empty-handed, but stronger.".

| Before | After |
|---|---|
| ![](before-experience.png) | ![](after-experience.png) |
| ![](before-stronger.png) | ![](after-stronger.png) |

How these were made: each report was built by the game's own `buildExtractionReport`, from the setup `extractionReport.test.ts` uses (a level-5 Bulbasaur, ninety seconds in, gaining 20 experience or two levels, then out with nothing), run with `vite-node` once against main's `extractionReport.ts` (before) and once against this change's (after). Each report was then opened on the result screen with a copy of `tools/playtest/resultShots.mjs` that reads its reports from that file, in a `VITE_EPTW_TEST_MODE=pixels` build of main. The screen's own code is unchanged by this change.
