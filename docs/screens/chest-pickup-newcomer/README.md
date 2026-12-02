# The chest's partner swap and a full pack, said plainly

The captain, playing as a new player on 1 Dec 2026, could not act on words he
did not understand. Three lines a new player can meet in the first hour, at THE
CHEST and on the way out of a raid with a full pack, read like small print.

| Before | After |
|---|---|
| ![before](before-swap.png) | ![after](after-swap.png) |

## Every line changed

| Where | Before | After |
|---|---|---|
| THE CHEST, C on the partner: swap your partner | Charmander (Level 5) is your last Pokémon. Swapping releases it for good for a level 5 starter as hurt as it is now, with no supplies. | Swap Charmander (Level 5) for another starter, just as hurt? Charmander goes for good. |
| A find on the ground, the pack too full for it | No room for 3 POTIONS - it needs 3 squares. Drop something from the PACK and come back for it. | No room for 3 POTIONS - it needs 3 squares. Make room in your PACK, then take it. |
| At the rail, a pack with no room for a catch | Your pack is full, so a catch has nowhere to go: a Pokémon needs 4 free squares. | Your pack is full: leave 4 squares free for a catch. |

"Come back for it" was said to a player still standing on the find: SPACE on
it takes it once there is room (`WorldScene.lootUnderfoot`).

## How it was made

`tools/playtest/chest.mjs <build> <out> --window=1280x800` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this branch
(after): its swap-screen picture. The other two lines are listed, not
photographed: each needs a pack filled to the brim first.
