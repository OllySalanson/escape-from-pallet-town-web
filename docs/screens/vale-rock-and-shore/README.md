# Rock, shore and the shrine (2 Dec 2026)

Findings 2, 6, 7 and 8 of the Greystone Vale screen hunt of 2 Dec 2026, fixed at
their cause. "Before" is the hunt's own shot from `main`; "after" is this branch,
from the same place in the game.

## A range of rock is a heap of whole mounds

| Before | After |
|---|---|
| ![](before-peaks-canyon.png) | ![](after-peaks-canyon.png) |
| ![](before-the-cut.png) | ![](after-the-cut.png) |
| ![](before-lost-garden.png) | ![](after-lost-garden.png) |
| ![](before-ember-apron.png) | ![](after-ember-apron.png) |

The vale's cliff art is one FireRed rock mound, and it has no inside corner. The
old rule took each tile's cell from its distance to the edge of the whole range.
Wherever a range widened or turned, that laid the plateau's flat top straight
across the face of the rock beside it. There were 994 such seams over 64 screens.

Now `moundHeap()` in `src/game/world/tiles.ts` cuts a range into the largest
rectangles it holds: whole mounds first, and one-tile scraps last, each kept as
small as it can be. It draws each rectangle as a mound of its own, the one whose
foot is further south in front, with rock under any tile that has rock behind it.
Every join is now one rock's rim in front of another's. The map programs lay rock
as `p.rock(x, y, w, h)` rectangles anyway, and this finds them again.

On Ember Isle, a ragged blot of rock half in the sea was also redrawn as one whole
mound on the shore. The Volcanologist who stood where it now is steps beside it.

The check: `tiles.test.ts` fails any two touching rock tiles that neither join
whole, as they would inside one mound, nor show one rock's rim in front of the
other. It asks this of the whole vale, and the vale passes.

## No squares of lawn on ice, sand or sea

| Before | After |
|---|---|
| ![](before-frozen-lagoon.png) | ![](after-frozen-lagoon.png) |

A mound's rounded corners are see-through, and the cliff always stood on grass, so
Frostreef's cliffs had green squares out on the ice. The cliff now stands on
whatever ground is round it (`floorAround`), sea included. Where sand and sea tie,
the sand wins, so a rock on the beach shows no notch of sea at its shoulder.

## Grass meets the beach as the sand road does

| Before | After |
|---|---|
| ![](before-cockle-beds.png) | ![](after-cockle-beds.png) |

The beach had no edge art against grass, and THE COCKLE BEDS met the meadow in a
line ruled thirty tiles straight. FireRed's beach and its sand are one yellow, so
the beach now takes the sand road's own grass fringe wherever it meets turf away
from the surf (`beachAgainstTurf` in `playerMapTileset.ts`). The tide line in
`orchardTerraces.ts` also wanders now. Mapcraft's new hard check `aShoreThatWanders`
fails turf meeting the beach in a straight line longer than twelve tiles.

## The shrine stands on the grass

| Before | After |
|---|---|
| ![](before-shrine-glade.png) | ![](after-shrine-glade.png) |

The worn ground ran under the whole shrine row and into the road to the caves, so
the offerings stood in a row on what read as a path. The shrine and its ring now
stand back on the grass. The worn ground is a forecourt in front of them, where the
keeper stands and the spur comes in. (The black triangle is the strange stone: these pictures were
taken before #1131 painted it as standing stones.)

## How these were made

`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under the Pages subpath, and
driven in the WSL Chromium with `tools/playtest/deploy.mjs` from a save eight raids
in (`--raids=8 --level=30`), stepped frame by frame. The player is stood at the
middle of each of the hunt's screens: `s06_06` Peaks canyon (162,104), `s18_04`
The Cut (112,296), `s05_13` the Lost Garden (337,88), `s21_01` the Apron (37,344),
`s22_13` the Frozen Lagoon (337,360), `s15_08` the Cockle Beds (212,248) and
`s09_09` the Shrine Glade (237,152).
