# The ride is seen coming in

When the player lifts raid 1's MEDICINE BAG, Oak calls the bike to WESTWARD ROAD
from across the village. A ride comes in as its exit opens, but this exit opened
far off screen, so the bike came in where nobody was looking. The player then ran
out to a bike that was already parked. The escape had no ride arriving.

Now a ride called while it is out of sight waits where it comes in from. It comes
in the first time its exit is on screen with a tile to spare, and the Bicycle rings
its bell (a boat sounds its horn). A fight in between does not lose it: the raid
remembers which rides are still on their way (`RunSession.ridesComing`).

| | |
|---|---|
| Before (main): the road comes into view and the bike is already there | ![](before-already-parked.png) |
| After: the same tile, the bike not here yet | ![](after-1-not-here-yet.png) |
| One step on, 100 ms: it rolls in out of the cloud, faint | ![](after-2-coming-in-100ms.png) |
| 300 ms | ![](after-3-coming-in-300ms.png) |
| 600 ms: in, to the sound of its bell | ![](after-4-in.png) |

## How these were made

The AI player (`tools/playtest/ai-player/act`) at 1280x720, on a
`VITE_EPTW_TEST_MODE=pixels` build of each commit. The run is a new game's raid 1:
catch the Pidgey, lift the MEDICINE BAG, then run for WESTWARD ROAD. BLUE caught
the player on the way and was beaten, so the ride was still on its way after a
fight. The page's storage was copied at tile 75,158 so both builds stand on the
same road. The arrival frames come from stepping the paused game 100 ms at a time
over CDP (`stepFrames(1, 100)`, `Page.captureScreenshot`), because an act command
steps more than the arrival's 600 ms. For those frames the ride was set back on
its way at the tile it is first seen from.
