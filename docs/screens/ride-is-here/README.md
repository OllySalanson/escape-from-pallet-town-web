# The ride is here, not "Head here!"

On a mission's raid every ride waits until the mission's thing is in the pack. At a minute left Oak calls the ride in anyway (`WorldScene.callTheMissionRide`).

A player who forgot the BOLTHOLE KEY in MEOWTH'S HOARD walked back to WESTWARD ROAD and waited there. At the minute they were told:

> OAK: Leave it - get home safe! The bike's on its way to WESTWARD ROAD. Head here!

The heading of a tile you stand on is `HERE`, pasted into "Head ...!". Now, standing on the way out, Oak says:

> OAK: Leave it - get home safe! The bike's here at WESTWARD ROAD!

Anywhere else it is "on its way to ... Head west!" as before.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are 1280x720 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch: mission 2's raid, the MEOWTH caught and the key left in the hoard, then a wait on WESTWARD ROAD (64,158) until a minute was left.
