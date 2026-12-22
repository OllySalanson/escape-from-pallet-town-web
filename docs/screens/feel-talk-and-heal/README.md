# People move as they talk, and your partner on JOY's machine

Whoever is speaking gives a hop as their line starts, and nods to the words as they are written.

![OAK in his lab: before on the left, after on the right](talking.gif)

Your partner goes into its ball, over the counter and on to the machine, and comes back out beside you. Three boxes that said what the picture shows are gone, so her counter is 5.9 seconds where it was 10.7.

![JOY's counter: before on the left, after on the right](joysMachine.gif)

![On a phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=joysMachine
    node tools/playtest/feel/clip.mjs <build> <out> --moment=favourPaid
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`FAINTED=1` with `--moment=joysMachine` is a partner that came home in its ball, and `--moment=talk` is somebody spoken to on a raid.
