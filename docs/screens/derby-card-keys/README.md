# The PROMENADE DERBY's result card holds its keys line

The result card over a harbour game was always 296 game pixels wide, and its
keys line is one line, never wrapped. After THE BREAKWATER opens THE GRAND
DERBY, the line is `SPACE race THE GRAND DERBY · TAB who plays · ESC leave`,
longer than the card: SPACE hung over its left edge and "leave" was cut at
"leav". The card is now as wide as its keys line needs, never closer than 12
pixels to the screen's edge.

`before.png` and `after.png`: level 3's result at 1920x1080, cropped to the game
and shown at half size. Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`,
served with `vite preview`) by
`node tools/playtest/derbyLevels.mjs <url> <out> --window=1920x1080`
(`level-3-result.png`).
