# The sun hat comes down on to your head

The last mission is for a little girl's sun hat. You pick it up, it floats down on to your head, and you wear it all the way home.

![Finding it: before on the left, after on the right](found.gif)

![Worn in a chase, on the bike and home again](worn.png)

![On a phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    HOME_ALREADY=13 node tools/playtest/feel/clip.mjs <build> <out> --moment=foundIt
    node tools/playtest/feel/clip.mjs <build> <out> --moment=hatHome
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`HOME_ALREADY=13` is a save with thirteen missions home, so the last one's thing is what lies there.
