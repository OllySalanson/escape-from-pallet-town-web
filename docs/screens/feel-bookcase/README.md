# The bookcase that sticks

MARLOW shoves it and it will not budge. Your own POKéMON runs at it, and falls through into the secret room.

![Before on the left, after on the right](bookcase.gif)

![CHARMANDER, and CHARIZARD](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=bookcase
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHO=charizard` is who is at your heel, `SKIPS=1` presses on while it is going, and `SOON=1` reads MARLOW's last line away before he has touched it.
