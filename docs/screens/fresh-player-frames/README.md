# Fixes from the fresh-player playtest: frames, chips and the result stage

The "before" pictures named `before-NN-*` are the playtest's own, taken on `main` as a new player met them on 2 Dec 2026, numbered as its findings are. The "after" pictures were taken on this branch against a `VITE_EPTW_TEST_MODE=pixels` build served as static files, in Playwright's Chromium at 1280x800, by scratch scripts that start a new game and walk it to the screen.

## 8 - The game is drawn whole under every screen

- `before-08-favours-hole.png` - a rectangle of the harbour was missing under FAVOURS, showing the page's floor through the picture.
- `after-08-favours-whole.png`, `after-08-pokedex-whole.png` - FAVOURS and THE POKéDEX over the harbour, with the game drawn whole under both. Chromium was culling the game canvas under the menu layer's opaque composited parts (the cursor row, a scrolling pane) in the wrong place; the menu layer is now a hair short of opaque (`opacity: 0.999`), which puts it on a render surface of its own and stops the culling. Every pixel under it was read back to check.

## 13 - The team chip stands its party whole inside the bar

- `before-13-team-chip.png` - the party's icons ran out of the foot of TEAM's chip.
- `after-13-team-chip.png` - the icons raised by six pixels and the health bar two above the chip's foot, so both sit inside it.

## 14 - The JUMP IN help line says one thing

- `before-14-rim-help.png` - with the partner hurt, the help line under JUMP IN ran four lines and out of the card.
- `after-14-rim-help.png` - the same hurt partner on this branch: the most pressing thing and the warning that there is no way back, inside the card.

## 16 - The line-up stands on a band of its own

- `before-16-lineup-on-the-world.png` - the playtest's picture: PIDGEY stood on a hut's roof and a hiker stood among the team.
- `before-16-lineup-on-the-world-same-raid.png` and `after-16-lineup-on-its-band.png` - one escape from Millbrook's square, before and after: the team, the pack and the chest now stand on a darker band across the place, stepped at its edges, with the place still showing above and below it.

## 25 - The on-air beam is light, not a dotted line

- `before-25-beam-dotted.png` - settled, the beam was three dithered pixels in sixteen, which read as a broken dotted line.
- `after-25-beam-lift.png` - the moment of a lift: one dense column of light.
- `after-25-beam-settled.png` - settled, the same column shown at five sixteenths, a soft and unbroken light that still shows on pale paving.
- `after-25-no-beam-on-result.png` - the result stage's picture of the place leaves the beam out, since the raid it watched is over.

## 26 - A lost thing is dulled, not drained to grey

- `before-26-lost-icons-grey.png` - every lost thing was the same grey bottle.
- `after-26-lost-icons-dulled.png` - POTION, ANTIDOTE and SUPER POTION: the top row as they were (grey), the bottom row as they are now (dulled to 45% colour), so they are still three things.

## 27 - A townsperson's call is never seated under an open panel

- `before-27-call-under-panel.png` - a call's bubble sat under the open search panel.
- No after picture: a call landing beside an open panel cannot be made to happen on demand. `rareSecrets.test.ts` seats a call with a panel open over where it would go and asks that it is placed clear of it, and it fails without the fix.

## 31 - The pack's partner stands over its name

- `before-31-partner-name.png` - CHARMANDER ran into the card's frame beside its picture.
- `after-31-partner-name.png` - down the side, the partner stands over its name.

## Not changed

- **30** (the full report's Sitrus tile sits low with its "×1" clipped) is a picture taken mid-animation: each tile rises into place a moment after the one before (`result-pop`), and halfway it is fully shown two units low. Every tile settles level and whole.
- **36** (the Pokémon Center floats in black) is FireRed's own look: a room smaller than the screen stands in the camera's black (`docs/agents/harbour.md`). The only whole-pixel way to fill the screen is a 2x zoom in rooms, which would draw the base's rooms at a different size from everything outdoors. It is left for Olly as a taste call.
