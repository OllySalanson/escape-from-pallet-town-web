# The pack names a thing's kind only when the kind says something

In a raid's pack, the pane beside the tiles names the thing under the cursor and, after it, its kind: MEDICINE, POKé BALLS, GEAR. Everything without a kind of its own - a TM, a stone, a coil of cable, sixty things in all - was labelled OTHER, which names nothing ("TM40 AERIAL ACE OTHER"). Gear said it twice, as the label and again as a tag after it ("QUICK CLAW GEAR GEAR"). Now the catch-all gets no label, and gear is labelled once (`kindLabel` in `src/game/scenes/BagScene.ts`).

| Before | After |
|---|---|
| ![](disc-before.png) | ![](disc-after.png) |
| ![](gear-before.png) | ![](gear-after.png) |

Each is a raid on a fresh save with the thing put in the pack, Oak's landing line pressed through, the pack opened and its cursor on the thing, at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
