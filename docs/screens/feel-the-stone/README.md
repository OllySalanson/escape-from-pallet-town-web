# You give it a stone

The bag goes dark and your POKéMON stands alone in the light. Everything it could become stands over it as giant shadows, and an EEVEE has three. The stone comes down over its head and bursts, two of the shadows go out, and the last one steps in. Then it changes.

![Before on the left, after on the right](stone.gif)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=stone
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHERE=home` is the bag in the harbour, `WHO=pikachu STONE=thunder-stone` is somebody else, and `SKIPS=1` presses through it.
