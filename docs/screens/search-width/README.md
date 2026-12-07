# A search list keeps one width

MEOWTH'S HOARD's list was sized to its words of the moment. Taking PIKA CUSHION with 2 struck its row through as "PIKA CUSHION - TAKEN", which is longer than "2 PIKA CUSHION", so the whole list jumped about 35 pixels wider to the left, title, rows and keys with it. It did the same each time a thing came to light with a name longer than "SEARCHING...".

Now every row tells the list each way it will read before the list goes (`SearchRow.room`): all of it found, struck through as TAKEN, and the longest SEARCHING. The list is as wide as the widest of those from the frame it opens. The ground pile's rows do the same.

| | Before | After |
|---|---|---|
| All found | ![](before-1-all-found.png) | ![](after-1-all-found.png) |
| PIKA CUSHION taken | ![](before-2-one-taken.png) | ![](after-2-one-taken.png) |

Made with `tools/playtest/ai-player/act` at 800x600 from a test-mode pixels build: mission 2's raid, MEOWTH beaten, the hoard opened with SPACE, then 2. Before is `main` at `7ce2ab046`, found by the cheat-sheet pass on 7 Dec 2026; after is this change.
