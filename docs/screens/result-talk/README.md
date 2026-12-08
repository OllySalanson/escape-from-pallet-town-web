# The raid result says it the way people talk

The raid result screen (`ExtractionScene.ts`):

| When | Before | After |
|---|---|---|
| A map-maker try, out by an exit | ... Your saved game was not touched. (and in YOUR TRY: your saved game was not touched.) | ... Your saved game wasn't touched. |
| A map-maker try, not out | The walk does not count yet / ... Your saved game was not touched. | The walk doesn't count yet / ... Your saved game wasn't touched. |
| An empty raid that spent supplies | Nothing new. What is left of what you took is back at base. | Nothing new. What's left of what you took is back at base. |
| The browser would not save | The browser would not save this. It is tried again as you go back. | The browser wouldn't save this. It'll try again as you go back. |
| Another window settled the raid | ... What it did out here does not count. | ... What it did out here doesn't count. |

The COULD NOT SAVE heading stays.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

A map-maker try of the sample lane, left by boat from the FERRY STEPS. Taken by a scratch copy of `tools/playtest/makerExitRides.mjs` that waits on past the boarding for the result screen, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
