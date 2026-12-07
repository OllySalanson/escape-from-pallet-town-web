# A landing reached says what it is for

Reaching a new drop-in point in a raid said "MOOR TOP reached. You can start a raid from here - it is yours whether or not this one gets home.": a contract's small print, uncontracted. It now says "MOOR TOP reached! You can land here from now on, even if this raid goes wrong.". The promise is the same: the landing is offered from then on, however the raid ends.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `tools/playtest/raid.mjs --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --skip-contract --steps=walk:86:101 --shot-dialogs` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
