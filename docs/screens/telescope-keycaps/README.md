# THE COIN TELESCOPE's keys line is keycaps

The bar under THE COIN TELESCOPE's glass typed its keys out as
`[ARROWS] MOVE  [Z] ZOOM  [ESC] BACK`, square brackets and all, where every
other keys line in the game draws each key as a keycap. It now draws keycaps,
as the harbour games' cards do: ink caps on the bar's paper.

Doing so found a fault in `ui/keyedLine.ts`. When the words beside a cap have
no outline, the cap is clamped to the line's own height, but its letters were
still dropped a pixel, so they stood a pixel below the words. The letters are
now centred in the cap. Outlined lines, such as the one over POKéMON JUMP, are
unchanged.

| | |
|---|---|
| `before.png`, `after.png` | The glass at 1200x768, holding a Kingler |
| `bar-before-after.png` | The bar's left half, at 2x: before above, after below |

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served with
`vite preview`) by `node tools/playtest/seaTelescope.mjs <url> <out>`
(`7-seen-near.png`), with the driver fix of #1260.
