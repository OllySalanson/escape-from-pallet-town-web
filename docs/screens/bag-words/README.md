# The raid's PACK says what a thing is for in the game's own voice

What the help line under a raid's PACK says of a thing pointed at (`BagScene.ts`):

| Pointed at | Before | After |
|---|---|---|
| a chart piece | Carry it home to MARLOW AT THE GREAT LIBRARY. It is lost with the pack if you do not. | Carry it home to MARLOW AT THE GREAT LIBRARY, or it's lost with the pack. |
| gear (LEFTOVERS) | Gear is given on the PARTY screen, where the Pokémon that would carry it is. | Give it to a Pokémon on the PARTY screen. |
| a wearable | Carry it home and it is in YOUR WARDROBE, upstairs in THE BOLTHOLE. | Carry it home and it's in YOUR WARDROBE, upstairs in THE BOLTHOLE. |
| the POKé FLUTE | Play the Poké Flute. It is never used up. | Play the Poké Flute. It's never used up. |
| TIDY | Pack the bag again from scratch, turning pieces on their side where that is what makes the mix fit. It replaces how you have laid it out. | Pack the bag again from scratch, turning pieces on their side to make them fit. It undoes your own layout. |

Its two refusals now read "There's nowhere to ride it." and "There's nothing to keep away here.", and twelve wearables' descriptions say "bring it home and it's in YOUR WARDROBE."

The help line has room for two lines. Before, the chart piece's line ran past them and stopped at "X drops one Torn". Now it fits whole.

| | Before | After |
|---|---|---|
| Chart piece | ![](chart-piece-1-before.png) | ![](chart-piece-1-after.png) |
| Gear | ![](leftovers-before.png) | ![](leftovers-after.png) |

These were taken by a scratch copy of `tools/playtest/bicycle.mjs` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). It deployed to MILLBROOK, added an ARTICUNO CREST, a TORN CHART (MOOR), LEFTOVERS and the POKé FLUTE to the raid's bag, opened the PACK and pointed at each.
