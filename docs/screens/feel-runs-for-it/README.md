# Yours runs for it

RUN used to be a line of words. Now whoever is out for you turns round, comes at you and goes over your head.

![Before on the left, after on the right](legsIt.gif)

![SNORLAX, one that could not get away, and running from a hunter](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=legsIt
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`HOW=stays` cannot get away, `HOW=hunter` flees a hunter, `WHO=Snorlax` is who runs.
