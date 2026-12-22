# A move is tried out on you

A disc is read, it drops into whoever is learning, and the new move is done at the glass. There are twelve discs, and each does its own thing.

![Before on the left, after on the right](taught.gif)

![All twelve](all.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=taught
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`READS=hm04-strength:machoke,hm01-cut:charmander` is who reads what, one after another, and `WHERE=home` is the bag in THE HARBOUR.
