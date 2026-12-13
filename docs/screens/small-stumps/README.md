# A small stump is drawn as the wall it is

Rosa, on an upright phone in the 12 Dec 2026 usability test, was in THE WEST
BANK's meadow and a step up was stopped dead by "a tiny brown thing in the
grass". It was the CC0 sheet's small stump at (134,165): a stub of wood a few
pixels high (62 of its tile's 256 pixels), most of its tile bare grass, and
solid. Nothing about it said "wall", so the refused step read as the game not
answering.

The stump stays solid. The vale walls exits and lanes with small stumps on
purpose (the mouths of CHARCOAL TRACK and PICKERS' PATH), and making them
walk-over opened a second way into those exits and a hole in a wood. So the
stump is drawn again instead: a cut face with its rings over a bark collar and
roots, filling its tile (186 of 256 pixels), painted beside the vale's standing
stones in FireRed's conventions. The dead stump is the same shape in weathered
grey with its face split. Every map file's stumps change with it; no route does.

Each picture is a new save's first raid (a night raid), in THE WEST BANK.

- `before-window.png`, `before-window-close.png` (4x): `main` at 8eca54b40, a
  1280x720 window, the player two tiles south of the stump. The stub reads as
  a weed in the grass.
- `after-window.png`, `after-window-close.png` (4x): this change. A stump.
- `before-portrait.png`, `after-portrait.png`: the same on a phone held
  upright (412x915).
- `*-pressed-up.png`: the player on the tile south of it after one press of
  up. On both, the step is refused, as it was.

Made with `tools/playtest/stubStep.mjs <build url> <out dir>
[--device=portrait|window]` against a
`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` build served by
`vite preview`. It reads the stump's ink off the tile the game draws: `FAIL`
on `main` (62 pixels, from `overworld`), `PASS` here (186, from
`standingStones`). The close-ups are the window picture cropped round the
stump and scaled 4x with nearest-neighbour.
