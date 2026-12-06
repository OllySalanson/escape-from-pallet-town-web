# The DAY-CARE's and THE TRADER's sort bar, edge to edge

The bar that sorts and finds over WHO STAYS? and WHO GOES?, and the MORE strip
under a long list, are rows of a grid of tiles. A grid row spans only the tile
columns, and those stand centred, so at 1280x720 the bar's rule and the strip
stopped a part-tile short of each side. There the window's own plank seam ran
on at another height, so the line stepped at both ends. The list now reaches
the window's frame, both are as wide as the list, and the bar's buttons still
start where the first tile does.

- `before-edges.png`, `after-edges.png`: the bar's left and right ends at 1280x720, three times up.
- `after-day-care-1280x720.png`, `after-trader-1280x720.png`, `after-trader-800x600.png`: whole screens.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=1280x720 --only=day-care,trades --veteran --fit`
(also at 800x600 and 1920x1080, 0 things outside their screen) against a `VITE_EPTW_TEST_MODE=pixels` build.
