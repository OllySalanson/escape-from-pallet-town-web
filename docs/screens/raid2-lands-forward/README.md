# Mission 2 lands at the Stepping Stones

Raid 2, THE BOLTHOLE KEY from MEOWTH's hoard in THE CROSSING, landed at Millbrook's Mill Square again: the square raid 1 had, 54 steps west of the hoard. Its ride came to WESTWARD ROAD, 85 steps back past where the raid had landed. THE CROSSING has no way out of its own, and the near ones are under the next bank of cloud.

Now the rim offers the Stepping Stones, the way in mission 1's homecoming uncovers, as the one way into the vale while mission 2 is out. The raid starts on new ground beside the hoard and runs one way west to the ride.

| | Before (main) | After |
|---|---|---|
| The rim | ![](before-1-rim.png) | ![](after-1-rim.png) |
| Landed | ![](before-2-landed.png) | ![](after-2-landed.png) |
| The walk: yellow to the hoard, red on to the ride | ![](before-3-walk.png) | ![](after-3-walk.png) |

On a phone (412x915, after):

| The rim | Landed |
|---|---|
| ![](after-phone-rim.png) | ![](after-phone-landed.png) |

## How these were made

- **The rim and the landing:** `tools/playtest/keyRaid.mjs` played mission 2 end to end on a `VITE_EPTW_TEST_MODE=pixels` build of each commit (main at 5c6765f9e, and this change). The rim pictures are its `00-the-rim.png`, taken as the card is up just before JUMP IN. On main they came from a scratch copy of the driver with the same picture added and no other change. The landing pictures are `01-landed.png`. The phone pair are the same driver with `--phone=portrait`.
- **The walk:** the vale drawn as the game draws it (`tools/tileset/mapPicture.mts` `drawWorldMap`, at half size), with mission 2's cloud in place: THE CROSSING open, the rest of the vale shut. Each path is the shortest walk on the map's own collision (`stepDistances`, traced back tile by tile). It goes from the landing to the nearest tile beside MEOWTH'S HOARD, then from there to the nearest way out. Before: 54 steps to the hoard, then 85 to WESTWARD ROAD, back past the landing. After: 44 steps to the hoard, then 87 on to the same ride.
