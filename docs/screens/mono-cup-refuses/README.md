# THE MONO CUP refuses a row that shares no type with the side

The MONO CUP's rule is "All of a side share one type." It was checked only on the whole side, so the counter let CHARIZARD and BLASTOISE go IN beside a DUGTRIO. Then all it said was "YOUR SIDE MUST SHARE ONE TYPE THIS WEEK.", over a FIGHT button that would not go. Now a row that shares no type with the side already chosen is refused, as the other cups' rules are: "One type a side this week: CHARIZARD shares none with your side."

| Before | After |
| --- | --- |
| ![Before: DUGTRIO, CHARIZARD and BLASTOISE on one side, FIGHT shut](before-side.png) | ![After: DUGTRIO, DIGLETT and GOLEM, FIGHT open](after-side.png) |

Both pictures come from `node tools/playtest/arenaCups.mjs <test-mode build url> <out dir>` (`02-the-cup-team.png`). The run took its side from rows that were not refused, during a week when the MONO CUP was the cup (ISO week 50 of 2026). It was played on a build of `main` for the before picture and of this change for the after picture. The before run failed "the explorer has a side that keeps this week's rule"; the after run passes every check.
