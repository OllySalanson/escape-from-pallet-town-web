# A road you won is seen to open

Walk up to a road your badge has opened and its sandbags tumble off to either side as you get there. A small tree you CUT is struck through, its top slides off and the leaves fall.

![The sandbags at COAST JETTY: before on the left, after on the right](roadWon.gif)

![A small tree, CUT: before on the left, after on the right](treeCut.gif)

Before, the sandbags were gone before you got there. A cut tree vanished while the game was still telling you it was a tree.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=roadWon,treeCut
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
