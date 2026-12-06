# A mission home over a catch fits an 800x600 window

The result screen a new save's first raid ends on: PIDGEY CAUGHT! over
MISSION 1, JOY'S MEDICINE BAG. In an 800x600 window the stage was 78 pixels
taller than its room after all three of its fit steps, and focusing BACK TO
THE ARENA scrolled it: the headline went out of sight under the title, the
ribbon's top with it, and the next mission's card lost its foot.

A fourth step now draws the deed at the game pixel: the headline in the one
size of letter, and the ribbon at the size it has on the rim.

- `before-in-play.png` - the real first raid at 800x600 before this change (a SQUIRTLE save, the tutorial pass, 6 Dec 2026).
- `before.png` - `tools/playtest/resultMoment.mjs`'s new `mission` report on `main` before this change, which it fails: deed, card and buttons drawn off the stage.
- `after.png` - the same report with this change: everything on the stage.

Made with `node tools/playtest/resultMoment.mjs <test-mode build> <out> --window=800x600`.
