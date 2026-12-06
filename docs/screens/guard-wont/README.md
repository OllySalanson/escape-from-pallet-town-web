# A guard won't let you near

Mission 2's MEOWTH, met at its hoard, said **The wild MEOWTH is guarding MEOWTH'S HOARD. It will not let you near!** Nobody in the game talks like that. `npm run vale` flags the line as uncontracted (`Tells.NoContraction`). Now it says **It won't let you near!**, and a guard come at again says **The MEOWTH won't let you near MEOWTH'S HOARD!** (`guardChargeLines` in `src/game/world/guards.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are from a one-off copy of `tools/playtest/keyRaid.mjs` that also photographs the box once the guard's line has typed out. It ran on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after).
