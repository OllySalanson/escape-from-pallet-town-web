# RAID WITH A FRIEND, before a name

A player with no name who opens RAID WITH A FRIEND is told to choose one
first. It said "Walk into THE BOLTHOLE, your house at the end of the row, and
it will ask." Walking in never asks. The name is asked by the sign outside the
house (`BaseScene.readKnockSign`: "Put your name on your door?") and on every
raid home until there is one (`askTheNameOnceHome`). It now says so.

| Before | After |
| --- | --- |
| ![Before](before-375x667.png) | ![After](after-375x667.png) |

Made with `tools/playtest/menusAudit.mjs <build> <dir> --phone=small
--only=friend-room` on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`).
