# YOUR THINGS says the evolution once, in its moment

A stone used from YOUR THINGS opens the evolution moment: the one it was flickers into the one it became, under FireRed's "Congratulations! Your Pikachu evolved into Raichu!", until a key carries on. Back on the list, the card then said the congratulations again, in the description's place under the cursor. The stone was used up, so the cursor was on the GREAT BALL, and the evolution stood under GREAT BALL and its icon.

Now the moment is the whole saying, and the card answers for the thing under the cursor, as FireRed's bag says nothing after its evolution scene (`endMoment` in `src/game/scenes/ThingsScene.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the list straight after the moment, as `tools/playtest/yourThings.mjs` photographs it (`06b-said-on-the-card.png` before, `06b-back-on-the-list.png` after), at 1200x768 on `VITE_EPTW_TEST_MODE=pixels` builds of main and of this change. The driver now fails if the card says anything there.
