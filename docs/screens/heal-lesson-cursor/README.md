# The menu comes back on HEAL after Oak's line

A new save's first raid, the first Pidgey. Oak has just said "Hurt? HEAL gives it a POTION!".

| Before | After | One SPACE later |
|---|---|---|
| ![The cursor on FIGHT at 9 of 18 HP](before.png) | ![The cursor on HEAL](after.png) | ![The Potion drunk, the cursor back on FIGHT](after-drunk.png) |

Before, the cursor stayed on FIGHT. A friend who presses only SPACE scratched on, never drank a Potion, met BLUE at 3 HP and lost their first raid 28 seconds in, with three Potions unopened.

After, the cursor rests on HEAL, the command the line names, as the catch line already rests it on BALL. One SPACE drinks the Potion and the next menu is on FIGHT again. In a hunter's fight, whose menu has no HEAL, it rests on ITEM.

## How these were made

`tools/playtest/ai-player/act start --persona=newcomer` at `EPTW_WINDOW=1280x720` on a test-mode build: NEW GAME, CHARMANDER, JUMP IN, walk to the Pidgey, GROWL three times (so the Pidgey's Tackles take Charmander to 9 of 18), then `act shot`. The after pictures are the same steps on this change's build, then one `act press Space` and `act next`.
