# THE CHEST's POKéMON tab: every level and count can be read

The cynic's menu teardown (28 Nov 2026), row 5. On THE CHEST's POKéMON tab, big Pokémon (Kangaskhan, Tentacruel, Gyarados, Onix) were drawn over their own "Lv30" and HP bar, so the level could not be read. In TO GIVE, each square's icon is drawn at twice its size, and it covered the count of the square before it.

Now a tile's level stands on a small plate in the tile's own colour, above the picture. Each count stands in its own square's corner, on a plate in the square's colour, above every icon.

| window | before | after |
|---|---|---|
| 1213x869 | ![](before-1213x869.png) | ![](after-1213x869.png) |
| 1280x800 | ![](before-1280x800.png) | ![](after-1280x800.png) |
| 1920x1080 | ![](before-1920x1080.png) | ![](after-1920x1080.png) |
| 800x600 | ![](before-800x600.png) | ![](after-800x600.png) |

Made with `tools/playtest/chestTiles.mjs <test-mode build url> <out> --window=WxH [--port=N] [--before]`, against test-mode builds of `main` (0c0205bc) and of this change. It reads the picture: at least half of every level label and count that is in view must be the colour of its own plate, and every count must stand inside its own square. On `main` it reports 9 covered labels at 1213x869, 1280x800 and 1920x1080, and 5 at 800x600. On this change it reports none.
