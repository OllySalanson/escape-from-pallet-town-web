# The premise, before the first jump, in the box that says what a raid is

Before the first jump, a new game hears five boxes:

| | Before | After |
|---|---|---|
| 1 | OAK: "There you are, NAME! Pick a partner." | unchanged |
| 2 | You received CHARMANDER from PROFESSOR OAK! | unchanged |
| 3 | BLUE: "SQUIRTLE beats that. Smell ya later!" | unchanged |
| 4 | OAK: "Raiding? Grab what you can, get out!" | OAK: "Our town's under cloud. Grab it back!" |
| 5 | OAK: "Bring JOY's MEDICINE BAG home from MILLBROOK!" | unchanged |

Nothing said who the player was or why they raid (the first-session critic's item 7). Box 4 now carries the premise in the same eight words:
- **Who you are:** "our town", after "There you are, NAME": one of the town's own, the one Oak sends.
- **Why the vale matters:** the town is under the cloud, and what comes home wins it back, a piece each mission (`base/harbourCloud.ts`).
- **What a raid is:** grab, and the next box's "Bring ... home" is the getting out.

No box is added and no screen.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken by `tools/playtest/firstRaid.mjs --shots`, a new save from the title to the first raid, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
