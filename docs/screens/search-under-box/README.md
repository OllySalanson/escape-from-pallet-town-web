# A search under a line of dialogue

In mission 1, BLUE comes round the corner while the VILLAGE PUMP is still being searched. On a
390x844 iPhone his line's box was drawn over the search panel, but the panel's right edge still
showed past it: `K] ALL` and `VE`, one box sticking out from behind another. The raid's clock and
compass already stand aside for a box drawn over them. Now the search panel does the same: while a
box covers any of it, the panel is not drawn. Once the line is read it is back in its own seat at
once, without sliding in again (`isUnderABox` in `src/game/ui/SearchPanel.ts`, and
`WorldScene.boxesOverTheCorners()`, which the HUD and the search now share).

| | Before | After |
|---|---|---|
| The search open | ![](before/1-search-open.png) | ![](after/1-search-open.png) |
| BLUE's line said over it | ![](before/2-a-line-said.png) | ![](after/2-a-line-said.png) |
| The line read | ![](before/3-line-read.png) | ![](after/3-line-read.png) |

Made with `tools/playtest/searchUnderBox.mjs <test-mode build url> <dir> --device=iphone` against a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change (after). Each picture is the
bottom of the stage at half size. Before, the driver fails on "no part of the search is drawn beside
the box"; after, it passes all three checks.
