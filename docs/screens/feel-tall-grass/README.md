# Tall grass you wade into

Walk into tall grass and the front blades close over your legs. They shiver as you push in, and a few bits of green fly up. Your partner wades in too, and so does a hunter.

![Into the tall grass: before on the left, after on the right](grass.gif)

Before, you stood on top of the grass like a picture on a floor.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=grass
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
