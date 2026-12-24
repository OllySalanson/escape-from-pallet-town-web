# What you did not catch comes up for a look at you

Half of all casts catch nothing, and "Not even a nibble..." was said over an empty pond. Now the first time, and one time in three after it, what you were after puts its head up where your float was, looks at you, grins, and ducks as you read it.

![Before on the left, after on the right](fish.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    BITES=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=cast --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/cast <after>/cast --width=640 --hold=300 --crop=760:428:170:290 --from=2200

`FACE=up` (or `down`, `left`) is the way the water is, `FAR=1` a pool one tile wide, `--device=portrait` the phone, and `--reduced` asks for less motion.
