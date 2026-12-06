# What Brock wires with a Cable Coil

The Cable Coil's card said **Brock wires the beacon and the bay with it.** "The bay" was the code's name for the healing machine (`recovery-bay-2`). In THE HARBOUR "the bay" is the sea the SEAGALLOP comes in across, so the card read as if Brock wires the sea. Now it says **Brock wires the beacon and Healing II with it.** That is the name the workshop's own card gives the second healing machine, which is built with 2 Cable Coils (`src/game/hub/workshop.ts`).

"The second healing machine" was tried first. It left "it." alone on the card's second line, and the after picture shows the shorter name fits on one.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `02-where-it-is-used.png` from `node tools/playtest/yourThings.mjs <url>?testmode=pixels <dir>`, run on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after). Every one of its checks passes on the after build.
