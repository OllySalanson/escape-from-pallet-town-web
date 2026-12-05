# THE BATTLE ARENA's cup page stands whole at 1920x1080

At 1920x1080 a menu is 532 game pixels wide and 320 high, smaller than the 600x300 the cup page was drawn for at 1280x720. Three things went wrong there:
- the three columns needed 576 pixels across, so the prize box ran off the right edge;
- the seven bouts ran past the strip, so the seventh was cut;
- the bill was taller than the hero, so the bout strip covered FIGHT BOUT 1, the button the page exists for.

The fixes:
- The stage's column can now give down to 192 pixels, and the stage is never wider than its column.
- Each bout can give down to 64 pixels, as the rental cards already do.
- On a screen shallower than a laptop's (`data-shallow`), the bill closes up and the side stands lower. The bill also drops its LV 15 · THIS WEEK ONLY sticker, which only repeats the rule sticker's level and the prize box's week.

At 1280x720 the cup page is pixel for pixel what it was, apart from the party icons, which animate.

- `before-*.png`: `main` at `8d982a751`.
- `after-*.png`: this branch.

All four are from `node tools/playtest/arenaCups.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=1920x1080` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`): `02-the-cup-page.png` (`cup`) and `02-the-cup-side-chosen.png` (`side`).
