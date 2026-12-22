# TEAM PLANET have an end of the sack each

Mission 10 sends you out for the DAY-CARE MAN's FEED SACK. VENUS has one end of it and PLUTO has the other, and they are both pulling. Walk in between them and pick it up. They go on pulling at nothing, and that is the end of them.

![Two of them pull a sack to and fro, you walk in between and take it, they go on pulling, and they fly off one each way with half a shout each](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

On the way up to them. MEOWTH is the only one of the three who has noticed you:

![VENUS says YOU get the kid, PLUTO says After YOU, and MEOWTH holds up a poster of the player](pulling.png)

And the moment it is yours:

![They pull at nothing with the sack held up between them, and are off, one to the left and one to the right, LEAVING and ORBIT!](going.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetTug.mjs <build url> <out> --seed=1 --level=20 [--phone=portrait|small]
    node tools/playtest/planetTug.mjs <build url> <out> --seed=1 --level=20 --before

`--way=fight|lose|leave|reload|late` plays the other ways it can go, and `--live` lets them go at real speed. The sack is drawn by `scripts/draw-planet-tug.mjs`.
