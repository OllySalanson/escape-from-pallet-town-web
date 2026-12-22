# The last ten seconds

At 0:10 the colour starts to drain out of the world, all but the ground round you and the way out, which glows. Every other step is heard, louder and louder.

![Ten seconds left: before on the left, after on the right](lastSeconds.gif)

Before, the clock was the only thing that knew the time was nearly gone.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=lastSeconds
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
