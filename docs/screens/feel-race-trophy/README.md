# What a race pays goes up over your head

The SILVER SHIELD is won once and kept for good, and it went into the pack in a line of words. Now OLD REEVE hands it across and it is held up, shining, as you read what it is.

![Before on the left, after on the right](shield.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    SHIELD=1 node tools/playtest/feel/clip.mjs <build> <out> --moment=tape --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/tape <after>/tape --width=560 --hold=300 --crop=930:523:170:180 --from=2200

`--device=portrait` is the phone, `--reduced` asks for less motion, and `ROW=218` is the other plank, for when somebody is stood in the way on the first.
