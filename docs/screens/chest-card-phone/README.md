# THE CHEST's Pokémon card on a phone

On a phone held upright, THE CHEST's POKéMON tab puts the chosen Pokémon's card
in a narrow column beside the grid. The card set its figures two to a row, and
at 360x740 and 412x915 the column is too narrow for two: ATTACK ran into its
12, DEFENSE into its 15, and NEXT LV into its 0/105.

Now, where the card is under eight of its own letters wide (`@container
chest-card (width < 8em)` in `src/style.css`), each figure has a row of its
own. Measured: the card is 6.9em wide at 360x740, 7.2em at 412x915 and 8em at
375x667. At 375x667 two a row still fit, and a row each would push the card's
buttons off a screen that short, so it is drawn as before. A wider window is
untouched.

| | Before | After |
| --- | --- | --- |
| 360x740 | ![Before](before-360x740.png) | ![After](after-360x740.png) |
| 412x915 | ![Before](before-412x915.png) | ![After](after-412x915.png) |

Made with `tools/playtest/menusAudit.mjs <build> <dir> --phone=narrow --fit
--only=chest-pokemon` (and `--phone=portrait`) on `VITE_EPTW_TEST_MODE=pixels`
builds (`--base=/`): the before against `main`, the after against this change.
The same run at `--phone=small`, `--phone=landscape`, `--window=800x600` and
`--window=1280x800` reports nothing outside its screen.
