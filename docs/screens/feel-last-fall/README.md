# The last one falls

The hit that wins the fight gets its moment. The field goes dark behind the two of them, and the throw starts slowly, then speeds back up. Then the Pokémon drops down behind the ground it stood on, and the dust puffs up. Every Pokémon that faints falls that way now, yours too.

![The hit that wins it: before on the left, after on the right](lastOne.gif)

Before, the winning hit looked like any other big one. A fainted Pokémon slid down a little and faded away.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=lastOne
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
