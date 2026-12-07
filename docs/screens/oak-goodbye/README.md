# Oak says goodbye without promising a visit

Ten of Oak's walks (missions 4 to 13) ended on "I'll be in my lab. Come and see me!", and the lab had nothing waiting but "Ah, there you are! How is your Pokédex coming along?" (found by the missions-after worker). He now says goodbye without an invitation: "Back to my lab, then. Well done!" Mission 3's walk, which does send the player to the lab for THREE POSTS on his board, keeps "That job's on my board in the lab. Come and see me!"

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=4` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
