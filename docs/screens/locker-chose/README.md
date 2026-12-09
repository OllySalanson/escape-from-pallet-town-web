# A lost raid says THE LOCKER chose, not that it packed itself

A first raid lost - CHARMANDER at the end of its HP, a pack of potions -
plays the defeat line-up. Its last beat, THE LOCKER HELD., said why the potions
came home:

> 3 Potions came home with you. **THE LOCKER packed itself before you jumped in.**
> CHARMANDER came home too.

A newcomer never opened THE LOCKER and never saw it fill, so this told them about a
locker that packed itself at a moment they did not see. It also never said that
what goes in is a choice.

Now it says who chose:

> 3 Potions came home with you. **THE LOCKER chose what to keep.**
> CHARMANDER came home too.

A player who did fill THE LOCKER still reads "That was the call you made before
you jumped in.", so the two lines say who chose, each from its own side.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

## How they were made

On test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of main and of this branch,
at 1280x800, with the loop paused and stepped, exactly as
`docs/screens/partner-said/` was made. A new save with a level 5 Charmander at
1 HP and a pack of 3 Potions and 3 Poké Balls deploys (`tools/playtest/deploy.mjs`,
`hp: 1`). The landing's box is pressed through, a level 30 RATTATA is met
(`WorldScene.transitionToBattle`), and FIGHT is chosen. SPACE is pressed until
the line-up plays, then once a beat to the third. Each picture waits a second
and a half of real time, because the line-up's stamps are CSS animations, which
run on the wall's clock rather than the stepped one.
