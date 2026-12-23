# Your partner rides the bicycle too

A small one jumps in the basket on the front. A big one gets up on the back.

![Before on the left, after on the right](bike.gif)

![Up, in the basket, away from you, towards you, and SNORLAX the same](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=bike
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHO=snorlax` is somebody else at heel, and `SKIPS=1` sets off before anybody is on.
