# Your partner evolves

The field goes dark, your partner turns round to face you and turns to light, and a giant shadow stands behind it. The shadow changes shape first. The two trade shapes, faster and faster, and then there it stands.

![Before on the left, after on the right](evolves.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=evolves
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`STOPS=1` presses ESC half way, which stops it, as it always has.
