# The last piece of the map goes up

It goes up out of your hands, the red line runs down the cliff by itself, and the X jumps off the paper.

![Before on the left, after on the right](chart.gif)

![Up, pinned, the line running, and the X](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=chart
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`PIECE=1` is the first piece instead of the last (to 4), and `SKIPS=1` presses while it is going up.
