# The head mark gives way to the keeper at a cloud's edge

**The fault.** Home with OAK'S PARCEL, Oak's tour ends with the player stopped on the tile under BROCK, who waits at the quay's cloud with his crate in a thought bubble. The player's teal head mark is drawn over every figure, and there it sat on Brock's face all the while he asked for his crate. The mark already gives way to anybody standing in the tile above the player - a room's keeper, a regular, the partner, somebody in the garden - because that is where a player stands to talk to someone; the keeper waiting at a cloud's edge and whoever a beat walks (Oak, Joy with her bag, the POLICEMAN) were left off that list.

**The fix.** `BaseScene.settleHeadMark` asks for them too: the shore keeper while drawn on the tile above, and a walker standing there, not stepping past it and not gone through their door. The player is drawn in front of them on that tile, so nothing is lost.

## Pictures

1280x720, test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from the real save after Oak's mission-2 tour: jumped, lifted OAK'S PARCEL, out by MOOR GATE, and followed Oak's tour home to where it stops, under Brock.

- `before-after-close.png` - the tile above the player, three times over. Left: `main`, the teal mark over Brock's face; right: this change, Brock's face.
- `before-after.png` - the same two frames whole.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<save after mission 2>
```
