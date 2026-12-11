# Running from the first raid's PIDGEY

A new save's first raid, 1280 by 720. The player walks to the PIDGEY the compass points at, and in its fight chooses RUN, as somebody who knows FireRed might to see what happens. The fight says "Got away safely!", and the world comes back with Oak's line.

| Before | After |
|---|---|
| ![Oak says the PIDGEY fainted, of one the player ran from](before.png) | ![Oak says the catch is still to do](after.png) |

Oak had one line for a first fight that caught nothing, and it said the PIDGEY fainted. Run from, the bird was left at full HP. The fight now writes down how it ended, and Oak says "It fainted!" only of one knocked out; of one run from he says what he says at a ride held for the catch, "Not yet! Catch the PIDGEY first!". No new words: the line is one the game already had. The compass turns to the square's other PIDGEY either way, as it did.

## How these were made

`EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer` (with `--rebuild` on this change), then `act choose "NEW GAME"`, `act walk 35 53`, `act talk up`, `act choose YES`, on through Oak and BLUE with `act wait` and `act next`, `act talk up`, `act choose "JUMP IN"`, `act walk way`, `act talk`, `act next`, `act choose RUN`, `act next`, `act shot`. The same steps on main and on this change. A second new game on this change knocked the PIDGEY out with `act fight strongest` and was told "It fainted! Another PIDGEY's close - go gently!", as before.
