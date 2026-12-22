# A fight is under the sky you walked in under

It is DUSK. The jump was orange, BLUE's big shot was orange, and the ride home will be purple and gold. Every fight in between was a bright noon field. Now the sun goes down over the fight as well, and a night fight has the stars out.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: BLUE spots the player under an orange sky, runs over and starts a fight. On the left the fight is at noon, on the right it is under the same sunset](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**At night the stars are out.**

| Before | After |
| --- | --- |
| ![GASTLY at night under a flat teal sky](night-before.png) | ![GASTLY at night under a dark blue sky full of stars](night-after.png) |

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightSky.mjs <build url> <out> --seed=4 --double [--phone=portrait|small]
    node tools/playtest/fightSky.mjs <build url> <out> --seed=4 --film

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. `--film` is the film: BLUE's look at you, and the fight it leads to.
