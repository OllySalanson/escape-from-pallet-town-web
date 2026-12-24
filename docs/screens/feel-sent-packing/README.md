# A guard is beaten, and you see it go

Beat the MEOWTH with your key, or any POKéMON guarding something, and the map came back to an empty tile and "The MEOWTH's gone!" Now it is on its back seeing stars, it bounces up, sees who beat it, runs on the spot and then is off out of sight. It goes on beside the box and in nobody's way.

![Before on the left, after on the right](loop.gif)

![The ONIX off its MOON STONE](onix.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=sentPacking --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/sentPacking <after>/sentPacking

`"--set=window.__guard='Powder Store'"` is the ONIX, `--device=portrait` is the phone, `--set=window.__hurry=1` presses OK all the way, and `--reduced` asks for less motion.
