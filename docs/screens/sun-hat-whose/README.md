# The sun hat is the GIRL's

Mission 14 was named **BRAM'S SUN HAT** on its ribbon, the board, the favours list and the report. But Course Keeper Bram asks for his girl's hat ("My girl left her SUN HAT at the picnic") and thanks you with "Her hat! She'll be over the moon." The missions-after worker caught the mismatch.

An errand can now say whose its thing is when it isn't the giver's own (`whose` in `src/game/hub/errands.ts`). The sun hat is **the GIRL's SUN HAT**, and on the ribbon **THE GIRL'S SUN HAT**. She is the LITTLE GIRL on the beach, but "the LITTLE GIRL's SUN HAT" left Oak's wireless no room to say how far (`missionRibbon.test.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `board-2.png` from `node tools/playtest/corkBoard.mjs <url> <dir> --errands=sun-hat --raids=4`, run on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after).
