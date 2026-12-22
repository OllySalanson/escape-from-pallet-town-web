# TEAM PLANET very nearly win

Mission 11 sends you to GULL STRAND for the S.S. ANNE's SHIP'S BELL. TEAM PLANET are waiting with a net on poles. They see you, up it goes, and down it comes on the two of them. Beaten, they go into orbit as they always do, and this time the net has hooked the bell. It goes with them. Then PLUTO says sorry, and lets go.

![Beaten in their own net, they go up with the bell on the end of a rope: three stars, bare ground, a small Sorry, and the bell comes back down where it was](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

The trap:

![The net goes up off its poles, over, and down on both of them](seen.png)

And the nearest they ever come:

![The net hops on to the bell, the rope goes tight, three stars, bare ground, and the bell is back](going.png)

Olly spotted this one on mission 10: a sparkle on top of the words. Speech now goes over sparkles, everywhere on the map. Before, then after:

![Before: gold and white sparkles drawn over After YOU! and Pins! Thread! Advice! After: both can be read](speech.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetStandoff.mjs <build url> <out> --mission=11 --seed=1 --level=22 [--phone=portrait|small]
    node tools/playtest/planetStandoff.mjs <build url> <out> --mission=11 --seed=1 --level=22 --before

`--way=lose|round|speak|reload|late|catch` plays the other ways it can go, and `--live` lets them go at real speed. The net is drawn by `scripts/draw-planet-net.mjs`. The sparkle pictures are mission 10's, from `planetTug.mjs --seed=1 --level=20 --phone=portrait`.
