# The strange stones (2 Dec 2026)

Finding 5 of the Greystone Vale screen hunt of 2 Dec 2026. All eight of the vale's
strange stones were drawn as one flat black triangle: The Cairn, The Little
Stones (three), The Waystones (two), Bridge End and The Shrine Glade.

| Before | After |
|---|---|
| ![](before-cairn.png) | ![](after-cairn.png) |
| ![](before-lost-fold.png) | ![](after-lost-fold.png) |

A map file's `strange-stone` planted `ancientStone`, Birth Island's triangle cut
from FireRed. That is a glowing puzzle block in its own game, and on the vale's
grass it read as a hole in the picture. FireRed has no standing stone, so one is
painted here: a tall stone with a cup-and-ring mark cut into its face, and a
shorter stone leaning on it, with lichen on both.

![](the-stones-at-eight-times.png)

`scripts/draw-standing-stones.mts` paints it a pixel at a time in FireRed's
conventions: one grey ramp, an ordered dither, a hard one-pixel outline, and light
from the top left. It writes `public/assets/standing-stones.png`, which
`src/game/world/tileset/standingStoneSheet.ts` reads as a prop. The prop keeps the
triangle's footprint, two tiles by two with the bottom row solid, so no map
changes. Its top row is the stones' heads, drawn over a player who passes behind
them.

## How these were made

`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages subpath, and
driven in the WSL Chromium with `tools/playtest/deploy.mjs` from a save eight raids
in (`--raids=8 --level=30`), stepped frame by frame. The player stands at the
middle of the hunt's screens `s00_06` (The Cairn, 162,8) and `s04_04` (The Lost
Fold, 112,72). The rock seams in the Cairn picture are a separate fix.
