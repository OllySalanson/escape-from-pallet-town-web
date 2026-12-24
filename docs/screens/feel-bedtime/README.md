# Lying down in your own bed

It was a second and a half of black, with the player stood beside the bed, and a line that said what they had dreamed. Now they hop in with their partner after them, the lights go down, and the dream is there to see.

![Before on the left, after on the right](bed.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=bed --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/bed <after>/bed --width=560 --hold=300

`NEW=1` has been nowhere yet and dreams of the jump, `WHO=charizard` is too big for the bed, `QUICK=1` presses straight through, `--device=portrait` is the phone and `--reduced` asks for less motion.
