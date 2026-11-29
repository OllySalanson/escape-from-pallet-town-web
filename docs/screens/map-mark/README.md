# THE MAP: the player is found at once, and its key is a keycap

This is row 12 of the cynic's menu teardown (28 Nov 2026), within THE MAP's own design. That design, the captain's (`docs/agents/raid-and-stash.md`), keeps colour only where the player has stood, fog everywhere else, and the compass as the one thing that says which way to go.

**Changed:**
- The player's mark is seven game pixels, up from five, with a ring beating out to sixteen.
- The Z key is a keycap on the map's title bar, as every other key is (row 9).
- The map no longer leaves a strip of the world showing beside it at 1213x869. That came from row 7's narrower menu box, already fixed.

**Not done:**
- The job's mark and the exits on the map: the compass is the raid's one pointer to where to go.
- The district's name under a cursor: the map has no cursor.

| before (whole vale, 1213x869) | after (whole vale) | after (close) |
|---|---|---|
| ![](before-raid-whole.png) | ![](after-raid-whole.png) | ![](after-raid-close.png) |

Made with `tools/playtest/mapScreen.mjs <test-mode build url> <out> [--port=N]`, which now also fails a player's mark under seven game pixels across.
