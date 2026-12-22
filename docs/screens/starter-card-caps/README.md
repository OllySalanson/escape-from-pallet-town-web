# The starter's card names its type and moves as the battle does

A new game's first choice is a ball on Oak's rail, and walking up to one shows its card. It read:

> CHARMANDER
> Fire
> The quickest: often hits first
> Lv 5: Scratch, Growl

A screen later the same Pokémon is "CHARMANDER used SCRATCH!", and every move and type the canvas names is in FireRed's capitals: the battle's moves, its "NORMAL · POWER 35", its "Foe SHELLDER used WITHDRAW!". The card was the one place a type and a move were in another case, which made it read as a form filled in rather than part of the game. Now it says **FIRE** and **Lv 5: SCRATCH, GROWL** (`typeWords` and `ballPreviewLines` in `src/game/base/starterTable.ts`, through `fireRedCaps`). The note between them is prose, and stays as it is.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are a new game walked from the title to the ball in front of Oak and SPACE pressed, the loop paused and stepped, on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after), at 1200x768.
