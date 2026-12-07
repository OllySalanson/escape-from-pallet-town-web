# Bill and Brock name things as the game does in a box

Bill said "I want 1 Linen Roll and 1 Parts Crate. You're short 1 Linen Roll.", and the box broke it "1 / Linen Roll" across its rows. It was the one mixed-case list a keeper said aloud, where every other box names a thing in the game's capitals. Bill and Brock now say what they want as a person says it: "I want a LINEN ROLL and a PARTS CRATE. You're short a LINEN ROLL.", and "That takes 4 PARTS CRATES. You're short 3 PARTS CRATES." The capitals and "a" come from one helper, `itemAmountsSaid` in `src/game/items/items.ts`. Screens' sentences keep `itemAmountsFor`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a scratch copy of `tools/playtest/billShelf.mjs` cut to a save holding one PARTS CRATE and no other material, which puts HM01's barter on Bill's shelves and leaves the player one LINEN ROLL short, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
