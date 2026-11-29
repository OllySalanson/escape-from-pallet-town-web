# YOUR TEAM's chest list shows whole rows

The cynic's menu teardown (28 Nov 2026), row 4. The IN THE CHEST list was a fixed 62 game pixels tall, against tiles 58 tall and a MORE strip 13 tall. At 1280x800 the strip ran through every tile in its one row, and the level line under each name was cut in half. The Find box took a row of its own.

Now Find stands in the heading's row, and the list is a whole number of rows of tiles (`src/game/ui/chestList.ts`, worked out each time the screen is measured). The MORE strip gets its own band under the last whole row, and the list's foot keeps that band while there is more below, so scrolling to the end rests on a row too. Under the stage, the list takes up to two rows, which is what 1280x800 gets. At 1920x1080 it shows everybody. Beside the team in a small window (800x600) it shows the one whole row its column holds.

| window | before | after |
|---|---|---|
| 1280x800 | ![](before-1280x800.png) | ![](after-1280x800.png) |
| 1213x869 | ![](before-1213x869.png) | ![](after-1213x869.png) |
| 1920x1080 | ![](before-1920x1080.png) | ![](after-1920x1080.png) |
| 800x600 | ![](before-800x600.png) | ![](after-800x600.png) |

Made with `tools/playtest/teamShots.mjs <test-mode build url> <out> --window=WxH [--port=N]`, against test-mode builds of `main` (69c59344, with `--before`) and of this change. It fails any tile that the strip or the list's foot cuts.
