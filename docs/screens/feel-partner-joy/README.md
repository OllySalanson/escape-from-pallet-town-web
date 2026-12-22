# Your partner is glad you won

Win a fight, and when the map comes back your partner hops at your side with a smile over its head. Catch one, and it is a heart.

![Back on the map after a win: before on the left, after on the right](afterWin.gif)

Before, it came back from every fight standing just as it had gone in, won or lost.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=afterWin
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
