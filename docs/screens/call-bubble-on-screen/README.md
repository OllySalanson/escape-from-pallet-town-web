# A townsperson's call stays on the screen

A raid's townsfolk call out as the player passes (`world/villageCalls.ts`), in a bubble over the speaker. Opening the pack or the party leans the paused world aside for the panel, and a bubble seated a moment before was carried with it to the screen's edge and cut there: "for me!" with no "Wait" (visual hunt, 5 Dec 2026, at 1280x720).

The bubble is now seated again once the lean settles, as the world's captions already were, and the screen's two sides are walls it slides along clear of. One that still cannot stand wholly on the screen beside its speaker goes unsaid.

| Before (main), the pack just opened | After |
|---|---|
| left half of `before-after.png` | right half |

![](before-after.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch at 1280x720: a raid deployed with `deploy.mjs`, Oak's first words read through, the nearest townsperson in earshot made to call "Wait for me!" (`WorldScene.villageCall`), and the pack opened with B. Cropped to the left half of the screen's middle.
