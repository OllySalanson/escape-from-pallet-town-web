# firstRaid.mjs pictures the ride coming in

A ride called while out of sight comes in the first time the player can see it
(#1611). `tools/playtest/firstRaid.mjs` now says so in its log, `the ride comes
in, in sight`, and takes two pictures:

| The frame the ride is seen | 36 walked frames on (0.6 s) |
|---|---|
| ![](1-seen.png) | ![](2-in.png) |

In the first, the bike has not yet rolled out of the cloud at the left. In the
second, it is in, on WESTWARD ROAD.

Made with `firstRaid.mjs <url> <out> --shots --catch` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main`, a new game's raid 1 at 1200x768.
