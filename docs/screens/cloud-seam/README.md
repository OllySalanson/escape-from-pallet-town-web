# A breath shows the banks still shut billowing, not as square blocks

**The fault.** Home with OAK'S PARCEL, the pit breathes in the lab's bank, and as it thinned off the square, the quay's bank beside it stood over the paving and the bridge as a **square block of cloud**, ruled straight along the tile line, with a square notch cut out of another. A second or so later, as the breath ended, it billowed out soft. Every bank is painted for the banks gone, and the banks still shut had been painted against the cloud of the bank going, where the edge between two banks is a ruled seam nobody sees while both stand. The thinning uncovered that seam; only the repaint at the breath's end gave them their billowing edge. It is every breath's, the first session's own (mission 3) included.

**The fix.** `HarbourCloudView.openTheSeams` paints the banks still shut against open ground as the breath starts - the very pictures the breath's end used to put up - and lays them under the thinning bank, which is drawn a hair higher while it goes. What the thinning uncovers is their own billowing edge, and nothing changes as the breath ends. On the first breath, their spill over the grey square (`spillOverTheGrey`) is laid with the grey, under the thinning cloud, instead of after.

## Pictures

1280x720, test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from the real save after Oak's mission-2 tour: jumped, lifted OAK'S PARCEL, out by MOOR GATE, home and off the rim behind Oak, shot as fast as the tool allows while the lab's bank goes. Before is `main` at c7b9a7c81.

- `before-after.png` - the same moment of the breath, the river of puffs still going up the avenue: left `main`, the quay's bank a ruled block; right this change, its billowing edge.
- `before-after-close.png` - the paving and the bridge from those frames at 1x.
- `after-first-breath-river.png`, `after-first-breath-grey.png` - the first breath (Joy's), from `tools/playtest/harbourCloud.mjs` at 1200x768 on this change, which passes every check: the square thinning, then grey with the banks still shut spilt over it.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<save after mission 2, PIDGEY caught>
node tools/playtest/harbourCloud.mjs <test-mode build url> <out dir> [--port=N]
```
