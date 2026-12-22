# A hunter you can feel

A hunter comes after you and your heart starts to beat. The nearer they get, the faster and louder it goes, and the edge of the screen goes dark and squeezes in with every beat. Get away and it dies down.

![A hunter closing in: before on the left, after on the right](chase.gif)

Before, there was a thin red rim that beat at one speed however near they were, and one sound as they first came close.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=chase
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
