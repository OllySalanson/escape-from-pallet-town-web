# THE HARBOUR's cloud, the film's way: no more squares

The captain, 1 Dec 2026, of the cloud over a new player's harbour: "I don't like how squared off the smokes are. They're huge squares of smoke. We can make that look way cooler, right?" The target was the first SEA OF CLOUD film he liked on the first-hour board: soft, billowing, dithered edges, with things still poking through. `src/game/base/harbourCloudPaint.ts` paints it, and `docs/agents/harbour.md` has the note.

On `main` the cloud covers the tiles it lies on and spills a little way out past them, by a bumpy 0 to 12 pixels, so wherever the spill is short you see the grid line it lies on: a quarter to a third of the open ground beside that line is left bare. A bank is a few rectangles of tiles, so the cloud reads as boxes. Now the line is buried in whole cloud, and the edge wanders out past it over open ground in long, slow waves, between 6 pixels and a step and a half (further over the wood, where nobody walks). As it goes it thins to its thickest lumps, then wisps, then a dithered rim, with the cloud's own shade in its gaps. The spill is still drawn under every figure and caption, so it laps round the feet of anybody at its edge and hides nobody.

| | |
|---|---|
| `before-02-the-avenue-foot.png`, `after-02-the-avenue-foot.png` | A new game at the foot of FOSSIL AVENUE, with Joy waiting at the edge. On `main` the banks either side end on ruled vertical lines; now they billow out over the grass. |
| `before-06-the-grey-square.png`, `after-06-the-grey-square.png` | The first breath has gone, and the square stands grey in the shape the cloud lay in, which is now soft too. |
| `before-10-the-angler-at-the-shore.png`, `after-10-the-angler-at-the-shore.png` | One bank lifted, the ANGLER at the square's edge. On `main` the square ends on a straight wall of cloud; now it laps round him. |
| `before-12-the-cove.png`, `after-12-the-cove.png` | Two lifted, at THE COVE: the next bank's edge is ruler-straight on `main` and billows here. |
| `strip.png` | Those four moments at half size, `main` above and this branch below. |
| `breath-strip.png` | This branch's first breath at half size: the river, the cloud going, the grey square, and the flash. |

## How they were made

`node tools/playtest/harbourCloud.mjs <build url>?testmode=pixels <dir> --port=<cdp>`, on test-mode builds made with `VITE_EPTW_TEST_MODE=pixels` of `main` at `3b4437bc` and of this branch, each on a cleared origin. Every check passes on both. `npx vite-node tools/base/renderBase.mts -- out.png 1 --cloud=N` draws the whole harbour under the cloud with N banks lifted, which is how the edge was tuned.
