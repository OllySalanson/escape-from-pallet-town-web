# Yours comes back over THE DAY-CARE's fence

It hears you, clears the fence, lands on you and knocks you flat.

![Before on the left, after on the right](came-back.gif)

![PIDGEY, and SNORLAX](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=cameBack
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHO=snorlax` is who he has been raising, `RARE=1` puts it in its rare colours, `AT=44,35` is where you stand to ask, and `SKIPS=1` reads his first line away early.
