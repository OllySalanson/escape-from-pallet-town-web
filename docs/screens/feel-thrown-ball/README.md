# A ball that opens

Throw a ball and it flies straight at the wild Pokémon. It opens in a ring of light, the Pokémon turns to light and is pulled in, and the ball drops and bounces to the ground. If the Pokémon breaks out, it bursts back out of the light.

![The throw: before on the left, after on the right](catch.gif)

![It breaks out: before on the left, after on the right](catchFails.gif)

Before, the ball landed at the Pokémon's feet and the Pokémon got smaller. Nothing showed the ball taking it.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=catch,catchFails
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
