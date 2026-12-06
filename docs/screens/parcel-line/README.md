# Oak asks for his parcel in one line

The first-missions hunt (6 Dec 2026): home from mission 2, Oak gave mission 3 in
two boxes back to back - **A parcel for me never made it from Millbrook.** then
**It's somewhere in MILLBROOK.** - one place written two ways, and the second
box only saying again what the first had. Now it is one: **Before you go! My
parcel from the Mart is lost in MILLBROOK.** (`oaks-parcel` in
`src/game/hub/errands.ts`).

| Before | After |
|---|---|
| ![](before-1.png) ![](before-2.png) | ![](after.png) |

Made with `tools/playtest/oaksTour.mjs <url> <dir> --mission=2` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
