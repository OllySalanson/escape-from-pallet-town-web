# Nobody stands on the player's head before the POLICEMAN

Home from mission 1, Oak walks the player on to the POLICEMAN, who gives mission 2. The POLICEMAN is spoken to from his side, and a line across that side runs up the screen. So the partner stood on the tile above the player, like a hat, and Oak stood above the partner. Now a keeper faced from the side is queued at: the player first, then the partner, then Oak. `planEscort` never stands the partner over the player (above or below) while any line it can find does not.

| Before (`main`) | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures come from a brand-new save played through mission 1 with `tools/playtest/ai-player/act` (`--persona=newcomer`, `EPTW_WINDOW=1280x800`). "Before" is `main`, "after" is a `VITE_EPTW_TEST_MODE=pixels` build of this change (`EPTW_AI_BUILD`). The steps were: choose SQUIRTLE, jump in, catch the PIDGEY, get through BLUE, take the MEDICINE BAG out by WESTWARD ROAD, home, and Joy. The before run happened to be at night, which is why it's darker.
