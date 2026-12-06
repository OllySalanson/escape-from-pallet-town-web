# A beaten trainer says their last word in their own name

The missions tester (6 Dec 2026): BLUE beaten on the first raid said **What?! I
was just warming up... Smell ya later!** bare, where every other line he says
(on catching up, on a getaway, at the rail) is `BLUE: "..."`. Now
**BLUE: "What?! I was just warming up... Smell ya later!"**, and the same for
every trainer the battle shows beaten: the hunters, the gym practice, the
arena's bouts and the vale's own trainers (`trainerBeatenLine` in
`src/game/pokemon/battle/battleFlow.ts`, said by `BattleScene`). A trainer
with no words still gets FireRed's "X was defeated!".

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both from `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800`, which now pictures the line as `the-hunter-beaten`, on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
