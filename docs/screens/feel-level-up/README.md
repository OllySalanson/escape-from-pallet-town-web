# A level you can see

Win a fight and a blue bar fills along the bottom of your Pokémon's box. Fill it and your Pokémon goes up a level: light climbs through it, it crouches and springs, and the bar starts again.

![A win worth a level: before on the left, after on the right](levelUp.gif)

Before, both were only a line to read, over a Pokémon that had not moved.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=levelUp
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
