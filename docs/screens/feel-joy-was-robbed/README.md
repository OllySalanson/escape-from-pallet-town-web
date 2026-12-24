# JOY tells you she was robbed, and you see it

She gives you her very last POTION, and it goes across and mends your partner. Then she says TEAM PLANET took the MEDICINE BAG: the hall goes dark under their ship, the gold light comes down on her, and the bag goes up it out of her hands while she jumps for it. Everybody turns to look where they went.

![Before on the left, after on the right](robbed.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=joyWasRobbed --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`--device=portrait` is the phone, and `--set=window.__hurry=1` presses OK all the way through her words.
