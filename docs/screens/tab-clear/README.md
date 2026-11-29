# The game keeps clear of the FEEDBACK tab, and a menu stands in the game's own box

The cynic's menu teardown (28 Nov 2026), row 7. At 800x600 and Olly's 1213x869, the game's canvas was centred in the whole window and ran under the FEEDBACK tab's 32-pixel strip. The tab then stood over the game's edge, and every menu, which keeps clear of the tab, used a box narrower than the game.

| window | game | menus | tab |
|---|---|---|---|
| 800x600, before | 0-800 | 8-760 | 770-800, over the game |
| 800x600, after | 0-768 | 0-768 | 770-800 |
| 1213x869, before | 6-1206 | 8-1172 | 1183-1213, over the game's edge |
| 1213x869, after | 2-1178 | 2-1178 | 1183-1213 |

1280x800 and 1920x1080 already had room and are unchanged.

`placeCanvas` (`src/game/display/menuStage.ts`) now lays the canvas out in the window less the strip whenever that holds the same zoom: a few game pixels narrower, centred in what is left. The canvas (`applyStage`) and the menus (`canvasMenu`) both stand on it. A window that would lose a zoom step keeps the game centred under the tab, as before.

| | before | after |
|---|---|---|
| 1213x869, FAVOURS | ![](before-1213x869-favours.png) | ![](after-1213x869-favours.png) |
| 1213x869, YOUR TEAM | ![](before-1213x869-team.png) | ![](after-1213x869-team.png) |
| 800x600, FAVOURS | ![](before-800x600-favours.png) | ![](after-800x600-favours.png) |
| 800x600, YOUR TEAM | ![](before-800x600-team.png) | ![](after-800x600-team.png) |

Made with `tools/playtest/tabClear.mjs <test-mode build url> <out> [--port=N] [--before]`, which fails where the tab overlaps the canvas or a screen's edges are not the canvas's. It was run against test-mode builds of `main` (with `--before`) and of this change, at 800x600, 1213x869, 1280x800 and 1920x1080.
