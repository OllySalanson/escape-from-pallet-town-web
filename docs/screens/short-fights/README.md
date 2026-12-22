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

Nobody's moves, health or levels changed.

## How long the roadside fights are

TIMES

Played by `tools/playtest/fightLength.mjs` in the real game, stepped, by somebody
sensible: the best hit they have, a POTION under a third of their health, a third of a
second to read each line and most of a second at each menu. The same dice before and
after. The loops are `tools/playtest/feel/clip.mjs --moment=sameTurn`.
