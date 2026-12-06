# Oak calls the ride in with a sentence

When a mission's thing goes into the pack, Oak calls its ride in. He said
**Got it! The bike's coming - WESTWARD ROAD, north-west!**, which read as a
place label and a heading filled into a line. Now he says it as a person
would: **Got it! The bike's on its way to WESTWARD ROAD. Head north-west!**
(and "Leave it - get home safe! ..." the same way at a minute left without
it). Two sentences, because a dash before the heading wrapped to start the
box's second row. `callTheMissionRide` in `src/game/scenes/WorldScene.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both from `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800`, which now pictures the line as `oak-calls-the-ride`, on
`VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change
(after). Each raid walks its own way, so the place differs.
