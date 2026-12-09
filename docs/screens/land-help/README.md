# The jump-in card's LAND line is the place, and nothing of the keys

On the jump-in card, the line under the buttons says what is highlighted. With LAND highlighted it said where the landing is, then "The arrows go between the lights on the map, or click one." That sentence sat straight under the keys line, whose first words are ARROWS LAND, so the card said the same thing twice, the second time as an instruction. A click on a light still chooses it, as a mouse finds by trying. Now the line is only the place (`rimRows` in `src/game/scenes/HubScene.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the card as `tools/playtest/rimCard.mjs --before` opens it, on a save that has raided a while, at 1280x800, on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
