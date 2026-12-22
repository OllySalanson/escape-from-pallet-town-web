# A fight's buttons are a fingertip tall

The new-phone testers, 22 Dec 2026. On a 375x667 phone the moves and the balls were 20 pixels tall, over a
black gap where the raid's keys had stood. "I have to aim," said Ravi, in all three of Ravi's fights. A newer iPhone
is as short once its browser's bars are up.

Now they are 40, and the commands over 50. A fight does not use the raid's keys, so its picture
grows down into their place, and the spare height goes to the buttons before the scenery. The d-pad, OK and
BACK stand where they stood.

Each pair is the same new save on the same upright phone (375x667), on `main` and on this branch.

| | Before | After |
| --- | --- | --- |
| The commands | ![](commands-before.png) | ![](commands-after.png) |
| The moves | ![](moves-before.png) | ![](moves-after.png) |
| The balls | ![](balls-before.png) | ![](balls-after.png) |

## Making them again

`node tools/playtest/fightButtons.mjs <test-mode pixels build url> <dir>` on this branch's build, and with
`--before` on `main`'s. It measures every button as a finger finds it, presses FIGHT, a move and a ball near
the foot by real touches, and fails if a button is under 40 pixels, a press misses, or the picture is out of
its place for a frame as the fight opens and shuts.
