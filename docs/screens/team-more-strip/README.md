# YOUR TEAM's MORE strip, edge to edge

At 1280x720, with more Pokémon in the chest than one row shows, the MORE strip under
IN THE CHEST stopped short of each side of its window. It is a grid item, so it
spanned only the centred tile columns, and the list was set in by the window's padding.
Past each end of the strip the window's own plank seam ran on two pixels below the
strip's rule, so the line stepped at both ends.

The list now reaches the window's frame and the strip is as wide as the list.

- `before-1280x720.png`, `before-left-edge.png` (the left end, three times up): the step.
- `after-1280x720.png`, `after-left-edge.png`: one rule, edge to edge.
- `after-800x600.png`: the short window's arrangement, unchanged apart from the strip.

Made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`):
the before with `node tools/playtest/popupShots.mjs <build url> <out> --window=1280x720 --only=your-team`,
the after with the same save opened by P.
