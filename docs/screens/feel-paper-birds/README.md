# Every page of the library's book is a paper bird

The book has been out for forty years. Pick it up and it falls open, its pages fly round you once as paper birds, and every one of them comes back.

![Before on the left, after on the right](birds.gif)

![On a phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    HOME_ALREADY=8 READS_FOR=5600 node tools/playtest/feel/clip.mjs <build> <out> --moment=foundIt
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`HOME_ALREADY=8` is a save with eight missions home, so the ninth one's thing is what lies there, and `READS_FOR` is when its line is read on past.
