# Getting better looks good

When a Pokémon gets health back, green glints climb it from its feet. It works for a POTION, a berry, held gear, a move that heals, and a cure.

![HEAL, with very little health left: before on the left, after on the right](healed.gif)

Before, the bar filled up and the Pokémon just stood there.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=healed
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
