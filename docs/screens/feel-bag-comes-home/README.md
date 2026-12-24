# JOY jumps for joy at her bag, held up over your head

You brought her MEDICINE BAG home and she thanked you for it with nothing in anybody's hands. Now you hold it up as she says so, and she jumps at it, a little one and then right round in the air, with hearts coming off her.

![Before on the left, after on the right](bag.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=bagComesHome --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/bagComesHome <after>/bagComesHome

`--device=portrait` is the phone, `--set=window.__hurry=1` presses OK all the way, and `--reduced` asks for less motion.
