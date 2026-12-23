# The tickets come out

Win tickets at a harbour game, and a strip of them runs out from under the card, one for each you won.

![Before on the left, after on the right](tickets.gif)

![The strip, one pile, two, and three](moments.png)

![On a small phone, 375x667](phone.png)

![On a tall phone, 412x915](tall-phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    SCORE=6100 node tools/playtest/feel/clip.mjs <build> <out> --moment=tickets
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`PLAYS=dig` is a game out of doors, and `SKIPS=1` leaves while they are running.
