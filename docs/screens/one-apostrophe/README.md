# Every apostrophe on the canvas is the same mark

The game's lettering (Orange Kid) draws a curly ’ as a slanted tick and a straight ' as an upright one, and the game's words use both. Most dialogue uses the straight mark, while the vale's place names and many keepers' lines use the curly one: about 140 strings in `src/game` and 45 in the vale's mapcraft programs. So one box could hold both. Mission 2's guard says "The wild MEOWTH is guarding MEOWTH’S HOARD. It won't let you near!", and Oak's hall lines used to change mark from one box to the next (#1461).

Now `withPlainApostrophes` in `src/game/ui/pixelText.ts` draws every apostrophe as the straight mark. It runs where every canvas `Text` is filled, stroked and measured, so it covers dialogue boxes, captions, speech bubbles, the hint line and the battle's words, and the measuring agrees with the drawing. A line written either way now draws the same, and no string had to change. That was firstmate's pick of three options: the other two were rewriting every string, which means regenerating the vale's map file, or leaving it.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are the guard's line from a one-off copy of `tools/playtest/keyRaid.mjs <url> <dir>` that also shoots whenever a box says "guarding". The copy was not committed. `keyRaid.mjs` plays mission 2 from a seeded save. The before build is an older `main`, from before the line said "won't" (it read "will not"). So the before has one slanted ’ and the after has two upright marks in one box. Only the mark's drawing is this change.

The DOM menus set their HTML in 43 separate places, with no one boundary to settle the mark at, so they are left as they are.
