# A find walked over never stops the walk

A first raid's first ten steps had three boxes in them, one for each Potion,
coil or bundle of money walked over, and each one was a press before the next
step. While a hunter was coming, each box was time it had.

Now an ordinary find goes into the pack with its chime and gold flash. Its icon
pops up off the player's head and the top-left corner names it, with its icon,
for 1.8 seconds. The walk goes on. The stake, a prize, an errand's thing, a
secret, a hidden spot, a full pack and a pack that moved things round to fit
still get their box.

| | A step away | Stepped on |
|---|---|---|
| Before (main, aeb374355) | ![](before-1-a-step-away.png) | ![](before-2-stepped-on.png) |
| After | ![](after-1-a-step-away.png) | ![](after-2-stepped-on.png) |

## How these were made

The AI player (`tools/playtest/ai-player/act`) at 1280x720 against a
`VITE_EPTW_TEST_MODE=pixels` build of each commit, on one save: a new game's
first raid in Millbrook with the MEDICINE BAG lifted. The page's storage was
copied out beside the Millbrook pond (`start --storage=`), so both builds start
on the same tile. A POTION was laid two tiles east of the player through the
test handle (`runSession.plan.loot[...]`, then `createLoot()`). The player
walked one step east (the first picture), then one more onto it (the second).
