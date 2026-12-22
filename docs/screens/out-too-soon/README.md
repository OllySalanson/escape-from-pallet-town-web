# Out of the door too soon, and somebody comes for you

Olly, 22 Dec 2026: "You should be forced to stay inside the raid arena and only interact with the missions, and it should be quite strict until you're at the free roam stage."

## THE RAID ARENA, before the first jump

You could turn your back on the pit, push the great doors open and walk down to JOY, whom nobody had told you about. Now OAK shouts, runs down from the rail and walks you back up to the gate.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: a new player walks away from the pit. On the left they are out in the street. On the right OAK runs down the red carpet, and they walk back up to the pit behind him](doors.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](doors-laptop-before.png) | ![](doors-laptop-after.png) |
| Phone, 412x915 | ![](doors-portrait-before.png) | ![](doors-portrait-after.png) |
| Small phone, 375x667 | ![](doors-small-before.png) | ![](doors-small-after.png) |

## JOY's, with her bag still in your hands

You could walk straight back out with it, and the next person would send you off for the next thing. Now she shouts, and you walk it up to her.

![Today's game on the left and this change on the right: the player walks out of JOY's with her bag. On the left they are out in the street. On the right she calls, and they walk up to her counter](bag.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](bag-laptop-before.png) | ![](bag-laptop-after.png) |
| Phone, 412x915 | ![](bag-portrait-before.png) | ![](bag-portrait-after.png) |
| Small phone, 375x667 | ![](bag-small-before.png) | ![](bag-small-after.png) |

## OAK's walk to the next person

ESC sent OAK home, and BROCK'S CRATE could be fetched and paid for with BROCK never having asked. Now it makes the two of you run to him.

![Today's game on the left and this change on the right, with ESC pressed on OAK's walk. On the left he goes home and the player is on their own. On the right the two of them run to BROCK, who asks for his crate](run.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](run-laptop-before.png) | ![](run-laptop-after.png) |
| Phone, 412x915 | ![](run-portrait-before.png) | ![](run-portrait-after.png) |
| Small phone, 375x667 | ![](run-small-before.png) | ![](run-small-after.png) |

## How these were made

A test-mode build of `main` and one of this change, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=outTooSoon [--window=1280x720|--device=portrait|small]
    node tools/playtest/feel/clip.mjs <build> <out> --moment=outWithHerBag [--window=1280x720|--device=portrait|small]
    node tools/playtest/feel/clip.mjs <build> <out> --moment=sentAway [--window=1280x720|--device=portrait|small]

The first two fail if the player gets out of the door, and the last if BROCK never asks.
