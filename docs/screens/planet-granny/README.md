# TEAM PLANET are one old lady

Mission 7 sends you to THE LAST HOUSE for the boutique's PATTERN BOOK. TEAM PLANET have used it. There is an old lady in the way, with a gold ring round her hat, a very big dress and four feet.

![An old lady with four feet comes in two, is beaten, goes into orbit, and the dress comes down on MEOWTH](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

Being found out:

![She sees you, shakes, and is two people with a dress over them](seen.png)

And after the fight:

![Off the ground, round and round, two stars, and the dress comes down on MEOWTH](going.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetStandoff.mjs <build url> <out> --mission=7 --seed=2 --level=14 [--phone=portrait|small]
    node tools/playtest/planetStandoff.mjs <build url> <out> --mission=7 --seed=2 --level=14 --before

`--way=lose|round|speak|reload|late` plays the other ways it can go, and `--live` lets them go at real speed. She, the dress and MEOWTH in it are drawn by `scripts/draw-planet-granny.mjs`.
