# Oak's wireless over a search: the list stands aside

With MEOWTH'S HOARD's list open, pressing O brought Oak's wireless up over the bottom of the raid, and the list kept being drawn under it. Its rows and keys stuck out on both sides of the set ("1 BOLTHOLE KEY" above it, "TAKEN", "LL" and "VE" to its right).

The search list already stands aside for anything drawn over its corner: the dialogue box, a trainer's question and THE MAP (`WorldScene.boxesOverTheCorners`). The wireless was missing from that list. Now it is there too, through `OakWireless.bounds()`. The list goes while the set is up and comes back as it was when the set goes down, with whatever was taken still marked TAKEN. The keys were the wireless's all along, so nothing could be taken from the list while it was hidden.

| Before: the wireless up | After: the wireless up | After: the wireless down |
|---|---|---|
| ![before](before-wireless-up.png) | ![after](after-wireless-up.png) | ![back](after-wireless-down.png) |

Made with `tools/playtest/ai-player/act` at 800x600 from a test-mode pixels build: mission 2's raid, MEOWTH beaten, the hoard searched, PIKA CUSHION taken with 2, then O, then O again. Before is `main` at `7ce2ab046`, found by the cheat-sheet pass on 7 Dec 2026; after is this change.
