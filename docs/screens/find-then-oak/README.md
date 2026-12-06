# A mission's find, then Oak, each in a box of its own

Picking up a mission's thing used to put the find and Oak's call in one box, two voices in a row: "You found the MEDICINE BAG! OAK: Got it! The bike's coming - WESTWARD ROAD, north-west!". Now the find is its box, and Oak's call comes after it in his own.

| Before | After: the find | After: then Oak |
|---|---|---|
| ![](before.png) | ![](after-the-find.png) | ![](after-oak.png) |

All three come from `node tools/playtest/keyRaid.mjs <url>?testmode=pixels <out>` on a `VITE_EPTW_TEST_MODE=pixels` build, at the moment THE BOLTHOLE KEY is taken out of MEOWTH'S HOARD. "Before" is from `main` earlier the same day, before #1287 changed "Found Bolthole key!" to "You found the BOLTHOLE KEY!". On today's `main` the box reads "You found the BOLTHOLE KEY! OAK: Got it! ..." The two voices still shared a box, and that's what this change fixes. The "after" pictures are from this branch, and every one of the driver's checks passed. The driver now checks the two boxes in turn.
