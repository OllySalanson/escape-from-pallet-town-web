# Oak's words at the fossil machine, in his own voice

The machine in OAK'S LAB (`hub/fossils.ts`), faced:

| When | Before | After |
|---|---|---|
| a fossil is held | A machine for waking fossils. OAK: Put it on the plate, and it will be awake after your next raid. | OAK: Put it on the plate. It'll wake while you raid. |
| OLD AMBER is home | OAK: And BILL says PINE HOLLOW still weeps amber. There is something very old inside it. | OAK: And BILL says PINE HOLLOW still weeps amber. There's something very old inside it. |
| a fossil is on it | OAK: Give it a raid. It will be awake when you get home. | OAK: Give it a raid. It'll be awake when you get home. |
| a fossil has woken | The machine has stopped humming. Something is moving inside it! | The machine has stopped humming. Something's moving inside it! |

The machine's label when a fossil has woken changes from "Something is moving inside!" to "Something's moving inside!".

The held box began as narration and turned into OAK: halfway along a line. It is now Oak's alone. The visit before a fossil is held already says what the machine is ("A machine for waking fossils, borrowed from the lab on CINNABAR.").

| | Before | After |
|---|---|---|
| A fossil held | ![](plate-before.png) | ![](plate-after.png) |
| OLD AMBER home | ![](amber-before.png) | ![](amber-after.png) |

These pictures were taken against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). A scratch copy of `tools/playtest/storyLines.mjs` did the walking: it loaded a save with every mission home, walked into OAK'S LAB and faced the machine. For the held row, the save also had a DOME FOSSIL. The question that follows the held box, "Put the DOME FOSSIL on the machine?", was answered NO.
