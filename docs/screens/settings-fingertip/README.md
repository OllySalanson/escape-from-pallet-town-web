# SETTINGS is tapped by a finger

On a 360x740 phone each row of SETTINGS (SOUND, MAP TOOLTIPS, FULL SCREEN,
FEEDBACK) was 14 CSS pixels tall, a third of a thumb. They were stacked one on
another, with the screen's room for three times the list left empty below them.
A tap meant for MAP TOOLTIPS could change SOUND or FULL SCREEN.

While the pad is up, each row is now a fingertip tall, as the rim card's rows
are: at least 40 pixels, rounded up so that a row and the pixel between rows
step whole planks of the window (16 game pixels each). That makes 47 pixels on
a phone. At a plain 40, the planks' seams crossed every row at a different
height. A keyboard and mouse see no change.

- `before-after-360x740.png`: upright, `main` on the left and this branch on the right.
- `after-740x308.png`: the smallest phone held sideways. The four rows fill the
  menu exactly, with nothing to scroll.

A tap on the lower part of the MAP TOOLTIPS row (sideways, y=126 on a row from 84
to 131) turns it on, and a tap on its upper part turns it off again.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`
and `narrow-landscape` devices (pixel ratio 3, touch on). Every press was a CDP
touch: CONTINUE, then the gear. The save was the one a phone run banked after
mission 4. The before is `main` at 096b0edbe, opened in Oak's lab; the after
was opened on FOSSIL AVENUE. The upright shots are cut at half size, the
sideways one at 0.4.
