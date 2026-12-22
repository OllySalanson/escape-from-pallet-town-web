# A rare find

Search a bag with something rare in it and light starts to leak out of the lid. The world dims a little and the light holds, like a breath. Then the find comes up out of the bag in a beam.

![A rare find: before on the left, after on the right](rare.gif)

Before, a rare find was one more line in the list, in blue instead of black.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=rare
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
