# The find, then Oak: two voices, two boxes

The first-missions hunt (6 Dec 2026): picking up mission 1's MEDICINE BAG put
the find and Oak on the wireless in one box - **You found the MEDICINE BAG!
OAK: Got it! The bike's coming - WESTWARD ROAD, north-west!** - two voices run
together, read as one. FireRed never puts two speakers in a box.

Now the find is a box and Oak's word on it is the next one
(`WorldScene.errandThingFound` hands back its boxes, and every loot line is a
list of boxes, `collectLootHere`). THE BOLTHOLE KEY out of MEOWTH'S HOARD is
the same.

| Before | After: the find | After: Oak |
|---|---|---|
| ![](before.png) | ![](after-the-find.png) | ![](after-oak.png) |

The key, out of the hoard on mission 2: ![](after-the-key.png)

Made on a `VITE_EPTW_TEST_MODE=pixels` build at `?testmode=pixels`, 1280x800:
`tools/playtest/firstRaid.mjs <url> <dir> --shots --catch` (which now also
pictures Oak's box, `the-mission-oak`) and `tools/playtest/keyRaid.mjs <url>
<dir>` (which checks the key's two boxes). Before is the same driver on
`found-lines`' build.
