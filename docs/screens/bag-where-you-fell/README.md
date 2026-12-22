# What you dropped lies where you fell, and THE MAP shows you where

**When a raid is lost with something found in the pack, the player feels** "it's still lying there", and tells a friend "I'm going back for it".

The losing card showed a bag on bare wood with ₽32 under it and WHERE YOU FELL. Nothing said it could be had back, or where that was. The next raid laid the bag in the right place and nothing led to it.

It is one bag now, in the three places the player looks:

1. **The losing card**: it lies on the very ground they fell on, painted from the map's own tiles at the size a raid draws them.
2. **The pit's edge**: the same bag stands on the vale where it lies. It was the pack's picture there, and the mission's ribbon could hang right over it.
3. **THE MAP** (M, or MAP on a phone): the same bag is pinned where it lies, and held at the edge of the view when it is off it. It goes once the bag is empty.

| The losing card | Before | After |
|---|---|---|
| 1280x720 | ![](before.png) | ![](after.png) |
| 412x915 | ![](before-phone.png) | ![](after-phone.png) |
| 375x667 | ![](before-small-phone.png) | ![](after-small-phone.png) |

| The pit's edge, before the jump | Before | After |
|---|---|---|
| 1280x720 | ![](before-edge.png) | ![](after-edge.png) |
| 375x667 | ![](before-edge-small-phone.png) | ![](after-edge-small-phone.png) |

| THE MAP on the next raid | Before | After |
|---|---|---|
| 1280x720 | ![](before-map.png) | ![](after-map.png) |
| 375x667 | ![](before-map-small-phone.png) | ![](after-map-small-phone.png) |

The cards were taken by `tools/playtest/lossFrames.mjs` on the reports `tools/playtest/lossReports.ts` writes, and the edge and the maps by `tools/playtest/lostHaul.mjs`, which plays a raid lost and the raid after it (a new raid each time, so the bag is not in the same place in each), all on `VITE_EPTW_TEST_MODE=pixels` builds.
