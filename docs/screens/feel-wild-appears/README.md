# A wild Pokémon comes at you

Every wild Pokémon turns up its own way. RATTATA springs out of the grass, PIDGEY swoops in, CATERPIE drops on a thread, MAGIKARP leaps out of the water, ONIX comes up through the ground and GASTLY fades in. The field shakes under a big one.

![A wild PIDGEY: before on the left, after on the right](wildAppears.gif)

Before, both of them were already standing there when the lights came up.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=wildAppears
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
