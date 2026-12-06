# The vale overview's foot is keycaps

The keys along the foot of the Raid Arena's brass telescopes (the vale
overview) were typed out: `[ARROWS/WASD] MOVE  [Z] ZOOM  [SPACE] JUMP HERE  [ESC] BACK`.
Every other keys line in the game draws each key as a keycap. They are now
keycaps in the words' own colour on the dark brass plate, and JUMP HERE's cap
dims with its words while the cursor is off a way in.

| | |
|---|---|
| `before.png`, `after.png` | The glass at 1200x768, the cursor on MILL SQUARE |
| `foot-before-after.png` | The foot: before; after, cursor off a way in (JUMP HERE dimmed); after, on one |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/arenaTelescope.mjs <url> <out> --new`
(`keys-along-the-foot.png`, `cursor-off-a-way-in.png`,
`west-telescope-by-mouse.png`), with the driver fix of #1262.
