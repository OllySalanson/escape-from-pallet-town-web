# The full report reads the raid clock as the raid did

Home from a raid, the result's stage says what the clock had left - "4:26 LEFT" - and the clock in the raid counted down to it. One press later the full report's corner said the same clock another way, as a meter reading: "RAID CLOCK 0:34 USED OF 5:00". Now the corner reads it as the raid and the stage do: "RAID CLOCK 4:26 LEFT" (`clockAside` in `src/game/scenes/ExtractionScene.ts`, through the stage's own `timeLeft`). The explorer run and a map maker's walked try still say how long it took, as before.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are one report, a first raid home at 0:34 on a 5:00 clock, opened as the full report at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
