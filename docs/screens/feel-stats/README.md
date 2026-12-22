# Stronger goes up it, weaker comes down it

When a stat is raised, warm bands of light climb the Pokémon. When one is lowered, cold bands slide down it. A big change has more of them.

![GROWL, their TAIL WHIP, then a stat raised by two: before on the left, after on the right](statsMove.gif)

Before, there was a chime and a line of words. Nothing happened on the Pokémon.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=statsMove
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
