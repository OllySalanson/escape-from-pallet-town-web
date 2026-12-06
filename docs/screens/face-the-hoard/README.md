# Back from a guard, facing what it sat on

Mission 2 sends a newcomer to MEOWTH'S HOARD in THE CROSSING. The MEOWTH guarding it charges from the east, and the charge turns the player to face it. The hoard is one step south. After the fight the player still faced east, at the tile the MEOWTH had left. The game said "The BOLTHOLE KEY is right there.", and OK did nothing at all. Now the player turns to face the landmark when they stand beside it, so the next OK opens it.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are from `tools/playtest/ai-player/act` with `EPTW_DEVICE=portrait` (412x915) on `VITE_EPTW_TEST_MODE=pixels` builds. The run is a phone non-gamer one: a new save, mission 1 done, then mission 2's raid walked to the hoard. The before is a build without this change, taken after the line was dismissed: the player faces right with the hoard below them, and ten OK taps did nothing. The after is this branch, while the line is up: the player faces down at the hoard, and OK taps alone then gave "You found the BOLTHOLE KEY!".
