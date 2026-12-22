# A trade with THE TRADER is seen

Whoever you send stands beside you, looks at him, looks back at you, and goes. Two balls pass in the air. Whoever came is held up.

![Before on the left, after on the right](traded.gif)

![A POLIWHIRL for ZYNX, and a KADABRA sent over and back](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=traded
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WILD=kadabra` is who goes, `RARE=1` is a rare one, `MINE=1` sends the partner at your heel, and `SKIPS=1` presses on early.
