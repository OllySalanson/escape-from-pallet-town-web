# Words cut off mid-word

The cynic's menu teardown (28 Nov 2026), row 6. Three labels were cut off mid-word:

- **THE HARBOUR BOUTIQUE and YOUR WARDROBE.** The mirror's slot cards were set to one line and simply clipped, so they showed "THE CLASSIC LO" and "RED'S VEST AND". Now a slot's name wraps onto a second line.
- **THE RAID ARENA's jump-in card.** At 800x600, two Pokémon with their padlocks were 199 pixels wide in a TEAM tile 191 wide, so the "+22 AT BASE" right-aligned after them ran past the tile's edge. Now each Pokémon's room for its padlock is the padlock's own width, a team that still does not fit goes onto a second row, and the count breaks between its words rather than past the edge.
- **LOOK in a raid.** A townsperson's speech bubble was seated over a name the map was showing ("Daylight robbery." over MILLBROOK CENTER; "Pip! Wait for me!" over VILLAGE PUMP). Now the bubble slides aside to clear a name on the screen. If it could only clear the name by being lifted off its speaker, that line goes unsaid and the next caller has their turn.

| | before | after |
|---|---|---|
| the shop, 1280x800 | ![](boutique-before-1280x800.png) | ![](boutique-after-1280x800.png) |
| a try-on, 1280x800 | ![](tryon-before-1280x800.png) | ![](tryon-after-1280x800.png) |
| the rim, 800x600, 22 at base | ![](rim-before-800x600.png) | ![](rim-after-800x600.png) |
| LOOK on Mill Square, 1213x869 | ![](look-before-1213x869.png) | ![](look-after-1213x869.png) |

How they were made, against test-mode builds of `main` (0c0205bc, with `--before`) and of this change:

- `tools/playtest/boutique.mjs <url> <out> --window=WxH [--port=N]` fails a word cut off in the shop, a try-on or the wardrobe. It uses `tools/playtest/clippedWords.mjs`, which names any text that a box clipping its overflow cuts part-way across.
- `tools/playtest/rimCard.mjs <url> <out> --window=WxH --home=22 [--port=N]` fails a word cut off on the jump-in card.
- `tools/playtest/lookBubble.mjs <build dir> <out> [--port=N] [--shots]` lands on Mill Square. From nine tiles it holds L and has every townsperson in reach say every line, and it fails a bubble over a caption. On `main` it reported six covered names, and on this change none.

All three pass at 800x600, 1213x869, 1280x800 and 1920x1080 (`lookBubble.mjs` was run at 1213x869).
