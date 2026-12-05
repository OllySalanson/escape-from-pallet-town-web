# A cup's level is said once, and never lost

Every line that shows a cup's rule gives its level beside it, and only the LITTLE CUP's rule named the level too, "First stages only, at Lv 15.". So the level was said twice:
- the HOW WILL YOU FIGHT? row read "First stages only, at Lv 15. Lv 15 · this week best 0 of 7";
- the board's line said "First stages only, at Lv 15. Everybody at Lv 15.".

The rule is now "First stages only.".

On a screen shallower than a laptop's, #1252 let the cup page's LV · THIS WEEK ONLY sticker give way, on the grounds that the rule already said the level. That was only true of the LITTLE CUP: for every other cup the level was gone from the page. There, the prize box now says EVERYBODY AT LV 15 under BEST THIS WEEK, in room it already had.

- `before-*.png`: `main` at `e76af1933` (with #1252).
- `after-*.png`: this branch.

From `node tools/playtest/arenaCups.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=1920x1080` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`):
- `board` is `01-three-ways-to-fight.png` (the LITTLE CUP row);
- `cup` is `02-the-cup-page.png` (the rule sticker, and the level under the prizes).
