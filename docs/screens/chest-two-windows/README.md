# THE CHEST left open while another window goes on a raid

**How to use it:** open the game in two windows. In the first, open THE CHEST's POKéMON tab. In the second, go on a raid. Back in the first, press ENTER on your partner.

| Before | After |
|---|---|
| ![Somebody has to go, so it stays.](before-1280x720.png) | ![CHARMANDER is out on a raid in your other window. Finish it there first.](after-1280x720.png) |

The raid was always safe. The line along the bottom gave the wrong reason: the first window asked its own old copy of the save who was out.

## How these were made

`tools/playtest/staleTab.mjs <url> --shot=chest.png` at 1280x720, run before and after by `node tools/playtest/filmOnline.mjs`. It plays both windows and fails if the raid is written over or not named as the reason.
