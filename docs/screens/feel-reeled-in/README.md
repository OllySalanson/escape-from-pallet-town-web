# You see what you caught

In the harbour the rod bends and something dark leaps, as it does on a raid. Then it comes flying out of the water in its own colours and into your hands, kicking. You hold it up, and it jumps back in. A kind the ANGLER's book has never had is held up in the light.

![Before on the left, after on the right](reeled.gif)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=reeled
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`FACE=left` (or `right`, or `up`) is the way the water is, `HAD=1` is a kind the book has already, `DEEP=1 SLOT=0.95` is out where the good ones bite, and `BITES=0` is "Not even a nibble...".
