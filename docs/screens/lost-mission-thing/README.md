# A mission's thing lost with the raid is still the mission

MISSION 2's BOLTHOLE KEY was in the pack when the raid was lost. What a lost raid found waits one raid in a bag where the player fell (`run/lostHaul.ts`), so the key was not laid in MEOWTH'S HOARD again. But the rim then took the mission off its card: it offered THE CASE, a job, and the raid's compass led to that job. A newcomer who lost their key was never told where it was, and the mission they had just been sent on had gone.

Now the mission follows its thing into the bag. The rim still offers MISSION 2: THE BOLTHOLE KEY. Oak lands the raid on "YOUR THINGS are where you fell, the BOLTHOLE KEY and all. Follow the compass!" The compass goes to the bag, which shows the key first, and the ride home waits for it as a held mission's always does. Taking it calls the ride, and the Policeman's handover is as before.

| | |
|---|---|
| The raid lost with the key in the pack | ![](lost.png) |
| Before: the next rim offers THE CASE | ![](before-rim.png) |
| After: the rim offers MISSION 2 | ![](after-rim.png) |
| After: Oak says where it is | ![](after-landing.png) |
| After: the bag where the player fell, the key first | ![](after-bag.png) |

All are from `tools/playtest/ai-player/act` (1280x800) on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and this branch (after). The raid was lost at MEOWTH'S HOARD by setting the team's HP to 0 and ending the clock (`WorldScene.resolveExpiredRun`). Each after picture comes from the same save, written as that raid settled.
