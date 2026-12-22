# The one you caught is named where it stands

It turns round to you, hops at every letter, and jumps for its name.

![Before on the left, after on the right](named.gif)

![Being named: SNORLAX, a letter taken back, and CHARIZARD](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=named
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WILD=snorlax:14` is who was caught, `NAME=SPARKY` what it is called, `BACK=1` takes a letter back, `BLANK=1` gives it no name, and `SKIPS=1` presses on early.
