# A mission's thing is drawn once, and what else came home is FOUND

Home from a new save's first raid, the full report's BROUGHT HOME pane read:

- MISSION, then JOY'S MEDICINE BAG on Oak's ribbon, with the bag's picture and its HOME stamp,
- PIDGEY, HOME,
- the bag again, as a ×1 tile, beside the ₽32.

The bag was drawn twice, a tile of it under its own ribbon, and with no heading after MISSION, the PIDGEY and the money read as part of the mission. Now the ribbon row is the bag's one place, and what else came home stands under FOUND, the heading the pane already gives finds under a job done (`ExtractionScene.ledgerPanel`). With only the mission's thing home, its row is the pane's news, and nothing under it says "Nothing new."

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the game's own report for a first raid like the one `tools/playtest/firstRaid.mjs --shots --catch --home` played on 8 Dec 2026, built by `docs/screens/report-plate/tools/firstRaidReport.ts` (added in #1665) with main's code as it stood before #1665. Each was opened on a `VITE_EPTW_TEST_MODE=pixels` build, of main (before) and of this change (after), by `docs/screens/report-plate/tools/reportShot.mjs` at 1280x800.
