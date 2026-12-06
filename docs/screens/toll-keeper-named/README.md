# Oak names the TOLL KEEPER as the game names a person

Mission 2's landing: Oak said **I've had a word with the Toll Keeper. The
road's open!**, the one person in a line of his named in mixed case where the
game writes people in capitals (the POLICEMAN, JOY, the DAY-CARE MAN). Now
**I've had a word with the TOLL KEEPER.** (`bolthole-key`'s `landing` in `src/game/hub/errands.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are `landed` from `tools/playtest/keyRaid.mjs <url> <dir>` on
`VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change
(after). The driver now reads a box once it has typed out - it read "You found
the BOLTHOLE KEY" short of its "!" and failed on `main` - and knows Oak's ride
call as #1347 words it ("... on its way to WESTWARD ROAD. Head west!"); on the
after build every one of its checks passes.
