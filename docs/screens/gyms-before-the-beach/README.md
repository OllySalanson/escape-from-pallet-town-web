# Both gyms beaten before the beach is out of the cloud

THE BEACH, where the treasure hunt's bottle lies, is under the last bank of THE HARBOUR's cloud. That bank lifts only when the last mission's thing comes home. Both gyms can be beaten long before then. So Oak's every-gym cheer said "Next, a treasure: a bottle has washed up on THE BEACH past the pier", and the player could not walk there. The game had not even put the bottle on the sand yet, because it lays the bottle only once the beach is clear. Now Oak names a legend out in the vale until the beach's cloud has lifted.

| Before | After |
| --- | --- |
| ![Before: Oak names THE BEACH, under cloud](before-oak.png) | ![After: Oak names MEWTWO in THE BUNKER](after-oak.png) |

Both pictures come from `node tools/playtest/everyGymBeaten.mjs <test-mode build url> <out dir> --clouded` (`after-cheer-6-oak-next.png`), on a new save with both gyms beaten and none of the cloud lifted. The before picture was played on a build with main's `src/game/hub/nextStep.ts` and the after picture on this change. The before run fails with "Oak sent the player to THE BEACH, still under the cloud"; the after run passes. The cloud's edge shows at the foot of both pictures.
