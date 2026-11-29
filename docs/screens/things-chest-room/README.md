# YOUR THINGS: the chest has its rows, and a padlock says what it means

The cynic's row 18. At 800x600 THE CHEST on YOUR THINGS was one row of
squares cut through by its MORE strip, and nothing on the screen said what
the padlock on a thing in the pack meant.

- **The strip under the screen is its keys line alone.** It kept two lines for
  help that YOUR THINGS never has, because the card under the chest already
  answers for the thing under the cursor. Those two empty lines were the
  chest's second row. What a key just did (a status line) is now said on that
  card, in place of the thing's description, until the cursor moves on
  (`ThingsScene.handSaid`, `pixelScreen`'s `keysOnly`).
- **A kept thing's card starts with "Kept on a wipe"**, which is what its
  padlock means, in the pack or in the locker.
- **The pocket tabs wrap onto a second line** rather than running off the
  chest's side. With the Ranger pack beside it at 800x600 they ran off, E and
  all.

| | Before | After |
| --- | --- | --- |
| 800x600 | ![](800x600-before.png) | ![](800x600-after.png) |
| 1920x1080 | ![](1920x1080-before.png) | ![](1920x1080-after.png) |

What a key said, on the card, and the tabs wrapped beside the Ranger pack
(800x600):

![](said-on-the-card-800x600.png)
![](ranger-pack-tabs-800x600.png)

Made against a test-mode build (`VITE_EPTW_TEST_MODE=1`):

- the before and after pairs with `node tools/playtest/menusAudit.mjs <build> <out> --window=<size> --fit --only=your-things`;
- the last two with `node tools/playtest/yourThings.mjs '<build>?testmode=pixels' <out> --window=800x600`.

`yourThings.mjs` now fails in three cases:

- the chest shows fewer than two rows;
- the tabs run off its side;
- the keys strip keeps lines of help, or what a key said is not on the card.
