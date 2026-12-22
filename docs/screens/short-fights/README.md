# A fight waits for you to read something once

A new phone player, 22 Dec 2026, tapped about 250 times to get through one man on a
road. Most of those taps were for words they had already read: "Your BULBASAUR used
TACKLE!", "It's not very effective...", "Foe GEODUDE used TACKLE!", every turn, each
waiting for a tap.

The second time a turn goes the same way, before on the left and after on the right.
The move is chosen and nothing else is pressed:

![One blow, and it waits. After, the whole turn goes by and the menu is back](same-turn.gif)

On two phones, 412 by 915 and 375 by 667, before and after of each:

![The same turn on two phones](same-turn-phones.gif)

- **A line this fight has said before moves on by itself**: up whole, for 650 ms, or
  800 ms for a blow, which is as long as its lunge and falling bar take. A tap still
  goes sooner (`BattleScene.isSaidBefore`, `DialogBox.showPassing`).
- **"It's not very effective..." is said once.** After that a blow says it by the
  soft thud it lands with (`hearItLandSoftly`).
- **News always waits**: somebody down, somebody new out, and a catch
  (`ALWAYS_NEWS`).
- The tap that would have read the last line does not choose for you: the menu takes
  no OK for a moment after it comes back, as it always has.

HIKER PELL sends his GEODUDE out first now, and his DIGLETT second. Sand in your eyes
stays there, so with the DIGLETT first every blow at the GEODUDE was thrown half blind.
Somebody who only ever uses their first move beats him 89 to 95 times in 100 at level 7,
from 15 to 49. Nobody's moves, health or levels changed.

## How long the roadside fights are

At the pace of the player who counted: 250 taps in five minutes, so 1.2 seconds each.
One new partner at level 7, three POTIONS, the best hit it has. The middle of the two or
three fights played both before and after, for the partner each team takes longest over:

| | Before | After |
| --- | --- | --- |
| HIKER PELL, a BULBASAUR | 42 turns, 221 taps, **4:34**, won 0 of 2 | 33 turns, 93 taps, **2:31**, won 2 of 2 |
| ORCHARDIST BEA, a SQUIRTLE | 21 turns, 108 taps, **2:10**, won 3 of 3 | 21 turns, 64 taps, **1:41**, won 3 of 3 |
| NETTER BRYN, a CHARMANDER | 19 turns, 96 taps, **1:59**, won 3 of 3 | 19 turns, 63 taps, **1:37**, won 3 of 3 |
| SCOUT TAM, a BULBASAUR | 11 turns, 56 taps, **1:08**, won 3 of 3 | 11 turns, 39 taps, **0:56**, won 3 of 3 |
| COLLIER BRAM, a SQUIRTLE | 6 turns, 42 taps, **0:54**, won 3 of 3 | 6 turns, 31 taps, **0:46**, won 3 of 3 |
| DROVER HALE, a SQUIRTLE | 7 turns, 38 taps, **0:46**, won 1 of 3 | 7 turns, 27 taps, **0:39**, won 1 of 3 |
| RAIDER KIT, a CHARMANDER | 6 turns, 33 taps, **0:41**, won 3 of 3 | 6 turns, 27 taps, **0:37**, won 3 of 3 |

Over all 51 fights played both ways the middle one goes from 57 seconds to 49, those over
a minute from 24 to 16, and a turn from five and a half taps to under four. On a first
job these people send smaller teams.

## Mission 2's MEOWTH

A second new phone player pressed the same button nine times at it, 87 seconds, while it
GROWLed four times. That was a game from before foes stopped wasting their turns. Timed
again the same day, eight fights a row, the same pace as the table above:

| Partner | Middle fight | Longest | Turns |
| --- | --- | --- | --- |
| BULBASAUR, level 6 | 24 s | 29 s | 2 to 6 |
| BULBASAUR, level 7 | 21 s | 30 s | 2 to 6 |
| CHARMANDER, level 6 | 17 s | 21 s | 2 to 4 |
| CHARMANDER, level 7 | 12 s | 16 s | 1 to 2 |
| SQUIRTLE, level 6 | 24 s | 27 s | 4 to 5 |
| SQUIRTLE, level 7 | 21 s | 30 s | 2 to 6 |

All 48 were won. It GROWLed once or twice in most of them, and three times at worst.
`guardsPlaced.test.ts` now fails if the middle fight goes over five turns.

**Still over a minute:** HIKER PELL for a BULBASAUR, ORCHARDIST BEA for a BULBASAUR or a
SQUIRTLE, NETTER BRYN for anybody, and RAIDER KIT for a SQUIRTLE (1:16, the one time it was
timed). That is now how many turns they take, not the waiting. And DROVER HALE still beats a
BULBASAUR or a SQUIRTLE on its own more often than not. Both are left for when all the
fights are balanced together.

Played by `tools/playtest/fightLength.mjs` in the real game, stepped, by somebody
sensible: the best hit they have, a POTION under a third of their health, nine tenths of a
second to look at each line (`--read=900`) and eight tenths at each menu. The same dice
before and after. The loops are `tools/playtest/feel/clip.mjs --moment=sameTurn`.
