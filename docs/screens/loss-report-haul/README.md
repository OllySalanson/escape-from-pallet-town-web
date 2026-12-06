# A lost raid says what waits where you fell

A first raid lost to the clock with JOY's MEDICINE BAG and a PIDGEY in the pack. What a lost raid found waits one raid in a bag where the player fell (`run/lostHaul.ts`): the next raid lands with Oak saying so, and the compass goes to it. But the result screen said the opposite. Everything was under GONE FOR GOOD, the summary said "You lost Pidgey, ... a Medicine bag", THIS RAID said "MEDICINE BAG went down with the pack - JOY will want to hear", and the footer said "What you lost stays lost". A newcomer would believe it and give up on the mission they were halfway through.

Now the report separates the two. The pane is headed WHERE YOU FELL. What waits is shown on gold, with the plan's own words beneath it: "The cloud keeps them one raid. Then they're gone." Below that, GONE FOR GOOD lists only the kit the raid packed and the pack itself. The summary, THIS RAID and the footer say the same, and in the defeat sequence's line-up each thing is stamped WAITS in gold or TAKEN in red. A loss that found nothing reads exactly as before.

| | |
|---|---|
| Before: all of it GONE FOR GOOD | ![](before-report.png) |
| After: WHERE YOU FELL, then GONE FOR GOOD | ![](after-report.png) |
| After, on a phone held upright | ![](after-report-phone.png) |
| After: the defeat sequence stamps WAITS and TAKEN (phone) | ![](after-beat-phone.png) |

All are from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and this branch (after), at 1280x800 and as the portrait phone (412x915). Each is a new game with BULBASAUR: it catches the PIDGEY, takes the MEDICINE BAG, and the raid is lost by setting the team's HP to 0 and ending the clock (`WorldScene.resolveExpiredRun`). What the raid found differs from run to run because loot is re-seated every raid.
