# The way to jump, whichever ball was taken

A new player on a phone, 22 Dec 2026. They took BULBASAUR, the ball on the left. BLUE went in. Then the screen
went quiet: no arrow, no words. "So... what do I press?" They waited 14 seconds.

The arrow in the gate was all that said go. It was lit for somebody stood on the red carpet, and only there. The
middle ball is taken from the carpet. The left and the right one are taken from beside it.

Now the arrow is straight ahead of them from all three, and through the first two raids the screen says
`[SPACE] JUMP`, or `[OK] JUMP` on a phone. Both wait until BLUE has gone in.

Nothing is pressed in these: the partner is chosen, everything said has been read, and they stand.

| | On `main` | On this branch |
| --- | --- | --- |
| The left ball, a laptop, 1280x720 | ![](laptop-left-before.png) | ![](laptop-left-after.png) |
| The middle ball | ![](laptop-middle-before.png) | ![](laptop-middle-after.png) |
| The right ball | ![](laptop-right-before.png) | ![](laptop-right-after.png) |
| The left ball, a big phone, 412x915 | ![](portrait-left-before.png) | ![](portrait-left-after.png) |
| The right ball, a small phone, 375x667 | ![](small-right-before.png) | ![](small-right-after.png) |

`node tools/playtest/gateArrow.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small]` takes each of
the three balls on a new game and stands there. On `main` it fails for all three.
