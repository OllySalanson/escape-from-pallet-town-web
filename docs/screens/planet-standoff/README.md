# TEAM PLANET stand in the way

Mission 4 sends you for BROCK's crate, and somebody is stood in front of it. VENUS has stolen it first, PLUTO is sorry about this, and MEOWTH cannot get the lid off. Beat MEOWTH and the pair of them go round and round their own ring and leave orbit, a star each, and the crate is yours.

![Beaten, wobbling, round and round, and gone: a star each](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

The same on a phone, 412x915:

![Round their ring, away with gold behind them, and a star each](phone-going.png)

| Would like to battle | Beaten |
| --- | --- |
| ![](fight-challenge.png) | ![](fight-beaten.png) |

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetStandoff.mjs <build url> <out> --seed=101 --level=8 [--phone=portrait|small]
    node tools/playtest/planetStandoff.mjs <main's build url> <out> --seed=101 --level=8 --before

`--way=lose|round|speak|reload|late` plays the other ways it can go. The two of them, beaten and unbeaten, and what they look like going up are drawn by `scripts/draw-planet-pair.mjs`.
