# BROUGHT HOME's empty line says what is true, and stops

A raid that came home with nothing new opened its BROUGHT HOME pane on a line that went on to point at the rows under it:

- "Nothing new. What the raid used up is counted below." (over THIS RAID's "Used: a Potion")
- "Nothing new in the pack. What your party earned is below." (over the party's levels)
- "Nothing new in the pack. What came out on your party is below." (over gear found)
- "Nothing new. You leave with exactly what you took in."
- "Only your Raid Pack, below, went down outside THE LOCKER." (a loss)

That is the screen read aloud to the player who is looking at it. The rows say what they are. Now the line is "Nothing new.", "Nothing new in the pack." where gear or levels came home on the party, and "Only your Raid Pack went down outside THE LOCKER." on a loss (`ledgerEmptyText` in `src/game/run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the game's own report for a raid that walked out by WESTWARD ROAD at 0:41 having drunk a Potion and found nothing, built by `buildExtractionReport` with main's words (before) and this change's (after), and opened as the full report on one `VITE_EPTW_TEST_MODE=pixels` build of this branch at 1280x800. The screen's code is the same in both, so only the report's words differ. The plate's "Nothing new. 3 Poké Balls, ..." over the panes is a separate change (#1665).
