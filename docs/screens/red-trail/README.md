# Oak names the red trail, and BLUE

Home from mission 1, the pit plays the raid back: the player's walk in yellow dashes, the hunter's a step behind in red. Oak said "The red's him: ..." or, if the stands gasped, "That gasp was him: ...". A newcomer could not tell that "him" was BLUE, nor that the red marks were his trail (the first-hour tester). Now he names both, the hunter first: "BLUE's red trail: right behind you." and, for a hunter beaten after his last step, "BLUE's red trail: caught up, and lost!". Every hunter is named the same way ("LORELEI's red trail"), and one the game cannot name is "A hunter's red trail". The box stays within the opening's eight-word cap, the speaker counted.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken by `tools/playtest/firstRaid.mjs --catch --home --shots`, a new save through mission 1 and home, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The two playthroughs went differently: in the before, BLUE was still behind the player at the end ("right behind you"); in the after, the player beat him ("caught up, and lost!"). Both endings of the line are pinned in `replayReading.test.ts`.
