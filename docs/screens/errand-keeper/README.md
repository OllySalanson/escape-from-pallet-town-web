# A mission's thing says who it's for

A mission's thing used to say "whoever asked for it", under a description that names who did (the phone tester, 7 Dec 2026). It now names the giver as the game calls them everywhere else (`giverCalled` in `hub/errands.ts`: JOY, the POLICEMAN):

| Where | Before | After |
|---|---|---|
| A raid's PACK, pointed at | Carry it home to whoever asked for it. | Carry it home to JOY. |
| YOUR THINGS at base | Take it to whoever asked for it. | Take it to JOY. |

A thing that no errand asks for would keep the old words, because there is nobody to name. `thingsView.test.ts` checks that no mission's thing ever gets them.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

These were taken by a scratch copy of `tools/playtest/bicycle.mjs` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). It deployed to MILLBROOK, added JOY's MEDICINE BAG to the raid's bag, opened the PACK and pointed at it.
