# The fossil on OAK's machine wakes

It stands there in stone. Then its eyes open.

![Before on the left, after on the right](fossil.gif)

![KABUTO, and AERODACTYL out of the amber](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=fossil
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`ITEM=old-amber` is what was put on the machine (`dome-fossil` and `helix-fossil` are the others), and `SKIPS=1` presses on early.
