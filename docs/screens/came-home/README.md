# A Pokémon brought back from where you fell comes home

A newcomer catches a PIDGEY, loses the raid, and on the next raid takes the PIDGEY back from YOUR THINGS where they fell (`run/lostHaul.ts`). Getting out, the result was headed "PIDGEY CAUGHT!", as if they had caught it a second time. Now it says "PIDGEY CAME HOME!". A Pokémon caught on the raid itself is still the headline, and its picture, when both come home.

| | |
|---|---|
| Before (phone) | ![](before-phone.png) |
| After (desktop) | ![](after.png) |

Both are from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds. The before is the portrait phone (412x915) on a build without this change; the after is 1280x800 on this branch. Each is a new game whose first raid caught the PIDGEY and was lost by setting the team's HP to 0 and ending the clock (`WorldScene.resolveExpiredRun`). The second raid took the PIDGEY back from the bag and walked out by WESTWARD ROAD. For the after picture, room was cleared in the pack from the console and `welcomeBackLostPokemon` was called directly. On `main` a PIDGEY once refused for room cannot come at all; #1361 fixes that.
