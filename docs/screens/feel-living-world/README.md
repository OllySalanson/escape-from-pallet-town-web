# A world that minds you

Little birds peck about on open ground, and go up all at once when you run at them. Run a few steps and your heels kick up bits of whatever you are on: green from grass, yellow from sand.

![Running at a flock: before on the left, after on the right](run.gif)

Before, nothing out there minded you going by.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=run
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
