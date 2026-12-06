# The Pokédex casing's corners

The red casing round the Pokédex grid draws a lit line along its top and a dark
one along its foot, as every window does. The glass stands one pixel in from the
casing's edge, so both lines ran under it and showed only where they crossed the
side rails: a lit pixel at the top of each rail, and at the foot a dark pixel
with a red one under it. Four notches, one in each corner. The casing round the
glass now draws neither.

- `before-corners.png`, `after-corners.png`: top-left, top-right, bottom-left and
  bottom-right corners of the grid at 1280x720, eight times up.
- `after-1280x720.png`: the whole screen.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=1280x720 --only=pokedex --veteran`
against a `VITE_EPTW_TEST_MODE=pixels` build; the corners are 40-pixel crops of it.
