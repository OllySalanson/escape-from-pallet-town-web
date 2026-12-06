# The mission row says nothing it does not need to

The first-missions hunt (6 Dec 2026): home with mission 1's bag, the full report
put **Take it to Nurse Joy.** under the mission's ribbon - an advice line, in
nobody's voice, over a walk Oak takes the player on himself the moment they are
home, to Joy waiting on the road. The ribbon, the bag and the HOME stamp say it
all: the row is those now, and nothing else (`ExtractionScene.missionRow`). The
report no longer carries who a mission is for (`ReportMission.giver`), which
only that line read.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Before is the real report at the end of a first raid, from
`tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --home
--window=1280x800` on `main`. After is `tools/playtest/resultShots.mjs <url>
<dir>` on this change (its `mission` report, every check passed), both on a
`VITE_EPTW_TEST_MODE=pixels` build at 1280x800.
