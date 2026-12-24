# TEAM PLANET are down their own hole

Mission 6 sends you into PINE HOLLOW for BILL's lump of OLD AMBER. TEAM PLANET ran in there with it and never came out, and here is why: they dug a hole for you to fall in, hung a POKé BALL over it, and fell in it themselves. Pick the amber up and THE BOSS comes on their radio. PLUTO salutes, and lets go of the edge to do it.

![Two hats in a hole, THE BOSS on the radio, a salute, and two stars a long way down](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

A picture at a time, at the size a laptop draws it:

![They hold on, THE BOSS calls, PLUTO salutes and is gone, VENUS after him, two stars, and MEOWTH hops in](going.png)

## THE BOSS, on a small phone (24 Dec 2026)

With the hole by the right of a small phone and the player just below it, his words had nowhere over the hole to go (the clock is there) and nowhere under it, and were put off the bottom of the screen: PLUTO saluted nobody. They are beside the hole now.

| Before | After |
| --- | --- |
| ![](boss-words-before.png) | ![](boss-words-after.png) |

`--phone=small --seed=7`, and `planetHole.mjs` fails a line that is not all on the screen.

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetHole.mjs <build url> <out> --seed=4 [--phone=portrait|small]
    node tools/playtest/planetHole.mjs <main's build url> <out> --seed=4 --before

`--way=leave|reload` plays the other ways it can go. The hole and the two of them in it are drawn by `scripts/draw-planet-hole.mjs`.
