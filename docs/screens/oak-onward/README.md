# Oak's own word for each keeper

From the third mission on, Oak's short walk takes the player from the keeper who
just got their thing back on to whoever wants the next one. Every one of those
eleven walks said the same line, "X wants a word. This way!", a few steps after
Oak's "Come on, this way!" at the rail. Now each keeper has Oak's own word
(`oakOnward` in `src/game/hub/errands.ts`), eight words at most.

| Mission home | Before | After |
|---|---|---|
| 3 | OAK: "BROCK wants a word. This way!" | OAK: "BROCK asking for help? That's a first!" |
| 4 | OAK: "The ANGLER wants a word. This way!" | OAK: "Down to the cove! The ANGLER's waiting." |
| 5 | OAK: "BILL wants a word. This way!" | OAK: "BILL's after something very old. Follow me!" |
| 6 | OAK: "The SHOPKEEPER wants a word. This way!" | OAK: "The SHOPKEEPER can't sew a stitch. Come on!" |
| 7 | OAK: "The GARDENER wants a word. This way!" | OAK: "The GARDENER's beds are parched. Over here!" |
| 8 | OAK: "The READER wants a word. This way!" | OAK: "The READER wants a word. Quietly, now!" |
| 9 | OAK: "The DAY-CARE MAN wants a word. This way!" | OAK: "The DAY-CARE MAN's little ones are hungry!" |
| 10 | OAK: "The DOCK WORKER wants a word. This way!" | OAK: "The DOCK WORKER has a heavy job going!" |
| 11 | OAK: "The RECEPTIONIST wants a word. This way!" | OAK: "Trouble at the BATTLE ARENA. Come on!" |
| 12 | OAK: "The ATTENDANT wants a word. This way!" | OAK: "The GAME CORNER's ATTENDANT needs us. Hurry!" |
| 13 | OAK: "The COURSE KEEPER wants a word. This way!" | OAK: "Last one! The COURSE KEEPER's girl is upset." |

The POLICEMAN, after Joy's walk, keeps "The POLICEMAN wants a word. This way!":
that walk is the first hour's.

`before-mission-8.png` is today's main; the `after-*` pictures are this change.
Each was made with `node tools/playtest/oaksTour.mjs <test-mode build url> <dir>
--mission=N` against a `VITE_EPTW_TEST_MODE=pixels` build, the line's own
picture from the tour.
