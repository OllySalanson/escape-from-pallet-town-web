# A giver says where a lost thing waits

A newcomer takes the BOLTHOLE KEY out of MEOWTH'S HOARD (mission 2) and loses the raid. The key now waits one raid in YOUR THINGS where they fell (`run/lostHaul.ts`), and the next raid lands to Oak's "YOUR THINGS are where you fell, BOLTHOLE KEY and all". Asked about it at the shore, the POLICEMAN said "That MEOWTH will have it again." and "It'll be back in its hoard in THE CROSSING.", and his ask, said again, still ended "It took the key to its hoard over in THE CROSSING." Now, while the bag holds it, the last line of either is "It'll be with YOUR THINGS where you fell, for one raid."

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are 1280x800 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds, and both use the same save. That save is a new game with mission 1 home. Mission 2's raid took the key, then was lost by setting the team's HP to 0 and ending the clock (`WorldScene.resolveExpiredRun`). The player was then walked to the POLICEMAN at the cloud's edge on KEEPERS' ROW. The before is a build of `main`; the after is this branch. Both show his ask said again, after the loss had been heard. On this branch, the loss itself reads "The key never made it home? Never mind - you did." then the line above.
