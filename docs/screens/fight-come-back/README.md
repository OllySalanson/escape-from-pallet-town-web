# A fight you come back to on a small phone

On a small phone, close the page in the middle of a fight and open it again, and the whole game came back shorter, with an empty strip under it where a raid's word buttons go. A fight has no word buttons. Now it comes back as tall as you left it.

| | As you left it | Coming back, before | Coming back, after |
| --- | --- | --- | --- |
| Small phone, 375x667 | ![](small-left.png) | ![](small-before.png) | ![](small-after.png) |
| Phone, 412x915 | | ![](phone-before.png) | ![](phone-after.png) |

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    TZ=Etc/GMT-13 node tools/playtest/fightSky.mjs <build url> <out> --who=bruno --live --reload --blows=1 --phone=small
