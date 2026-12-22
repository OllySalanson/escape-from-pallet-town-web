# A low health bar beats like a heart

When your Pokémon is down to its last fifth, its health bar beats: two quick beats and a rest, until you heal it or the fight is over.

![Down into the red: before on the left, after on the right](nearlyDown.gif)

Before, the alarm sounded once and then the bar stood as still as a full one.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=nearlyDown
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
