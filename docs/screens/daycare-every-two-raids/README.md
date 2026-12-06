# A level every two raids

With the cursor on a Pokémon, the DAY-CARE's help line said **Leave Squirtle with him. Two raids, and it is a level up.** That is clipped and uncontracted, and it reads as if the level comes once. The Pokémon stays as long as it is left, and every raid that ends pays it half a level (`hub/dayCare.ts`). Now it says **Leave Squirtle with him. It goes up a level every two raids.**

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `day-care.png` from `node tools/playtest/menusAudit.mjs <url>?testmode=pixels <dir>`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The audit reports 0 screens failed on both.
