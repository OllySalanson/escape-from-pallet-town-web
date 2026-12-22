# You cast a line

The rod goes back over your shoulder and forward, and the float flies out on its line and lands in a ring of water. Something noses at it. Then the float goes under, the rod bends right over, and a dark shape leaps clean out of the water before you know what it is.

![Before on the left, after on the right](cast.gif)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=cast
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`FACE=up` (or `down`, or `left`) is the way the water is, `BITES=0` is "Not even a nibble...", `FAR=1` is a pool one tile wide, and `SLOT=0.95` has something rarer on the end of the line.
