# THE CHEST's card with three-digit figures

On a 375x667 phone THE CHEST's card is 8em wide, where its numbers stand two
a row so that its buttons still fit under them. That holds two digits a
number and no more. A level-100 MEWTWO's card read "ATTACK225 DEFENSE185",
with "SP. ATK" broken over two lines.

A Pokémon with any figure of 100 or more now gets a row a figure in a card
under 11em (`pokemonFiguresRunLong`, `.chest-card-body.has-long-figures`).
At 375x667 that leaves no room for the card's buttons, so they go
(`fitChestCard`). Each is still a key on the keys line and on the pad, and the
card is there for its numbers. A Pokémon with two-digit figures keeps two a
row and its buttons, as before. On a phone on its side (915x360) the card is
12em and two a row fit three digits. Windows of 800x600 and up are unchanged.

| Before, 375x667 | After, 375x667 | After, a level-5 EEVEE (unchanged) | After, on its side |
| --- | --- | --- | --- |
| ![Before](before-375x667.png) | ![After](after-375x667.png) | ![Level 5](after-375x667-level-5.png) | ![On its side](after-915x360.png) |

Made with `tools/playtest/phone.mjs` (`--device=small` and
`--device=landscape`) on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`),
from a save whose partner is a level-100 MEWTWO beside a level-5 EEVEE and a
level-100 CHANSEY, opening THE CHEST's POKéMON tab (`openChestPokemon(true)`)
and moving the cursor right once for EEVEE.
