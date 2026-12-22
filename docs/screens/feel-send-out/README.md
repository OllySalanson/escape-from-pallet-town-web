# Out of a ball, and back into one

When a trainer sends out the next Pokémon, a ball drops in, opens in a burst of light, and the Pokémon grows out of it. Yours does the same when you switch, and the one you call back shrinks down into its ball.

![A trainer sends out the next one: before on the left, after on the right](sentOut.gif)

![Yours called back, and another sent out: before on the left, after on the right](switched.gif)

Before, the new one was just there, all at once. The one going back faded away.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=sentOut,switched
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
