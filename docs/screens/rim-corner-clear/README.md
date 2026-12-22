# The rim's card stands clear of SETTINGS and HELP at every window

In a window with no margin beside the game, SETTINGS and HELP stand over the
game's own top-right corner, and the Raid Arena rim's card, docked down the
right with no title bar, starts under them (`docs/screens/rim-under-corner/`).
That was counted in the menus' own pixel: `--u` times the game pixels the
buttons take. The menu layer has a pixel of its own, though, and at 1200x768
and 1024x768 today it is 2 CSS pixels to the game's 3 - so the card's screen
began 18 pixels down, and its line of ink ran straight through both buttons,
which reach 27 (the first session's look, 9 Dec 2026).

Now the scaler writes the buttons' foot on the menu layer, a game pixel clear
and in the layer's own CSS pixels (`cornerInsetTop` in `display/cornerReserve.ts`,
`--corner-inset-top`, written by `stageScaler.ts` once the frame has placed
them), and the card stands under that. At 1280x720, where the buttons have a
margin of their own, nothing moves.

- `before-after-1200x768.png`, `before-after-1024x768.png`: the corner, before on the left, at twice size.
- `after-1200x768-whole.png`: the whole screen.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --only=hall-rim --veteran --fit --window=<size>`
at 1200x768, 1024x768 and 1280x720 on pixels builds (`VITE_EPTW_TEST_MODE=pixels vite build --base=/`)
of `main` and of this branch (0 things outside their screen at each); the ink
line's rows were read off the pictures: 18-19 before, 30-31 after, under
buttons that end at row 27.
