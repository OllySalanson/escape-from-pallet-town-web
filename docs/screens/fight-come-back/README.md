# A fight you come back to

Close the page in the middle of a fight, open it again, and two things were not as you left them. Now they are.

**On a small phone the whole game came back shorter**, with an empty strip under it where a raid's word buttons go. A fight has no word buttons.

| | As it was left | Come back to |
| --- | --- | --- |
| Before, small phone (375x667) | ![](small-before-left.png) | ![](small-before.png) |
| After, small phone | ![](small-after-left.png) | ![](small-after.png) |

The taller phone (412x915) had the room either way, and is the same before and after:

| Before | After |
| --- | --- |
| ![](phone-before.png) | ![](phone-after.png) |

**BRUNO's stones had gone.** Once he has brought his fists down the ground is up in stones until the fight ends, and a page opened again after that had flat grass and him back to one eye open.

| As it was left | Come back to, before | Come back to, after |
| --- | --- | --- |
| ![](stones-left.png) | ![](stones-before.png) | ![](stones-after.png) |

(BULBASAUR's bar was still falling when the first one was taken.)

## How these were made

A test-mode build of `main` and one of this change, the same commands on each. The driver closes the page after so many blows and opens it again:

    TZ=Etc/GMT-13 node tools/playtest/fightSky.mjs <build url> <out> --who=bruno --live --reload --blows=1 --phone=small
    TZ=Etc/GMT-20 node tools/playtest/fightSky.mjs <build url> <out> --who=bruno --live --reload --blows=2 --level=7
