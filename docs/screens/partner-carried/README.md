# A fainted partner was carried home

A lost raid's summary said "BULBASAUR, your partner, came home with you." whatever state the partner was in, and after a fight lost it was over the partner's own fainted card (found by the missions-after worker). A fainted partner now "was carried home", the game's own word for one come back from a lost raid (`cameBack`); one still on its feet, as when the clock runs out, still "came home with you" (`wipeSummary` in `run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The reports are the game's own: a one-off copy of `tools/playtest/clockLossReport.ts` lost a raid in a fight (`cause: 'defeated'`) with BULBASAUR the partner and a PIDGEY, both fainted, and wrote `buildExtractionReport`'s report without this change (before) and with it (after). `tools/playtest/clockLossShots.mjs` photographed each on a `VITE_EPTW_TEST_MODE=pixels` build's result screen.
