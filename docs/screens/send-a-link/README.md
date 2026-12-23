# SEND A LINK (a draft, switched off)

SAM is in a room. JO has never played. SAM presses SEND A LINK and JO opens the game from it and plays as normal: the missions still come first. SAM sees how far JO has got, and when the way is open JO walks up to the board, under SAM's name and SAM's raised hand, and straight in. No code.

![Both screens side by side, twenty eight seconds: SAM's laptop on the left, JO's phone on the right](send-a-link.gif)

The same film, sharper: [send-a-link.mp4](send-a-link.mp4).

| | SAM's laptop | JO's phone | JO on a small phone |
| --- | --- | --- | --- |
| JO opens the link | ![](2-sam.png) | ![](2-jo.png) | ![](2-small.png) |
| JO sets off to find SAM | ![](3-sam.png) | ![](3-jo.png) | ![](3-small.png) |
| MISSION 1 is home | ![](4-sam.png) | ![](4-jo.png) | ![](4-small.png) |
| MISSION 2 is home | ![](5-sam.png) | ![](5-jo.png) | ![](5-small.png) |

## How these were made

On GitHub's machines, with a test-mode build and a pretend line between two tabs. Nothing live was asked:

    node tools/playtest/friendLink.mjs <url> <out> --jo=portrait|small [--film]
