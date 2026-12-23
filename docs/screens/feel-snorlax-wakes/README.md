# SNORLAX wakes up

He lies on his back in the bee wood and snores. Play the POKé FLUTE, and up he leaps.

![Before on the left, after on the right](snorlax.gif)

![Asleep, the tune, up, and down](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=snorlax
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`FLUTE=0` is without the flute, prodding him, and `SKIPS=1` presses on while the tune plays.
