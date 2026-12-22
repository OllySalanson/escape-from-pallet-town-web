# An even hit says nothing on the move panel

The first fight of every new game is the starter's NORMAL move against a wild PIDGEY, and its move panel read:

> NORMAL · POWER 40 · PP 35/35
> vs PIDGEY: NORMAL DAMAGE

FireRed has no words for a hit that is neither super effective nor not very effective: its fight says "It's super effective!", "It's not very effective..." and "It doesn't affect...", and says nothing at all of an even hit. NORMAL DAMAGE was words of our own, and under a NORMAL move it read as the move's type said twice. Now the second line speaks only when the matchup is news - SUPER EFFECTIVE, NOT VERY EFFECTIVE, NO EFFECT - and stays empty for an even hit, as it already did for a status move (`describeMoveGuidance` in `src/game/scenes/battlePresentation.ts`). Test mode's `describeForTest` still names an even hit NORMAL DAMAGE, because the AI playtester ranks moves by it; it is never drawn.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are a new save deployed with CHARMANDER, a wild Lv 2 PIDGEY met and FIGHT pressed, the loop paused and stepped throughout, on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after), at 1200x768.
