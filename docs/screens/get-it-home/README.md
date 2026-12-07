# A mission's thing, found: Get it home to BILL!

Finding a favour's thing in a raid said "You found the OLD AMBER! Walk out with it and BILL gets it back.", explaining how a raid works rather than saying it. Oak's wireless already says "Get it home." about the same thing. The find now says "You found the OLD AMBER! Get it home to BILL!", in one row of the box instead of two.

The keeper is named as before (`errandKeeperSaid`: BILL, the READER, OAK), and the pronoun comes from `errandIt`, which says "them" for teeth.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `tools/playtest/raid.mjs --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --errands=old-amber --grab=old-amber --shot-dialogs` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
