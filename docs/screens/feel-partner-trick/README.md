# Your partner does its trick

Press OK with nothing in front of you, and your partner answers.

![CHARMANDER, before on the left, after on the right](trick.gif)

![PIDGEY, before on the left, after on the right](pidgey.gif)

![Fire, water, leaves, lightning, once round your head, and two somersaults](moments.png)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=trick
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHO=pidgey` is somebody else at heel, and `FROM=up` or `down` has it stood above you or below.
