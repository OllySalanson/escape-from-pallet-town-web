# The Day-Care Man's own little ones live in his pen

Mission 10 brings the Day-Care Man's FEED SACK home, and he says "My feed! The little ones will eat tonight." and "One of them dug this up. Have it!" Then the cloud lifted off his pen and it was empty. It only ever held a Pokémon the player had left with him, so his words were about nobody. Now his own DIGLETT (the one that dug up the QUICK CLAW) and ODDISH potter about in it from the moment it wakes. They share it with any Pokémon the player leaves, and no two ever stand on one tile.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

| as the pen wakes, on Oak's walk | with the player's Pidgey left there too |
|---|---|
| ![](as-it-wakes.png) | ![](with-one-left.png) |

How each was made, all on `VITE_EPTW_TEST_MODE=pixels` builds, of `main` (before) and of this branch (the rest):

- **before, after:** a scratch driver that seeds a save with ten missions home and starts the yard at tile (47,37).
- **as the pen wakes:** `08-said-7.png` from `node tools/playtest/oaksTour.mjs <url> <dir> --mission=10`.
- **with one left:** `pen.png` from `node tools/playtest/dayCare.mjs <url> <dir>`.

All four were taken at night by the harbour's clock. An ODDISH was picked over a SPEAROW because at night the player's PIDGEY and a SPEAROW were two brown birds that could not be told apart.
