# The vale's woods, with a tree missing here and there (2 Dec 2026)

Finding 10 of the Greystone Vale screen hunt of 2 Dec 2026: "Half the vale is one
pine." 186 of 384 outdoor screens were only trees or only sea, and a screen of
wood was one conifer tiled edge to edge:

![](hunt-fill-screens.png)

FireRed's own woods are not like that. Here and there a tree is gone, the trees
round the gap show their open sides, and a bush or a bed of flowers grows in it.
The vale's woods now do the same (`woodGlades` in `src/game/world/tileset/lattice.ts`):

- The wood is cut into blocks of 6 by 4 trees (12 by 8 tiles, half a screen each
  way), and one tree is missing in each block.
- The missing tree is chosen by a hash, so it is the same on every visit. Each gap
  has two rings of trees round it, or one where the wood is too thin for two, and
  no other gap beside it. A gap never looks like a nook off a path.
- Its open row grows a bush, flowers, both, or nothing (six plantings). The tree
  below hangs its tip into the gap's bottom row.
- The wood is as solid as it was. Collision is unchanged, so no route, sightline
  or structure rule moves.

## Before and after, from the same tiles

| Before | After |
|---|---|
| ![](before-1.png) | ![](after-1.png) |
| ![](before-2.png) | ![](after-2.png) |
| ![](before-3.png) | ![](after-3.png) |
| ![](before-4.png) | ![](after-4.png) |

## The checks

- `src/game/world/woodGlades.test.ts` draws the whole vale. It fails any
  screen of it that is all wood with no gap, and any wood tile that is not solid.
  With the glades switched off it fails on the screens the hunt found (`0,0`,
  `25,0`, `50,0` and on).
- `src/game/world/tileset/lattice.test.ts` holds the rule itself:
  - every 25 by 16 window of a wood has a gap;
  - a gap is closed in and two trees deep beside a lane;
  - gaps are never neighbours;
  - the plantings vary;
  - the trees round a gap show their open sides.

## How these were made

Each picture is from a `VITE_EPTW_TEST_MODE=pixels npx vite build`, served
under the Pages subpath and driven in the WSL Chromium with
`tools/playtest/deploy.mjs` from a save eight raids in (`--raids=8 --level=30`).
"Before" is a build without this change, "after" one with it. The player was stood
on the path tile with the most wood round it in four parts of the vale:

| Picture | Place | Tile |
|---|---|---|
| 1 | The Sheep Track | (60,82) |
| 2 | The Lost Fold | (116,76) |
| 3 | The Mushroom Ring | (196,132) |
| 4 | The Piano | (270,198) |

The hunt's contact sheet is its own.
