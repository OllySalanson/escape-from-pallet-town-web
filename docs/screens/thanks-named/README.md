# The POLICEMAN's thanks are said in his name

The first-missions hunt (6 Dec 2026): home with the key, at THE BOLTHOLE's
shore, Oak said **OAK: "OFFICER! Look what turned up."** and the next two boxes,
the POLICEMAN's, were in nobody's voice - **The BOLTHOLE KEY! The house is
yours now.** and **This was left on your step. Go on in!** - so a newcomer read
them as Oak's, or as the game's. The POLICEMAN had asked in his own name at the
same shore (`keeperGivesTheMission`); his thanks are said in it too now, and so
is every keeper's at a mission's shore hand-over (`handOverTheThing` in
`BaseScene.ts`, `errandLines`' `spoken` in `hub/errands.ts`). What went across
and what came back stay the game's own words, as FireRed's are. In a keeper's
own room nothing changes: nobody else is talking there.

| Before | After |
|---|---|
| ![](before-1.png) | ![](after-1.png) |
| ![](before-2.png) | ![](after-2.png) |

Made with `tools/playtest/oaksTour.mjs <url> <dir> --mission=2` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
