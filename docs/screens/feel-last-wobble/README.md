# The last wobble

Throw a ball, and the third wobble slows right down. The field goes dark, all but a pool of light on the ball. It leans one way and hangs, leans the other way and hangs, and comes upright. Then it clicks shut with a few stars, or the Pokémon breaks out.

![Caught: before on the left, after on the right](catch.gif)

![It breaks out: before on the left, after on the right](catchFails.gif)

Before, all three wobbles were the same fifth of a second, so the one that decides it looked like the two before it.

On a phone held upright, 412x915:

![Five moments of the same wobble on a phone](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=catch,catchFails
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
