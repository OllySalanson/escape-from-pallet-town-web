# A bigger big hit

A big hit now looks thrown. The attacker draws back and throws itself at its target. The picture stops with it at full stretch, the target solid white, and a sharp star where the hit landed. Then the target is flung back and slides home.

![A big hit: before on the left, after on the right](heavyHit.gif)

![A critical: before on the left, after on the right](bigHit.gif)

![A super effective hit on you: before on the left, after on the right](hurt.gif)

Before, the picture already stopped for a big hit, but the attacker hardly moved, the target hardly moved, and nothing marked where the hit landed.

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=heavyHit,bigHit,hurt
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
