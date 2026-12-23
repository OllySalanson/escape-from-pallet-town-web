# The sea chest opens

The lock drops off, the lid creaks up, and somebody looks over the edge at you.

![Before on the left, after on the right](chest.gif)

![The lid, what is in it, who is in it, and out](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=chest
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`SKIPS=1` presses through it as fast as a line can be read away.
