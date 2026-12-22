# A miss is a dodge

When an attack misses, the one it was after hops out of the way just as it comes, and steps back in.

![Both of them miss: before on the left, after on the right](missedBoth.gif)

Before, the attacker leaned, nothing happened, and a line said it had missed.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=missedBoth
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
