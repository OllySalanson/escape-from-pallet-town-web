# A Pokémon card's level is whole or not drawn

THE CHEST's card heads itself with the partner's rosette, the name and the
level, and the strip clips at its edge. At 360x740 a level-100 BUTTERFREE's
"Lv 100" was cut through its last digit and read "Lv 10". At 412x915 it ran
over the strip's edge by 4 pixels.

The strip already keeps its type badges whole: what does not fit wraps to a
second line that the strip clips. The name and level now do the same
(`.team-card .px-heading > span:first-child`), so a level that does not fit is
left out whole. The tile under the cursor and the help line still say it
("Butterfree, level 100"). Where it fits, it is drawn as before: 375x667, on
its side, and YOUR TEAM's wider card at every size.

| Before, 360x740 ("Lv 10") | After, 360x740 | After, 375x667 (fits, unchanged) |
| --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![After, 375x667](after-375x667.png) |

Made with `tools/playtest/phone.mjs` (`--device=narrow` and `--device=small`)
on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`), from a save whose
partner is a level-100 BUTTERFREE, opening THE CHEST's POKéMON tab
(`openChestPokemon(true)`).
