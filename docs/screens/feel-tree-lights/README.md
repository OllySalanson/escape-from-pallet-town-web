# The lights on the little tree

THE BOLTHOLE has a tree in the corner all December, and it was a line of words about a POKé BALL where the star should be. Now its lights come on from the bottom up, and the star comes out of the ball.

![Before on the left, after on the right](tree.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change and one of `main`, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed. The tree is only there in December, by the clock of the machine that films it.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=tree --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/tree <after>/tree --width=560 --hold=300

`BELOW=1` stands in front of it, `TWICE=1` asks again, `QUICK=1` reads at once, `--device=portrait` is the phone and `--reduced` asks for less motion.
