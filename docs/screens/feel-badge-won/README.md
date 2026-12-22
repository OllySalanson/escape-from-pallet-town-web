# You hold your badge up

Beat a gym leader and the badge is over your head in a burst of gold. A bubble says which badge it is, and then names each road it has opened.

![The CASCADE BADGE, a moment after the fight: before on the left, after on the right](badgeWon.gif)

Before, the fight ended and you were stood in the gym. Nothing said you had won a badge.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=badgeWon
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
